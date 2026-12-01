package llm_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/llm"
)

// fakeProvider records calls so a test can prove a capability refusal never reached it.
type fakeProvider struct {
	name  string
	calls int
	last  llm.Request
	ctx   context.Context
}

func (f *fakeProvider) Name() string { return f.name }
func (f *fakeProvider) Complete(ctx context.Context, req llm.Request) (llm.Response, error) {
	f.calls++
	f.last = req
	f.ctx = ctx
	return llm.Response{Text: "ok"}, nil
}

// fakeSource stands in for the curated catalog the registry now reads.
type fakeSource struct{ models []llm.SourceModel }

func (f fakeSource) Models() []llm.SourceModel { return f.models }

func (f fakeSource) Lookup(modelID string) (llm.SourceModel, bool) {
	for _, m := range f.models {
		if m.ModelID == modelID {
			return m, true
		}
	}
	return llm.SourceModel{}, false
}

// twoModels mirrors the shape the catalog holds: one vision + structured-output model on a
// paid floor, and one plain text model on free.
func twoModels() fakeSource {
	return fakeSource{models: []llm.SourceModel{
		{ModelID: "vision-json", Label: "Vision JSON", Vision: true, StructuredOutput: true, Stages: []string{"observe", "write"}},
		{ModelID: "text-only", Label: "text-only"},
		// Watching a clip is a capability of its own: this model has both, and vision-json
		// above deliberately has only the first.
		{ModelID: "video-watcher", Label: "Video Watcher", Vision: true, VideoInput: true, Stages: []string{"observe"}},
	}}
}

func adaptersWith(p *fakeProvider) map[string]llm.AdapterFactory {
	return map[string]llm.AdapterFactory{
		"fake": func(cfg llm.AdapterConfig) (llm.Provider, error) {
			if cfg.BaseURL == "" {
				return nil, errors.New("fake: base_url is required")
			}
			p.name = cfg.ProviderID
			return p, nil
		},
	}
}

var opts = llm.Options{Timeout: time.Minute, MaxTokens: 1024}

const goodYAML = `
providers:
  - id: openrouter
    adapter: fake
    base_url: https://example.test/v1
    api_key_env: TEST_KEY
`

func env(values map[string]string) func(string) string {
	return func(k string) string { return values[k] }
}

// The shipped file declares the CONNECTION alone; its models live in catalog_models and its
// recommendation sets in recommendation_sets, so loading it depends on neither (MODEL-10).
func TestLoad_ShippedConnection(t *testing.T) {
	provider := &fakeProvider{}
	registry, err := llm.Load("../../config/providers.yaml", env(map[string]string{"OPENROUTER_API_KEY": "test"}), map[string]llm.AdapterFactory{
		"openai_compatible": func(cfg llm.AdapterConfig) (llm.Provider, error) {
			provider.name = cfg.ProviderID
			return provider, nil
		},
	}, fakeSource{}, speechOptions(&fakeSpeech{}))
	if err != nil {
		t.Fatal(err)
	}
	if registry.ProviderID() != "openrouter" {
		t.Errorf("provider id = %q", registry.ProviderID())
	}
	if registry.BaseURL() != "https://openrouter.ai/api/v1" {
		t.Errorf("base url = %q", registry.BaseURL())
	}
}

// A9: a fresh install has curated nothing. That is a working process with an empty
// dropdown, not a refused boot.
func TestParse_EmptyCatalogIsValid(t *testing.T) {
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), fakeSource{}, opts)
	if err != nil {
		t.Fatal(err)
	}
	if models := reg.Models(); len(models) != 0 {
		t.Fatalf("models = %+v, want none", models)
	}
	if _, ok := reg.Lookup(llm.ModelRef{ProviderID: "openrouter", ModelID: "anything"}); ok {
		t.Error("an empty catalog resolved a model")
	}
}

