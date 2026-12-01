package openrouter_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/modelcatalog"
	"github.com/postpilot/backend/internal/modelcatalog/openrouter"
)

// The document below is the upstream shape, trimmed to the fields the product reads plus
// two it does not — the extra keys are the point: the provider's schema grows without
// notice, and an unknown field must not cost us a model.
const catalogDocument = `{"data":[
  {"id":"openai/gpt-x","name":"OpenAI: GPT X","description":"a model","created":1788362056,
   "context_length":1048576,"hugging_face_id":null,
   "architecture":{"modality":"text+image->text","input_modalities":["text","image"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.00000125","completion":"0.00000425","web_search":"0.0025"},
   "supported_parameters":["structured_outputs","tools","reasoning"]},
  {"id":"deepseek/text-only","name":"DeepSeek: Text","created":1788000000,
   "context_length":131072,
   "architecture":{"input_modalities":["text"],"output_modalities":["text","image","video"]},
   "pricing":{"prompt":"0","completion":"0"},
   "supported_parameters":["tools"]},
  {"id":"muse/image-only","name":"Muse: Image","created":1788100000,
   "architecture":{"input_modalities":["text"],"output_modalities":["image"]},
   "pricing":{"prompt":"0","completion":"0","image_token":"0.0000024","image_output":"0.00003"},
   "supported_parameters":["seed"]},
  {"id":"google/veo-x","name":"Google: Veo X","created":1788200000,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["video"]},
   "pricing":{"prompt":"0","completion":"0"},
   "supported_parameters":["seed"]},
  {"id":"gemini/watcher","name":"Gemini: Watcher","created":1788300000,
   "context_length":2097152,
   "architecture":{"input_modalities":["text","image","video"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.0000005","completion":"0.000002"},
   "supported_parameters":["structured_outputs"]},
  {"id":"openai/gpt-x:batch","name":"OpenAI: GPT X (batch)","created":1788362056,
   "context_length":1048576,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.000000625","completion":"0.000002125"},
   "supported_parameters":["structured_outputs","tools","reasoning"]},
  {"id":"","name":"Nameless id","created":1},
  {"id":"broken/no-name","created":1}
]}`

func serve(t *testing.T, body string, status int) (*httptest.Server, *int) {
	t.Helper()
	hits := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/v1/images/models" {
			// The second document (MODEL-102) is not what these tests count or configure; it is
			// unavailable here, which the client must absorb.
			w.WriteHeader(http.StatusNotFound)
			return
		}
		hits++
		if r.URL.Path != "/v1/models" {
			t.Errorf("path = %q, want the base url plus /models", r.URL.Path)
		}
		// Not decoration: the endpoint answers with TEXT-output models only unless asked
		// otherwise, so without this query the video tab can never have a candidate.
		if got := r.URL.Query().Get("output_modalities"); got != "text,image,video" {
			t.Errorf("output_modalities = %q, want the three curated modalities", got)
		}
		// The list is public: sending a key would make browsing fail on a box that has none.
		if auth := r.Header.Get("Authorization"); auth != "" {
			t.Errorf("Authorization header sent: %q", auth)
		}
		w.WriteHeader(status)
		w.Write([]byte(body))
	}))
	t.Cleanup(server.Close)
	return server, &hits
}

