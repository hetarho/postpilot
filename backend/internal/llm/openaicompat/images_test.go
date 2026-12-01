package openaicompat

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/postpilot/backend/internal/llm"
)

// imagesTestPNG starts with the PNG signature, so the reply's bytes sniff as an image.
var imagesTestPNG = []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRedited")

func imagesTestCall() llm.ImageCall {
	call := imageTestCall()
	call.Model, call.Endpoint = "black-forest-labs/flux-image", llm.ImageEndpointImages
	return call
}

func imagesReplyBody(entry string, cost string) string {
	return `{"data":[` + entry + `],"usage":{"prompt_tokens":1200,"completion_tokens":4175,"cost":` + cost + `}}`
}

func imagesEntry(payload []byte, mediaType string) string {
	entry := `{"b64_json":"` + base64.StdEncoding.EncodeToString(payload) + `"`
	if mediaType != "" {
		entry += `,"media_type":"` + mediaType + `"`
	}
	return entry + `}`
}

// imagesTestClient serves the handler under /v1 with an API key, counting every request
// that is not the images POST so a test can prove nothing else was reached.
func imagesTestClient(t *testing.T, handler http.HandlerFunc) (*Client, *atomic.Int32) {
	t.Helper()
	var stray atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/v1/images" {
			stray.Add(1)
		}
		handler(w, r)
	}))
	t.Cleanup(srv.Close)
	return New(llm.AdapterConfig{ProviderID: "test", BaseURL: srv.URL + "/v1", APIKey: "sk-test", ReasoningFormat: "openrouter"}, srv.Client()), &stray
}

// MODEL-103: the images route posts the documented body to /images — the photo first, the
// frame only when the model takes two or more input images — with no chat-only key.
func TestEditImageOnImagesSendsTheDocumentedRequest(t *testing.T) {
	frame := llm.ImagePart([]byte("saved-frame"), "image/png")
	photoURL := "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(imageTestPhoto)
	frameURL := "data:image/png;base64," + base64.StdEncoding.EncodeToString(frame.Image)
	for _, tc := range []struct {
		limit     int
		withFrame bool
		want      []string
	}{
		{0, false, []string{photoURL}},
		{0, true, []string{photoURL}},
		{1, true, []string{photoURL}},
		{3, false, []string{photoURL}},
		{3, true, []string{photoURL, frameURL}},
	} {
		call := imagesTestCall()
		call.ReferenceLimit = tc.limit
		if tc.withFrame {
			call.Frame = &frame
		}
		client, stray := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("Authorization") != "Bearer sk-test" {
				t.Errorf("authorization = %q", r.Header.Get("Authorization"))
			}
			var body map[string]json.RawMessage
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
				t.Fatal(err)
			}
			for _, key := range []string{"provider", "messages", "modalities"} {
				if _, ok := body[key]; ok {
					t.Errorf("limit %d: body carries %q", tc.limit, key)
				}
			}
			var wire struct {
				Model           string        `json:"model"`
				Prompt          string        `json:"prompt"`
				InputReferences []contentPart `json:"input_references"`
				AspectRatio     string        `json:"aspect_ratio"`
				Resolution      string        `json:"resolution"`
				N               int           `json:"n"`
				ResponseFormat  string        `json:"response_format"`
			}
			raw, _ := json.Marshal(body)
			_ = json.Unmarshal(raw, &wire)
			if wire.Model != call.Model || wire.Prompt != call.Instruction || wire.AspectRatio != "1:1" || wire.Resolution != "1K" || wire.N != 1 || wire.ResponseFormat != "b64_json" {
				t.Errorf("limit %d: wire = %+v", tc.limit, wire)
			}
			if len(wire.InputReferences) != len(tc.want) {
				t.Fatalf("limit %d frame %v: references = %+v", tc.limit, tc.withFrame, wire.InputReferences)
			}
			for i, want := range tc.want {
				ref := wire.InputReferences[i]
				if ref.Type != "image_url" || ref.ImageURL == nil || ref.ImageURL.URL != want {
					t.Errorf("limit %d: reference %d = %+v", tc.limit, i, ref)
				}
			}
			_, _ = w.Write([]byte(imagesReplyBody(imagesEntry(imagesTestPNG, "image/png"), "0.04")))
		})
		if _, err := client.EditImage(context.Background(), call); err != nil {
			t.Fatalf("limit %d: %v", tc.limit, err)
		}
		if stray.Load() != 0 {
			t.Fatalf("limit %d: %d requests outside POST /images", tc.limit, stray.Load())
		}
	}
}