func TestParse_ServesTheCuratedCatalog(t *testing.T) {
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	models := reg.Models()
	if len(models) != 3 {
		t.Fatalf("models = %d, want 3", len(models))
	}
	if models[0].Ref.ProviderID != "openrouter" {
		t.Errorf("ref = %+v, want the registered provider attached", models[0].Ref)
	}
	if models[0].Label != "Vision JSON" || !models[0].Vision || !models[0].StructuredOutput {
		t.Errorf("first model = %+v", models[0])
	}
	if models[1].Vision || models[1].StructuredOutput || models[1].Disabled {
		t.Errorf("second model = %+v", models[1])
	}
	// The capability travels to the projection the pickers read, and only for the model
	// that declares it.
	if models[0].VideoInput || models[1].VideoInput || !models[2].VideoInput {
		t.Errorf("video input flags = %v / %v / %v", models[0].VideoInput, models[1].VideoInput, models[2].VideoInput)
	}
	// The registry only carries the declared floor; comparing it to an account is the
	// caller's job.
}

// A ref naming another provider belongs to nobody the registry can serve.
func TestLookup_RefusesAForeignProviderID(t *testing.T) {
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := reg.Lookup(llm.ModelRef{ProviderID: "elsewhere", ModelID: "text-only"}); ok {
		t.Error("a foreign provider id resolved")
	}
}

// A6: a model the provider stopped listing is served disabled with its own reason, and
// refused before any call — but the row is still there, so the user learns why.
func TestParse_DelistedModelIsDisabledWithReason(t *testing.T) {
	source := fakeSource{models: []llm.SourceModel{
		{ModelID: "retired", Label: "Retired", Delisted: true},
	}}
	p := &fakeProvider{}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(p), source, opts)
	if err != nil {
		t.Fatal(err)
	}
	models := reg.Models()
	if len(models) != 1 || !models[0].Disabled || models[0].DisabledReason != llm.DisabledReasonDelisted {
		t.Fatalf("models = %+v", models)
	}
	ref := llm.ModelRef{ProviderID: "openrouter", ModelID: "retired"}
	if _, err := reg.Complete(context.Background(), ref, llm.Request{}); !errors.Is(err, llm.ErrModelUnavailable) {
		t.Errorf("Complete on a delisted model = %v, want ErrModelUnavailable", err)
	}
	if p.calls != 0 {
		t.Fatalf("provider was called %d times for a delisted model", p.calls)
	}
}

// MODEL-11: an unset key disables every model with the exact reason. It outranks a delisting,
// which is the narrower problem.
func TestParse_MissingKeyDisablesProviderWithReason(t *testing.T) {
	reg, err := llm.Parse([]byte(goodYAML), env(nil), adaptersWith(&fakeProvider{}), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range reg.Models() {
		if !m.Disabled || m.DisabledReason != llm.DisabledReasonNoKey {
			t.Errorf("%s: disabled=%v reason=%q", m.Ref, m.Disabled, m.DisabledReason)
		}
	}
	_, err = reg.Complete(context.Background(), llm.ModelRef{ProviderID: "openrouter", ModelID: "text-only"}, llm.Request{})
	if !errors.Is(err, llm.ErrProviderDisabled) {
		t.Errorf("Complete on disabled = %v, want ErrProviderDisabled", err)
	}
}

// A provider with no api_key_env takes no key (a local Ollama): enabled as is.
func TestParse_KeylessProviderIsEnabled(t *testing.T) {
	yaml := strings.Replace(goodYAML, "    api_key_env: TEST_KEY\n", "", 1)
	reg, err := llm.Parse([]byte(yaml), env(nil), adaptersWith(&fakeProvider{}), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range reg.Models() {
		if m.Disabled {
			t.Errorf("%s disabled without an api_key_env: %q", m.Ref, m.DisabledReason)
		}
	}
}

// MODEL-10: a broken file is refused with a clear error — including a leftover models or
// recommendation_sets list, which a stack mounting an old override would otherwise lose
// silently.
func TestParse_RejectsBrokenConfigs(t *testing.T) {
	cases := map[string]struct {
		yaml string
		want string
	}{
		"unknown adapter": {
			yaml: strings.Replace(goodYAML, "adapter: fake", "adapter: nope", 1),
			want: `unknown adapter "nope"`,
		},
		"a second provider": {
			yaml: goodYAML + strings.Replace(strings.Replace(goodYAML, "providers:\n", "", 1), "id: openrouter", "id: other", 1),
			want: "exactly one provider",
		},
		"leftover models list": {
			yaml: goodYAML + "    models:\n      - id: text-only\n        min_plan: free\n",
			want: "invalid yaml",
		},
		"leftover recommendation_sets list": {
			yaml: goodYAML + "recommendation_sets:\n  - id: set\n    label: Set\n",
			want: "invalid yaml",
		},
		"adapter validation (missing base_url)": {
			yaml: strings.Replace(goodYAML, "    base_url: https://example.test/v1\n", "", 1),
			want: "base_url is required",
		},
		"typo in a field name": {
			yaml: strings.Replace(goodYAML, "adapter: fake", "adaptor: fake", 1),
			want: "invalid yaml",
		},
		"no providers": {
			yaml: "providers: []\n",
			want: "exactly one provider",
		},
		"not yaml": {
			yaml: "providers: [\n",
			want: "invalid yaml",
		},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := llm.Parse([]byte(tc.yaml), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), twoModels(), opts)
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("err = %v, want containing %q", err, tc.want)
			}
		})
	}
}