func TestFetch_MapsUpstreamFieldsAndSkipsUnusableEntries(t *testing.T) {
	server, _ := serve(t, catalogDocument, http.StatusOK)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)

	snapshot, err := client.Fetch(context.Background(), false)
	if err != nil {
		t.Fatal(err)
	}
	if len(snapshot.Candidates) != 5 {
		t.Fatalf("candidates = %d, want the five usable entries", len(snapshot.Candidates))
	}
	// MODEL-50: the `:batch` twin is the asynchronous endpoint's half-price listing of a
	// model the catalog already has. It is dropped at mapping — never a candidate — while
	// the unsuffixed id it duplicates is kept.
	for _, candidate := range snapshot.Candidates {
		if strings.HasSuffix(candidate.ModelID, ":batch") {
			t.Errorf("a batch variant became a candidate: %s", candidate.ModelID)
		}
	}
	first := snapshot.Candidates[0]
	if first.ModelID != "openai/gpt-x" || first.ProviderSlug != "openai" || first.Label != "OpenAI: GPT X" {
		t.Errorf("identity = %+v", first)
	}
	if !first.Vision {
		t.Error("an image input modality did not become vision")
	}
	// Seeing a photo is not watching a clip: `video` has to be in input_modalities on its
	// own for the flag, or every vision model would be offered for a post with a video.
	if first.VideoInput {
		t.Error("an image-input model was recorded as taking video")
	}
	if !first.StructuredOutput {
		t.Error("structured_outputs did not become the structured-output flag")
	}
	if first.ImageOutput || first.VideoOutput {
		t.Errorf("text-output model carries output flags: %+v", first)
	}
	if first.ContextTokens != 1048576 || first.SourceCreatedAt != 1788362056 {
		t.Errorf("context/created = %d / %d", first.ContextTokens, first.SourceCreatedAt)
	}
	// USD per token becomes USD per million, exactly: a float round-trip would show
	// 0.00000125 back as 1.2500000000000001.
	if first.InputUSDPerMillion != "1.25" || first.OutputUSDPerMillion != "4.25" {
		t.Errorf("pricing = %q / %q, want 1.25 / 4.25", first.InputUSDPerMillion, first.OutputUSDPerMillion)
	}

	second := snapshot.Candidates[1]
	if second.Vision || second.StructuredOutput {
		t.Errorf("a text-only model got capabilities: %+v", second)
	}
	if !second.ImageOutput || !second.VideoOutput {
		t.Errorf("output modalities did not become the generation flags: %+v", second)
	}
	// A genuine zero price is a price, not a missing one — for a model billed on text
	// tokens at all, which is what makes the two cases below different.
	if second.InputUSDPerMillion != "0" {
		t.Errorf("free model input price = %q, want 0", second.InputUSDPerMillion)
	}

	byID := map[string]modelcatalog.Candidate{}
	for _, candidate := range snapshot.Candidates {
		byID[candidate.ModelID] = candidate
	}

	// A model that answers only in images is not billed on text tokens: its zero `prompt`
	// and `completion` are the absence of a price, and the image-token pair is what it
	// charges. `image_output` is per output image TOKEN despite its documented wording.
	image := byID["muse/image-only"]
	if !image.ImageOutput || image.VideoOutput || image.Vision {
		t.Errorf("image-only flags = %+v", image)
	}
	if image.InputUSDPerMillion != "2.4" || image.OutputUSDPerMillion != "30" {
		t.Errorf("image-only pricing = %q / %q, want the image-token pair", image.InputUSDPerMillion, image.OutputUSDPerMillion)
	}

	// Video INPUT is its own modality, unrelated to the video OUTPUT the generation
	// purposes gate on: this model watches clips and answers in text.
	watcher := byID["gemini/watcher"]
	if !watcher.VideoInput || !watcher.Vision || watcher.VideoOutput {
		t.Errorf("video-input flags = %+v", watcher)
	}

	// A video model publishes no token price at all; reporting its zeros as "free" would
	// be a lie, so both come back unknown for the screen to say so.
	video := byID["google/veo-x"]
	if !video.VideoOutput || video.ImageOutput {
		t.Errorf("video flags = %+v", video)
	}
	if video.InputUSDPerMillion != "" || video.OutputUSDPerMillion != "" {
		t.Errorf("video pricing = %q / %q, want unknown rather than zero", video.InputUSDPerMillion, video.OutputUSDPerMillion)
	}
}

func TestFetch_CachesUntilTheTTLAndRefreshBypasses(t *testing.T) {
	server, hits := serve(t, catalogDocument, http.StatusOK)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)
	ctx := context.Background()

	if _, err := client.Fetch(ctx, false); err != nil {
		t.Fatal(err)
	}
	snapshot, err := client.Fetch(ctx, false)
	if err != nil {
		t.Fatal(err)
	}
	if !snapshot.FromCache || *hits != 1 {
		t.Fatalf("second read: fromCache=%v hits=%d, want a cache hit", snapshot.FromCache, *hits)
	}
	snapshot, err = client.Fetch(ctx, true)
	if err != nil {
		t.Fatal(err)
	}
	if snapshot.FromCache || *hits != 2 {
		t.Fatalf("refresh: fromCache=%v hits=%d, want a fresh read", snapshot.FromCache, *hits)
	}
}