// The reply's first b64_json entry is the image; usage and cost settle like a completion's.
func TestEditImageOnImagesReadsTheImageAndUsage(t *testing.T) {
	client, _ := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(imagesReplyBody(`{"url":"https://cdn.example/x.png"},`+imagesEntry([]byte("webp-bytes"), "image/webp"), "0.04")))
	})
	out, err := client.EditImage(context.Background(), imagesTestCall())
	if err != nil {
		t.Fatal(err)
	}
	if string(out.Image.Bytes) != "webp-bytes" || out.Image.MIME != "image/webp" {
		t.Fatalf("image = %q %q", out.Image.Bytes, out.Image.MIME)
	}
	if out.Usage.PromptTokens != 1200 || out.Usage.CompletionTokens != 4175 || !out.Usage.CostReported || out.Usage.CostMicrousd != 40000 {
		t.Fatalf("usage = %+v", out.Usage)
	}

	client, _ = imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(imagesReplyBody(imagesEntry(imagesTestPNG, ""), "null")))
	})
	out, err = client.EditImage(context.Background(), imagesTestCall())
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(out.Image.Bytes, imagesTestPNG) || out.Image.MIME != "image/png" {
		t.Fatalf("sniffed image = %q %q", out.Image.Bytes, out.Image.MIME)
	}
	if out.Usage.CostReported || out.Usage.CompletionTokens != 4175 {
		t.Fatalf("null cost usage = %+v", out.Usage)
	}

	client, _ = imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(imagesReplyBody(imagesEntry([]byte("plain text, not an image"), ""), "0.04")))
	})
	if _, err := client.EditImage(context.Background(), imagesTestCall()); !errors.Is(err, llm.ErrBadOutput) {
		t.Fatalf("non-image bytes: err = %v", err)
	}
}

// A URL-only entry and an empty data list carry no image: ErrNoImage keeps the usage, and
// the named URL is never fetched.
func TestEditImageOnImagesWithoutAnInlineImageIsNoImage(t *testing.T) {
	for name, entry := range map[string]string{
		"url only":   `{"url":"__SERVER__/v1/generated.png"}`,
		"empty data": ``,
	} {
		var serverURL string
		client, stray := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
			if r.Method == http.MethodPost {
				_, _ = w.Write([]byte(imagesReplyBody(strings.ReplaceAll(entry, "__SERVER__", serverURL), "0.04")))
			}
		})
		serverURL = strings.TrimSuffix(client.baseURL, "/v1")
		out, err := client.EditImage(context.Background(), imagesTestCall())
		if !errors.Is(err, llm.ErrNoImage) || !errors.Is(err, llm.ErrBadOutput) {
			t.Fatalf("%s: err = %v", name, err)
		}
		if !out.Usage.CostReported || out.Usage.CostMicrousd != 40000 || out.Usage.CompletionTokens != 4175 {
			t.Fatalf("%s: usage = %+v", name, out.Usage)
		}
		if stray.Load() != 0 {
			t.Fatalf("%s: the named URL was fetched", name)
		}
	}
}