// The missing-key case must not hide a broken entry: validation runs either way.
func TestParse_ValidatesEntryEvenWithoutKey(t *testing.T) {
	yaml := strings.Replace(goodYAML, "    base_url: https://example.test/v1\n", "", 1)
	_, err := llm.Parse([]byte(yaml), env(nil), adaptersWith(&fakeProvider{}), twoModels(), opts)
	if err == nil || !strings.Contains(err.Error(), "base_url is required") {
		t.Fatalf("err = %v", err)
	}
}

func TestLoad_UnreadableFile(t *testing.T) {
	_, err := llm.Load("/nonexistent/providers.yaml", env(nil), adaptersWith(&fakeProvider{}), twoModels(), opts)
	if err == nil || !strings.Contains(err.Error(), "/nonexistent/providers.yaml") {
		t.Fatalf("err = %v, want the path named", err)
	}
}

// MODEL-5: capability refusals happen before any network call, from the curated flags.
func TestResolve_RefusesUnsupportedBeforeCalling(t *testing.T) {
	p := &fakeProvider{}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(p), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	textOnly := llm.ModelRef{ProviderID: "openrouter", ModelID: "text-only"}

	withImage := llm.Request{Messages: []llm.Message{{Role: llm.RoleUser, Parts: []llm.Part{llm.ImagePart([]byte{1}, "image/jpeg")}}}}
	if _, err := reg.Complete(context.Background(), textOnly, withImage); !errors.Is(err, llm.ErrUnsupported) {
		t.Errorf("image on text-only = %v, want ErrUnsupported", err)
	}
	// A video on a model that only sees photos is refused for the video, not the vision:
	// a vision model is not a video model (VIDEO-11).
	withVideo := llm.Request{Messages: []llm.Message{{Role: llm.RoleUser, Parts: []llm.Part{llm.VideoPart("https://storage.example/clip.mp4?sig", "video/mp4")}}}}
	vision := llm.ModelRef{ProviderID: "openrouter", ModelID: "vision-json"}
	if _, err := reg.Complete(context.Background(), vision, withVideo); !errors.Is(err, llm.ErrUnsupported) {
		t.Errorf("video on a vision-only model = %v, want ErrUnsupported", err)
	}
	if _, err := reg.Complete(context.Background(), textOnly, withVideo); !errors.Is(err, llm.ErrUnsupported) {
		t.Errorf("video on text-only = %v, want ErrUnsupported", err)
	}

	withSchema := llm.Request{JSONSchema: []byte(`{"type":"object"}`)}
	if _, err := reg.Complete(context.Background(), textOnly, withSchema); !errors.Is(err, llm.ErrUnsupported) {
		t.Errorf("schema on text-only = %v, want ErrUnsupported", err)
	}
	if _, err := reg.Complete(context.Background(), llm.ModelRef{ProviderID: "openrouter", ModelID: "ghost"}, llm.Request{}); !errors.Is(err, llm.ErrModelUnavailable) {
		t.Errorf("unknown model = %v, want ErrModelUnavailable", err)
	}
	if p.calls != 0 {
		t.Fatalf("provider was called %d times for refused requests", p.calls)
	}

	// And the model that declares the capability takes the same request.
	watcher := llm.ModelRef{ProviderID: "openrouter", ModelID: "video-watcher"}
	if _, err := reg.Complete(context.Background(), watcher, withVideo); err != nil {
		t.Errorf("video on a video-input model = %v, want it accepted", err)
	}
	if p.calls != 1 {
		t.Fatalf("provider calls = %d, want the one accepted request", p.calls)
	}
	// A video part must not make a model look image-capable: the vision check reads
	// HasImages, and the two questions have different answers.
	if withVideo.HasImages() {
		t.Error("a video part reported as an image")
	}
	if !withVideo.HasVideos() {
		t.Error("HasVideos did not see the video part")
	}
}