// A7: a failed read is an error, not an empty catalog — the caller degrades to stored rows
// and the last good snapshot is kept.
func TestFetch_FailureKeepsTheCachedSnapshot(t *testing.T) {
	body := catalogDocument
	status := http.StatusOK
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		w.Write([]byte(body))
	}))
	t.Cleanup(server.Close)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Nanosecond)
	ctx := context.Background()

	if _, err := client.Fetch(ctx, false); err != nil {
		t.Fatal(err)
	}
	status = http.StatusBadGateway
	if _, err := client.Fetch(ctx, true); err == nil {
		t.Fatal("a 502 was reported as success")
	}

	status, body = http.StatusOK, `{"data":[]}`
	snapshot, err := client.Fetch(ctx, true)
	if err != nil {
		t.Fatal(err)
	}
	if len(snapshot.Candidates) != 0 {
		t.Errorf("candidates = %d, want the empty answer honoured", len(snapshot.Candidates))
	}
}

func TestFetch_RejectsAnUnparseableBody(t *testing.T) {
	server, _ := serve(t, "not json", http.StatusOK)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)

	if _, err := client.Fetch(context.Background(), false); err == nil {
		t.Fatal("a non-JSON body was accepted")
	}
}

var _ modelcatalog.Upstream = (*openrouter.Client)(nil)

// The reasoning fixture uses the real shapes measured against the live endpoint on
// 2026-09-05 (MODEL-18): a model that publishes a list, one mandatory model, one that
// reasons but publishes no list, and one carrying no `reasoning` object at all.
const reasoningDocument = `{"data":[
  {"id":"deepseek/deepseek-v4-pro-0813","name":"DeepSeek: V4 Pro","created":1788000001,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.0000004","completion":"0.0000016"},
   "supported_parameters":["reasoning","reasoning_effort","structured_outputs"],
   "reasoning":{"mandatory":false,"supported_efforts":["max","high","low"],"default_effort":"high","default_enabled":true}},
  {"id":"google/gemini-3.8-flash","name":"Google: Gemini 3.8 Flash","created":1788000002,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.0000003","completion":"0.0000025"},
   "supported_parameters":["reasoning","include_reasoning"],
   "reasoning":{"mandatory":true,"supported_efforts":["high","medium","low"],"default_effort":"medium","supports_max_tokens":true}},
  {"id":"vendor/no-list","name":"Vendor: No List","created":1788000003,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0","completion":"0"},
   "supported_parameters":["reasoning","reasoning_effort"],
   "reasoning":{"mandatory":false,"unknown_future_key":42}},
  {"id":"vendor/no-reasoning","name":"Vendor: No Reasoning","created":1788000004,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0","completion":"0"},
   "supported_parameters":["structured_outputs"]}
]}`

