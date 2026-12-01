package openaicompat

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"sync/atomic"
	"testing"

	"github.com/postpilot/backend/internal/llm"
)

var (
	imageTestPhoto  = []byte("photo-jpeg-bytes")
	imageTestResult = []byte("edited-png-bytes")
)

func imageTestCall() llm.ImageCall {
	return llm.ImageCall{Model: "google/gemini-image", Instruction: "제목을 그려 주세요", Photo: llm.ImagePart(imageTestPhoto, "image/jpeg")}
}

func imageReplyBody(withImage bool) string {
	images := `[]`
	if withImage {
		images = `[{"type":"image_url","image_url":{"url":"data:image/png;base64,` + base64.StdEncoding.EncodeToString(imageTestResult) + `"}}]`
	}
	return `{"choices":[{"message":{"role":"assistant","content":"done","images":` + images + `},"finish_reason":"stop"}],"usage":{"prompt_tokens":1300,"completion_tokens":1290,"cost":0.039}}`
}

// The request carries the modalities, the instruction and the photo as an image_url data
// URL, unstreamed; the reply's image data URL decodes to the bytes and MIME the provider sent.
func TestEditImageSendsModalitiesAndDecodesTheImage(t *testing.T) {
	client := strictTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Model      string         `json:"model"`
			Modalities []string       `json:"modalities"`
			Stream     bool           `json:"stream"`
			Provider   map[string]any `json:"provider"`
			Messages   []struct {
				Role    string        `json:"role"`
				Content []contentPart `json:"content"`
			} `json:"messages"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		if body.Model != "google/gemini-image" || body.Stream || len(body.Modalities) != 2 || body.Modalities[0] != "image" || body.Modalities[1] != "text" {
			t.Errorf("wire = %+v", body)
		}
		if len(body.Messages) != 1 || body.Messages[0].Role != "user" || len(body.Messages[0].Content) != 2 {
			t.Fatalf("messages = %+v", body.Messages)
		}
		parts := body.Messages[0].Content
		if parts[0].Type != "text" || parts[0].Text != "제목을 그려 주세요" {
			t.Errorf("instruction = %+v", parts[0])
		}
		if parts[1].Type != "image_url" || parts[1].ImageURL.URL != "data:image/jpeg;base64,"+base64.StdEncoding.EncodeToString(imageTestPhoto) {
			t.Errorf("photo = %+v", parts[1])
		}
		// The strict paid path: parameter filtering on, no pinned free leaf.
		if body.Provider["require_parameters"] != true || body.Provider["only"] != nil || body.Provider["max_price"] != nil {
			t.Errorf("paid routing = %+v", body.Provider)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(imageReplyBody(true)))
	})
	out, err := client.EditImage(context.Background(), imageTestCall())
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(out.Image.Bytes, imageTestResult) || out.Image.MIME != "image/png" {
		t.Fatalf("image = %q %q", out.Image.Bytes, out.Image.MIME)
	}
	if out.Usage.PromptTokens != 1300 || out.Usage.CompletionTokens != 1290 || !out.Usage.CostReported || out.Usage.CostMicrousd != 39000 {
		t.Fatalf("usage = %+v", out.Usage)
	}
}

func TestEditImageSendsTheFrameAfterTheBackgroundPhoto(t *testing.T) {
	call := imageTestCall()
	frame := llm.ImagePart([]byte("saved-frame"), "image/png")
	call.Frame = &frame
	client := strictTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Messages []struct{ Content []contentPart }
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.Messages) != 1 {
			t.Fatalf("invalid image request: %v", err)
		}
		parts := body.Messages[0].Content
		if len(parts) != 3 || parts[0].Text != call.Instruction {
			t.Fatalf("unexpected parts: %+v", parts)
		}
		for i, want := range []llm.Part{call.Photo, frame} {
			part := parts[i+1]
			if part.ImageURL == nil || part.ImageURL.URL != "data:"+want.MIME+";base64,"+base64.StdEncoding.EncodeToString(want.Image) {
				t.Errorf("image %d = %+v", i+1, part)
			}
		}
		_, _ = w.Write([]byte(imageReplyBody(true)))
	})
	if _, err := client.EditImage(context.Background(), call); err != nil {
		t.Fatal(err)
	}
}

// A reply with no image is ErrNoImage — a kind of ErrBadOutput — never an empty success,
// and the reported usage stays beside it for metering.
func TestEditImageWithoutAnImageIsATypedErrorKeepingUsage(t *testing.T) {
	client := strictTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(imageReplyBody(false)))
	})
	out, err := client.EditImage(context.Background(), imageTestCall())
	if !errors.Is(err, llm.ErrNoImage) || !errors.Is(err, llm.ErrBadOutput) {
		t.Fatalf("err = %v", err)
	}
	if llm.NormalizeFailure(err).Reason != llm.FailureReasonOutputInvalid {
		t.Fatalf("failure = %+v", llm.NormalizeFailure(err))
	}
	if len(out.Image.Bytes) != 0 || out.Usage.CompletionTokens != 1290 || !out.Usage.CostReported {
		t.Fatalf("out = %+v", out)
	}
}

func TestEditImageRefusesAMalformedImageAndFollowsNoRedirect(t *testing.T) {
	var redirected atomic.Bool
	client := strictTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/elsewhere" {
			redirected.Store(true)
			return
		}
		http.Redirect(w, r, "/elsewhere", http.StatusTemporaryRedirect)
	})
	if _, err := client.EditImage(context.Background(), imageTestCall()); err == nil || redirected.Load() {
		t.Fatalf("redirect followed=%v err=%v", redirected.Load(), err)
	}

	for name, url := range map[string]string{
		"not a data url": "https://cdn.example/a.png",
		"not an image":   "data:text/plain;base64,aGk=",
		"not base64":     "data:image/png;base64,%%%",
	} {
		client := strictTestClient(t, func(w http.ResponseWriter, r *http.Request) {
			_, _ = w.Write([]byte(`{"choices":[{"message":{"images":[{"image_url":{"url":"` + url + `"}}]},"finish_reason":"stop"}]}`))
		})
		if _, err := client.EditImage(context.Background(), imageTestCall()); !errors.Is(err, llm.ErrBadOutput) {
			t.Fatalf("%s: err = %v", name, err)
		}
	}
}

// A free image call is pinned to one verified zero-price leaf for image output
// (llm.FreeImageOutput): a leaf charging for output images is refused before the POST.
func TestFreeEditImagePinsAZeroPriceImageOutputLeaf(t *testing.T) {
	const model = "vendor/image:free"
	var charged atomic.Bool
	var posts atomic.Int32
	client := strictTestClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			leaf := pricedEndpoint{Tag: "free-host", ModelID: model, Pricing: map[string]json.RawMessage{
				"prompt": json.RawMessage(`"0"`), "completion": json.RawMessage(`"0"`),
			}}
			if charged.Load() {
				leaf.Pricing["image_output"] = json.RawMessage(`"0.00003"`)
			}
			endpointResponse(w, model, leaf)
			return
		}
		posts.Add(1)
		var body struct {
			Provider strictRouting `json:"provider"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		if body.Provider.AllowFallbacks || !body.Provider.RequireParameters || len(body.Provider.Only) != 1 || body.Provider.Only[0] != "free-host" || body.Provider.MaxPrice.Image != "0" {
			t.Errorf("unsafe free route: %+v", body.Provider)
		}
		_, _ = w.Write([]byte(imageReplyBody(true)))
	})
	call := imageTestCall()
	call.Model, call.FreeCall = model, true
	if _, err := client.EditImage(context.Background(), call); err != nil {
		t.Fatal(err)
	}
	charged.Store(true)
	if _, err := client.EditImage(context.Background(), call); !errors.Is(err, llm.ErrFreePathUnavailable) {
		t.Fatalf("charged leaf = %v", err)
	}
	if posts.Load() != 1 {
		t.Fatalf("posts = %d", posts.Load())
	}
}