func TestComplete_FillsModelDefaultCapAndTimeout(t *testing.T) {
	p := &fakeProvider{}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(p), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	ref := llm.ModelRef{ProviderID: "openrouter", ModelID: "vision-json"}
	req := llm.Request{
		JSONSchema: []byte(`{}`),
		Messages:   []llm.Message{{Role: llm.RoleUser, Parts: []llm.Part{llm.ImagePart([]byte{1}, "image/jpeg")}}},
	}
	if _, err := reg.Complete(context.Background(), ref, req); err != nil {
		t.Fatal(err)
	}
	if p.last.Model != "vision-json" {
		t.Errorf("Model = %q, want the ref's model id", p.last.Model)
	}
	if p.last.MaxTokens != opts.MaxTokens {
		t.Errorf("MaxTokens = %d, want the default %d", p.last.MaxTokens, opts.MaxTokens)
	}
	if deadline, ok := p.ctx.Deadline(); !ok || time.Until(deadline) > opts.Timeout {
		t.Errorf("call ran without the stage timeout (deadline %v, ok=%v)", deadline, ok)
	}

	if _, err := reg.Complete(context.Background(), ref, llm.Request{MaxTokens: 7}); err != nil {
		t.Fatal(err)
	}
	if p.last.MaxTokens != 7 {
		t.Errorf("a caller's own cap was overwritten: %d", p.last.MaxTokens)
	}
	if _, err := reg.Complete(context.Background(), ref, llm.Request{MaxTokens: -3}); err != nil {
		t.Fatal(err)
	}
	if p.last.MaxTokens != opts.MaxTokens {
		t.Errorf("a negative cap went out as %d, want the default", p.last.MaxTokens)
	}
}

// A3: the curated override for THIS STAGE wins over the stage value, `unset` still means
// "send nothing", and an absent or empty override defers to the stage.
func TestComplete_CuratedReasoningOverrideWins(t *testing.T) {
	for _, tc := range []struct {
		name     string
		override map[string]llm.ReasoningEffort
		want     llm.ReasoningEffort
	}{
		{name: "no override at all defers to the stage", want: llm.ReasoningLow},
		{name: "an empty override defers to the stage", override: map[string]llm.ReasoningEffort{llm.StageNameWrite: llm.ReasoningUnspecified}, want: llm.ReasoningLow},
		{name: "another stage's override does not apply", override: map[string]llm.ReasoningEffort{llm.StageNameObserve: llm.ReasoningHigh}, want: llm.ReasoningLow},
		{name: "unset beats stage low", override: map[string]llm.ReasoningEffort{llm.StageNameWrite: llm.ReasoningUnset}, want: llm.ReasoningUnset},
		{name: "high beats stage low", override: map[string]llm.ReasoningEffort{llm.StageNameWrite: llm.ReasoningHigh}, want: llm.ReasoningHigh},
	} {
		t.Run(tc.name, func(t *testing.T) {
			source := fakeSource{models: []llm.SourceModel{
				{ModelID: "text-only", Reasoning: tc.override},
			}}
			provider := &fakeProvider{}
			registry, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(provider), source, opts)
			if err != nil {
				t.Fatal(err)
			}
			ref := llm.ModelRef{ProviderID: "openrouter", ModelID: "text-only"}
			if _, err := registry.Complete(context.Background(), ref, llm.Request{
				Reasoning: llm.ReasoningLow, Stage: llm.StageNameWrite,
			}); err != nil {
				t.Fatal(err)
			}
			if provider.last.Reasoning != tc.want {
				t.Fatalf("Reasoning = %q, want %q", provider.last.Reasoning, tc.want)
			}
		})
	}
}