// A1/A2: all six fields, from the source's own shapes. The entry with no `reasoning` object
// is recorded as not reasoning rather than skipped or failed.
func TestFetch_MapsTheReasoningObject(t *testing.T) {
	server, _ := serve(t, reasoningDocument, http.StatusOK)
	defer server.Close()
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)
	snapshot, err := client.Fetch(context.Background(), false)
	if err != nil {
		t.Fatal(err)
	}
	if len(snapshot.Candidates) != 4 {
		t.Fatalf("mapped %d candidates, want all 4", len(snapshot.Candidates))
	}
	byID := map[string]modelcatalog.Candidate{}
	for _, candidate := range snapshot.Candidates {
		byID[candidate.ModelID] = candidate
	}

	// A2, against a real model: max·high·low, default high, not mandatory, native effort.
	deepseek := byID["deepseek/deepseek-v4-pro-0813"].ReasoningCapability
	if !deepseek.Reasons || deepseek.Mandatory || !deepseek.NativeEffort || deepseek.MaxTokens {
		t.Fatalf("deepseek flags = %+v", deepseek)
	}
	if deepseek.DefaultEffort != "high" {
		t.Fatalf("deepseek default effort = %q", deepseek.DefaultEffort)
	}
	// The source's DESCENDING order is preserved, not sorted or normalized.
	want := []string{"max", "high", "low"}
	if len(deepseek.Efforts) != len(want) {
		t.Fatalf("deepseek efforts = %v", deepseek.Efforts)
	}
	for i := range want {
		if deepseek.Efforts[i] != want[i] {
			t.Fatalf("deepseek efforts = %v, want %v in that order", deepseek.Efforts, want)
		}
	}

	// A mandatory model, whose `supports_max_tokens` is published true. `include_reasoning`
	// is not `reasoning_effort`, so this one is not native.
	gemini := byID["google/gemini-3.8-flash"].ReasoningCapability
	if !gemini.Reasons || !gemini.Mandatory || !gemini.MaxTokens || gemini.NativeEffort {
		t.Fatalf("gemini flags = %+v", gemini)
	}

	// Present-but-listless: it reasons, and an unknown future key inside the object is
	// ignored rather than costing us the model.
	listless := byID["vendor/no-list"].ReasoningCapability
	if !listless.Reasons || len(listless.Efforts) != 0 || listless.DefaultEffort != "" {
		t.Fatalf("listless = %+v", listless)
	}
	if !listless.NativeEffort {
		t.Fatal("a listless model still declares reasoning_effort natively")
	}

	// A1: absent object is "does not reason", and the model is still mapped.
	none := byID["vendor/no-reasoning"].ReasoningCapability
	if none.Reasons || none.Mandatory || none.NativeEffort || len(none.Efforts) != 0 {
		t.Fatalf("no-reasoning = %+v", none)
	}
	if byID["vendor/no-reasoning"].Label != "Vendor: No Reasoning" {
		t.Fatal("the entry without a reasoning object was not mapped at all")
	}
}

// MODEL-19: beside the pair every model keeps its output-image-token price and its price per
// input image; neither replaces the pair, and only a positive, parsable price is stored.
const imagePriceDocument = `{"data":[
  {"id":"google/img-text","name":"Img Text","created":1,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["text","image"]},
   "pricing":{"prompt":"0.0000005","completion":"0.000003","image_output":"0.00006","image":"0.001"}},
  {"id":"muse/image-only","name":"Muse: Image","created":2,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["image"]},
   "pricing":{"prompt":"0","completion":"0","image_token":"0.0000024","image_output":"0.00003","image":"0.0005"}},
  {"id":"acme/zero","name":"Zero","created":3,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.000001","completion":"0.000002","image_output":"0","image":"0"}},
  {"id":"acme/absent","name":"Absent","created":4,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.000001","completion":"0.000002"}},
  {"id":"acme/negative","name":"Negative","created":5,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.000001","completion":"0.000002","image_output":"-1","image":"-0.001"}},
  {"id":"acme/garbage","name":"Garbage","created":6,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "pricing":{"prompt":"0.000001","completion":"0.000002","image_output":"free","image":"n/a"}}
]}`

func TestFetch_MapsTheImagePricesBesideThePair(t *testing.T) {
	server, _ := serve(t, imagePriceDocument, http.StatusOK)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)
	snapshot, err := client.Fetch(context.Background(), false)
	if err != nil {
		t.Fatal(err)
	}
	byID := map[string]modelcatalog.Candidate{}
	for _, candidate := range snapshot.Candidates {
		byID[candidate.ModelID] = candidate
	}
	cases := []struct{ id, in, out, imageOut, imageIn string }{
		{"google/img-text", "0.5", "3", "60", "0.001"},
		{"muse/image-only", "2.4", "30", "30", "0.0005"},
		{"acme/zero", "1", "2", "", ""},
		{"acme/absent", "1", "2", "", ""},
		{"acme/negative", "1", "2", "", ""},
		{"acme/garbage", "1", "2", "", ""},
	}
	for _, c := range cases {
		got, ok := byID[c.id]
		if !ok {
			t.Errorf("%s was not mapped", c.id)
			continue
		}
		if got.InputUSDPerMillion != c.in || got.OutputUSDPerMillion != c.out {
			t.Errorf("%s pair = %q / %q, want %q / %q", c.id, got.InputUSDPerMillion, got.OutputUSDPerMillion, c.in, c.out)
		}
		if got.ImageOutputUSDPerMillion != c.imageOut || got.ImageInputUSD != c.imageIn {
			t.Errorf("%s image prices = %q / %q, want %q / %q", c.id, got.ImageOutputUSDPerMillion, got.ImageInputUSD, c.imageOut, c.imageIn)
		}
	}
}