func TestEditImageOnImagesRefusesBadOutput(t *testing.T) {
	over := make([]byte, llm.ImageMaxResultBytes+1)
	for name, body := range map[string]string{
		"malformed base64": imagesReplyBody(`{"b64_json":"%%%","media_type":"image/png"}`, "0.04"),
		"image over limit": imagesReplyBody(imagesEntry(over, "image/png"), "0.04"),
		"body over limit":  `{"data":[],"pad":"` + strings.Repeat("x", llm.ImageMaxResponseBytes) + `"}`,
	} {
		client, _ := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
			_, _ = w.Write([]byte(body))
		})
		if _, err := client.EditImage(context.Background(), imagesTestCall()); !errors.Is(err, llm.ErrBadOutput) || errors.Is(err, llm.ErrNoImage) {
			t.Fatalf("%s: err = %v", name, err)
		}
	}
}

func TestEditImageOnImagesFollowsNoRedirectAndNeverReplays(t *testing.T) {
	var posts atomic.Int32
	client, stray := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/v1/images" {
			posts.Add(1)
			http.Redirect(w, r, "/elsewhere", http.StatusTemporaryRedirect)
		}
	})
	if _, err := client.EditImage(context.Background(), imagesTestCall()); err == nil {
		t.Fatal("a redirect answered as success")
	}
	if posts.Load() != 1 || stray.Load() != 0 {
		t.Fatalf("posts = %d, redirect followed = %d", posts.Load(), stray.Load())
	}
}

// Error replies map onto the kinds a chat image call gets from the same answer: httpError
// for a non-2xx status and kindOfMessage for an error inside a 200 body.
func TestEditImageOnImagesMapsErrorsLikeAChatCall(t *testing.T) {
	for _, tc := range []struct {
		status int
		body   string
		want   error
	}{
		{http.StatusTooManyRequests, `{"error":{"code":429,"message":"Rate limit exceeded"}}`, llm.ErrRateLimited},
		{http.StatusPaymentRequired, `{"error":{"code":402,"message":"Insufficient credits"}}`, nil},
		{http.StatusNotFound, `{"error":{"code":404,"message":"No endpoints found for black-forest-labs/flux-image"}}`, llm.ErrModelUnavailable},
		{http.StatusBadGateway, `{"error":{"code":502,"message":"Upstream error"}}`, nil},
		{http.StatusOK, `{"error":{"code":429,"message":"upstream busy"},"usage":{"prompt_tokens":10,"completion_tokens":0,"cost":0.001}}`, llm.ErrRateLimited},
		{http.StatusOK, `{"error":{"code":404,"message":"No endpoints found matching your data policy"}}`, llm.ErrModelUnavailable},
	} {
		var kinds [2]*llm.ProviderError
		for i, endpoint := range []llm.ImageEndpoint{llm.ImageEndpointChat, llm.ImageEndpointImages} {
			client, _ := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
				w.WriteHeader(tc.status)
				_, _ = w.Write([]byte(tc.body))
			})
			call := imagesTestCall()
			call.Endpoint = endpoint
			_, err := client.EditImage(context.Background(), call)
			if !errors.As(err, &kinds[i]) {
				t.Fatalf("%d via %d: err = %v", tc.status, endpoint, err)
			}
		}
		chat, images := kinds[0], kinds[1]
		if images.Status != tc.status || images.Kind != tc.want {
			t.Errorf("%d: images = %+v, want kind %v", tc.status, images, tc.want)
		}
		if images.Kind != chat.Kind || images.Cause != chat.Cause || images.Status != chat.Status || images.Code != chat.Code {
			t.Errorf("%d: images %+v differs from chat %+v", tc.status, images, chat)
		}
	}
}

// MODEL-68: the images endpoint has no zero-price pin, so a free call is refused before any
// request is built.
func TestFreeEditImageOnImagesIsUnavailable(t *testing.T) {
	var requests atomic.Int32
	client, _ := imagesTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
	})
	call := imagesTestCall()
	call.FreeCall = true
	if _, err := client.EditImage(context.Background(), call); !errors.Is(err, llm.ErrFreePathUnavailable) {
		t.Fatalf("err = %v", err)
	}
	if requests.Load() != 0 {
		t.Fatalf("requests = %d", requests.Load())
	}
}