func TestComplete_DisablesNoneWhenTheModelDoesNotRecordNone(t *testing.T) {
	for _, test := range []struct {
		name     string
		efforts  []llm.ReasoningEffort
		wantFlag bool
	}{
		{name: "none supported stays an effort", efforts: []llm.ReasoningEffort{llm.ReasoningHigh, llm.ReasoningNone}},
		{name: "none absent uses enabled false", efforts: []llm.ReasoningEffort{llm.ReasoningHigh}, wantFlag: true},
	} {
		t.Run(test.name, func(t *testing.T) {
			provider := &fakeProvider{}
			source := fakeSource{models: []llm.SourceModel{{ModelID: "text-only", ReasoningEfforts: test.efforts}}}
			registry, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(provider), source, opts)
			if err != nil {
				t.Fatal(err)
			}
			ref := llm.ModelRef{ProviderID: "openrouter", ModelID: "text-only"}
			if _, err := registry.Complete(context.Background(), ref, llm.Request{Reasoning: llm.ReasoningNone}); err != nil {
				t.Fatal(err)
			}
			if provider.last.DisableReasoning != test.wantFlag {
				t.Fatalf("DisableReasoning = %v, want %v", provider.last.DisableReasoning, test.wantFlag)
			}
		})
	}
}

// A1: the same model registered to two purposes holds two independent efforts, and each
// stage's call sends its own — one generation observes at one strength and writes at another.
func TestComplete_ResolvesEachStagesOwnOverride(t *testing.T) {
	source := fakeSource{models: []llm.SourceModel{{ModelID: "text-only", Reasoning: map[string]llm.ReasoningEffort{
		llm.StageNameObserve: llm.ReasoningHigh,
		llm.StageNameWrite:   llm.ReasoningMinimal,
	}}}}
	provider := &fakeProvider{}
	registry, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(provider), source, opts)
	if err != nil {
		t.Fatal(err)
	}
	ref := llm.ModelRef{ProviderID: "openrouter", ModelID: "text-only"}
	for stage, want := range map[string]llm.ReasoningEffort{
		llm.StageNameObserve: llm.ReasoningHigh,
		llm.StageNameWrite:   llm.ReasoningMinimal,
		// A stage with no override of its own keeps what the caller asked for.
		llm.StageNameAnalyze: llm.ReasoningLow,
	} {
		if _, err := registry.Complete(context.Background(), ref, llm.Request{
			Reasoning: llm.ReasoningLow, Stage: stage,
		}); err != nil {
			t.Fatal(err)
		}
		if provider.last.Reasoning != want {
			t.Errorf("%s reasoning = %q, want %q", stage, provider.last.Reasoning, want)
		}
	}
}

func TestComplete_RejectsInvalidCallerReasoning(t *testing.T) {
	provider := &fakeProvider{}
	registry, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(provider), twoModels(), opts)
	if err != nil {
		t.Fatal(err)
	}
	ref := llm.ModelRef{ProviderID: "openrouter", ModelID: "text-only"}
	if _, err := registry.Complete(context.Background(), ref, llm.Request{Reasoning: "enormous"}); err == nil {
		t.Fatal("invalid caller reasoning reached the provider")
	}
	if provider.calls != 0 {
		t.Fatalf("provider calls = %d, want 0", provider.calls)
	}
}