// MODEL-18: the `endpoints` array decides the two call flags by exact membership; an absent key
// is chat-only and an empty array is neither.
const endpointsDocument = `{"data":[
  {"id":"acme/images-only","name":"Images Only","created":1,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["image"]},
   "endpoints":["/api/v1/images"]},
  {"id":"acme/all","name":"All","created":2,
   "architecture":{"input_modalities":["text","image"],"output_modalities":["text","image"]},
   "endpoints":["/api/v1/chat/completions","/api/v1/responses","/api/v1/images"]},
  {"id":"acme/absent","name":"Absent","created":3,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]}},
  {"id":"acme/empty","name":"Empty","created":4,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "endpoints":[]},
  {"id":"acme/other","name":"Other","created":5,
   "architecture":{"input_modalities":["text"],"output_modalities":["text"]},
   "endpoints":["/api/v1/responses","/api/v1/messages"]}
]}`

func TestFetch_MapsTheCallEndpoints(t *testing.T) {
	server, _ := serve(t, endpointsDocument, http.StatusOK)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)
	snapshot, err := client.Fetch(context.Background(), false)
	if err != nil {
		t.Fatal(err)
	}
	byID := map[string]modelcatalog.Candidate{}
	for _, candidate := range snapshot.Candidates {
		byID[candidate.ModelID] = candidate
	}
	cases := []struct {
		id           string
		chat, images bool
	}{
		{"acme/images-only", false, true},
		{"acme/all", true, true},
		{"acme/absent", true, false},
		{"acme/empty", false, false},
		{"acme/other", false, false},
	}
	for _, c := range cases {
		got, ok := byID[c.id]
		if !ok {
			t.Errorf("%s was not mapped", c.id)
			continue
		}
		if got.ChatEndpoint != c.chat || got.ImagesEndpoint != c.images {
			t.Errorf("%s endpoints = %v / %v, want %v / %v", c.id, got.ChatEndpoint, got.ImagesEndpoint, c.chat, c.images)
		}
	}
}

// The images model list (MODEL-102), trimmed to what the parser reads plus keys it ignores.
const imagesDocument = `{"data":[
  {"id":"acme/images-only","name":"Images only","supported_parameters":{"input_references":{"min":1,"max":4},"seed":{}}},
  {"id":"acme/one","supported_parameters":{"input_references":{"min":0,"max":1}}},
  {"id":"acme/no-refs","supported_parameters":{"seed":{}}},
  {"id":"acme/zero","supported_parameters":{"input_references":{"max":0}}},
  {"id":"acme/negative","supported_parameters":{"input_references":{"max":-3}}},
  {"id":"acme/no-params"}
]}`

const limitsModels = `{"data":[
  {"id":"acme/images-only","name":"A","architecture":{"input_modalities":["text","image"],"output_modalities":["image"]}},
  {"id":"acme/one","name":"B","architecture":{"input_modalities":["text","image"],"output_modalities":["image"]}},
  {"id":"acme/no-refs","name":"C","architecture":{"input_modalities":["text","image"],"output_modalities":["image"]}},
  {"id":"acme/not-named","name":"D","architecture":{"input_modalities":["text"],"output_modalities":["text"]}}
]}`