func TestParseModelRef(t *testing.T) {
	cases := []struct {
		in   string
		want llm.ModelRef
		ok   bool
	}{
		{"p/m", llm.ModelRef{ProviderID: "p", ModelID: "m"}, true},
		{"p/m/x", llm.ModelRef{ProviderID: "p", ModelID: "m/x"}, true},
		{"p/", llm.ModelRef{}, false},
		{"/m", llm.ModelRef{}, false},
		{"pm", llm.ModelRef{}, false},
		{"", llm.ModelRef{}, false},
	}
	for _, c := range cases {
		got, ok := llm.ParseModelRef(c.in)
		if got != c.want || ok != c.ok {
			t.Errorf("ParseModelRef(%q) = %v, %v; want %v, %v", c.in, got, ok, c.want, c.ok)
		}
		if ok && got.String() != c.in {
			t.Errorf("String() = %q, want %q", got.String(), c.in)
		}
	}
}

// MODEL-19: the two image prices ride the source model into the registry's view, beside the
// pair, which stays as the source holds it.
func TestLookup_CarriesTheImagePricesBesideThePair(t *testing.T) {
	source := fakeSource{models: []llm.SourceModel{{
		ModelID: "img/edit", Label: "Img", InputUSDPerMillion: "0.5", OutputUSDPerMillion: "3",
		ImageOutputUSDPerMillion: "60", ImageInputUSD: "0.001",
	}}}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), source, opts)
	if err != nil {
		t.Fatal(err)
	}
	info, ok := reg.Lookup(llm.ModelRef{ProviderID: "openrouter", ModelID: "img/edit"})
	if !ok {
		t.Fatal("model not found")
	}
	if info.ImageOutputUSDPerMillion != "60" || info.ImageInputUSD != "0.001" {
		t.Errorf("image prices = %q / %q", info.ImageOutputUSDPerMillion, info.ImageInputUSD)
	}
	if info.InputUSDPerMillion != "0.5" || info.OutputUSDPerMillion != "3" {
		t.Errorf("pair = %q / %q, want it untouched", info.InputUSDPerMillion, info.OutputUSDPerMillion)
	}
}

// MODEL-18: the call endpoints ride the source model into the registry's view.
func TestLookup_CarriesTheCallEndpoints(t *testing.T) {
	source := fakeSource{models: []llm.SourceModel{
		{ModelID: "img/images-only", Label: "A", ImagesEndpoint: true},
		{ModelID: "img/both", Label: "B", ChatEndpoint: true, ImagesEndpoint: true},
	}}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), source, opts)
	if err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string][2]bool{"img/images-only": {false, true}, "img/both": {true, true}} {
		info, ok := reg.Lookup(llm.ModelRef{ProviderID: "openrouter", ModelID: id})
		if !ok {
			t.Fatalf("%s not found", id)
		}
		if info.ChatEndpoint != want[0] || info.ImagesEndpoint != want[1] {
			t.Errorf("%s endpoints = %v / %v, want %v", id, info.ChatEndpoint, info.ImagesEndpoint, want)
		}
	}
}

// MODEL-102: the stored input-image limit rides the source model into the registry's view.
func TestLookup_CarriesTheImageReferenceMax(t *testing.T) {
	source := fakeSource{models: []llm.SourceModel{
		{ModelID: "img/four", Label: "A", ImagesEndpoint: true, ImageReferenceMax: 4},
		{ModelID: "img/unknown", Label: "B", ImagesEndpoint: true},
	}}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(&fakeProvider{}), source, opts)
	if err != nil {
		t.Fatal(err)
	}
	for id, want := range map[string]int{"img/four": 4, "img/unknown": 0} {
		info, ok := reg.Lookup(llm.ModelRef{ProviderID: "openrouter", ModelID: id})
		if !ok {
			t.Fatalf("%s not found", id)
		}
		if info.ImageReferenceMax != want {
			t.Errorf("%s ImageReferenceMax = %d, want %d", id, info.ImageReferenceMax, want)
		}
	}
}