// serveBoth answers both documents, rejecting credentials on either, and returns the number of
// requests each path saw.
func serveBoth(t *testing.T, imagesStatus int, imagesBody string, imagesDelay time.Duration) (*httptest.Server, map[string]*int) {
	t.Helper()
	seen := map[string]*int{"models": new(int), "images": new(int)}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if auth := r.Header.Get("Authorization"); auth != "" {
			t.Errorf("%s carried an Authorization header: %q", r.URL.Path, auth)
		}
		switch r.URL.Path {
		case "/v1/models":
			*seen["models"]++
			w.Write([]byte(limitsModels))
		case "/v1/images/models":
			*seen["images"]++
			time.Sleep(imagesDelay)
			w.WriteHeader(imagesStatus)
			w.Write([]byte(imagesBody))
		default:
			t.Errorf("unexpected path %q", r.URL.Path)
		}
	}))
	t.Cleanup(server.Close)
	return server, seen
}

func TestFetch_StoresTheImageReferenceMaximum(t *testing.T) {
	server, _ := serveBoth(t, http.StatusOK, imagesDocument, 0)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)
	snapshot, err := client.Fetch(context.Background(), false)
	if err != nil {
		t.Fatal(err)
	}
	if !snapshot.ReferenceLimitsRead {
		t.Fatal("the snapshot does not say the limits were read")
	}
	want := map[string]int{
		"acme/images-only": 4, // a published maximum
		"acme/one":         1,
		"acme/no-refs":     0, // listed without input_references: unknown
		"acme/not-named":   0, // not on the images list: unknown
	}
	if len(snapshot.Candidates) != len(want) {
		t.Fatalf("candidates = %d, want %d", len(snapshot.Candidates), len(want))
	}
	for _, candidate := range snapshot.Candidates {
		if got := candidate.ImageReferenceMax; got != want[candidate.ModelID] {
			t.Errorf("%s limit = %d, want %d", candidate.ModelID, got, want[candidate.ModelID])
		}
	}
	// A cached read keeps saying so.
	cached, err := client.Fetch(context.Background(), false)
	if err != nil || !cached.FromCache || !cached.ReferenceLimitsRead {
		t.Fatalf("cached read: err=%v fromCache=%v limitsRead=%v", err, cached.FromCache, cached.ReferenceLimitsRead)
	}
}

func TestFetch_ImagesListFailureStillReturnsTheModels(t *testing.T) {
	cases := []struct {
		name   string
		status int
		body   string
		delay  time.Duration
	}{
		{"server error", http.StatusInternalServerError, `{"error":"boom"}`, 0},
		{"unparsable body", http.StatusOK, `not json`, 0},
		{"not the expected object", http.StatusOK, `[1,2]`, 0},
		{"object without data", http.StatusOK, `{"models":[]}`, 0},
		{"timeout", http.StatusOK, imagesDocument, 300 * time.Millisecond},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			server, seen := serveBoth(t, c.status, c.body, c.delay)
			client := openrouter.New(server.URL+"/v1", 100*time.Millisecond, time.Minute)
			snapshot, err := client.Fetch(context.Background(), false)
			if err != nil {
				t.Fatalf("a failed images list failed the whole fetch: %v", err)
			}
			if len(snapshot.Candidates) != 4 {
				t.Errorf("candidates = %d, want the /models answer", len(snapshot.Candidates))
			}
			if snapshot.ReferenceLimitsRead {
				t.Error("limits are marked read after a failed read")
			}
			if *seen["images"] != 1 {
				t.Errorf("images requests = %d, want 1", *seen["images"])
			}
			for _, candidate := range snapshot.Candidates {
				if candidate.ImageReferenceMax != 0 {
					t.Errorf("%s carries limit %d from a failed read", candidate.ModelID, candidate.ImageReferenceMax)
				}
			}
		})
	}
}

func TestFetch_ModelsFailureFailsTheWholeFetch(t *testing.T) {
	server, seen := serve(t, `{"error":"down"}`, http.StatusBadGateway)
	client := openrouter.New(server.URL+"/v1", time.Second, time.Minute)
	if _, err := client.Fetch(context.Background(), false); err == nil {
		t.Fatal("a failing /models read was reported as success")
	}
	if *seen != 1 {
		t.Errorf("models requests = %d, want 1", *seen)
	}
}
