package llm_test

import (
	"context"
	"encoding/base64"
	"errors"
	"testing"

	"github.com/postpilot/backend/internal/llm"
)

// fakeImageProvider is a completion provider that can also edit images.
type fakeImageProvider struct {
	fakeProvider
	imageCalls int
	lastImage  llm.ImageCall
	reply      llm.ImageResponse
}

func (f *fakeImageProvider) EditImage(_ context.Context, call llm.ImageCall) (llm.ImageResponse, error) {
	f.imageCalls++
	f.lastImage = call
	return f.reply, nil
}

func imageRegistry(t *testing.T, p *fakeImageProvider, models ...llm.SourceModel) *llm.Registry {
	t.Helper()
	adapters := map[string]llm.AdapterFactory{"fake": func(cfg llm.AdapterConfig) (llm.Provider, error) {
		p.name = cfg.ProviderID
		return p, nil
	}}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adapters, fakeSource{models: models}, opts)
	if err != nil {
		t.Fatal(err)
	}
	return reg
}

func imageEdit(model string) llm.ImageEditRequest {
	return llm.ImageEditRequest{Ref: llm.ModelRef{ProviderID: "openrouter", ModelID: model}, Stage: "thumbnail", Instruction: "add the title", Photo: llm.ImagePart([]byte("jpeg"), "image/jpeg")}
}

// THUMB-9: only a model that takes an image AND returns one can edit; every other model,
// and a malformed request, is refused before the provider sees anything.
func TestEditImageRefusesBeforeAnyRequest(t *testing.T) {
	p := &fakeImageProvider{reply: llm.ImageResponse{Image: llm.EncodedImage{Bytes: []byte("png"), MIME: "image/png"}}}
	reg := imageRegistry(t, p,
		llm.SourceModel{ModelID: "editor", Vision: true, ImageOutput: true, ChatEndpoint: true},
		llm.SourceModel{ModelID: "text-to-image", ImageOutput: true},
		llm.SourceModel{ModelID: "vision-only", Vision: true},
		llm.SourceModel{ModelID: "gone", Vision: true, ImageOutput: true, ChatEndpoint: true, Delisted: true},
	)
	noInstruction := imageEdit("editor")
	noInstruction.Instruction = "  "
	noPhoto := imageEdit("editor")
	noPhoto.Photo = llm.TextPart("not a photo")
	badFrame := imageEdit("editor")
	textFrame := llm.TextPart("not an image")
	badFrame.Frame = &textFrame
	for name, tc := range map[string]struct {
		req  llm.ImageEditRequest
		want error
	}{
		"no image input":  {imageEdit("text-to-image"), llm.ErrUnsupported},
		"no image output": {imageEdit("vision-only"), llm.ErrUnsupported},
		"delisted":        {imageEdit("gone"), llm.ErrModelUnavailable},
		"unregistered":    {imageEdit("unknown"), llm.ErrModelUnavailable},
		"no instruction":  {noInstruction, llm.ErrUnsupported},
		"no photo":        {noPhoto, llm.ErrUnsupported},
		"invalid frame":   {badFrame, llm.ErrUnsupported},
	} {
		if _, err := reg.EditImage(context.Background(), tc.req); !errors.Is(err, tc.want) {
			t.Errorf("%s: err = %v, want %v", name, err, tc.want)
		}
	}
	if p.imageCalls != 0 || p.calls != 0 {
		t.Fatalf("refusals reached the provider: %d image, %d completion", p.imageCalls, p.calls)
	}

	req := imageEdit("editor")
	frame := llm.ImagePart([]byte("frame"), "image/png")
	req.Frame = &frame
	out, err := reg.EditImage(context.Background(), req)
	if err != nil || string(out.Image.Bytes) != "png" || p.imageCalls != 1 {
		t.Fatalf("out=%+v err=%v calls=%d", out, err, p.imageCalls)
	}
	if p.lastImage.Frame != req.Frame || p.lastImage.Model != "editor" || p.lastImage.Instruction != "add the title" || p.lastImage.FreeCall {
		t.Fatalf("call = %+v", p.lastImage)
	}
}

// A provider that answers with no image bytes is ErrNoImage, never an empty success.
func TestEditImageWithAnEmptyImageIsNoImage(t *testing.T) {
	p := &fakeImageProvider{}
	reg := imageRegistry(t, p, llm.SourceModel{ModelID: "editor", Vision: true, ImageOutput: true, ChatEndpoint: true})
	if _, err := reg.EditImage(context.Background(), imageEdit("editor")); !errors.Is(err, llm.ErrNoImage) {
		t.Fatalf("err = %v", err)
	}
}

// With model grades on, an image edit needs the trusted admission like a completion; a
// free admission makes the adapter pin its zero-price path.
func TestEditImageFollowsTheAdmittedGrade(t *testing.T) {
	p := &fakeImageProvider{reply: llm.ImageResponse{Image: llm.EncodedImage{Bytes: []byte("png"), MIME: "image/png"}}}
	reg := imageRegistry(t, p, llm.SourceModel{ModelID: "editor", Vision: true, ImageOutput: true, ChatEndpoint: true}).WithModelGrades()
	req := imageEdit("editor")
	if _, err := reg.EditImage(context.Background(), req); !errors.Is(err, llm.ErrModelUnavailable) || p.imageCalls != 0 {
		t.Fatalf("unadmitted: err=%v calls=%d", err, p.imageCalls)
	}
	ctx := llm.WithAdmittedCalls(context.Background(), []llm.AdmittedCall{{Ref: req.Ref, Stage: "thumbnail", Grade: "free"}})
	if _, err := reg.EditImage(ctx, req); err != nil || !p.lastImage.FreeCall {
		t.Fatalf("free admission: err=%v call=%+v", err, p.lastImage)
	}
}

// A completion-only provider cannot edit images whatever the catalog says.
func TestEditImageNeedsAnImageCapableProvider(t *testing.T) {
	p := &fakeProvider{}
	reg, err := llm.Parse([]byte(goodYAML), env(map[string]string{"TEST_KEY": "k"}), adaptersWith(p), fakeSource{models: []llm.SourceModel{{ModelID: "editor", Vision: true, ImageOutput: true, ChatEndpoint: true}}}, opts)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := reg.EditImage(context.Background(), imageEdit("editor")); !errors.Is(err, llm.ErrUnsupported) || p.calls != 0 {
		t.Fatalf("err=%v calls=%d", err, p.calls)
	}
	if info, ok := reg.Lookup(imageEdit("editor").Ref); !ok || !info.ImageOutput || !info.Vision {
		t.Fatalf("info = %+v", info)
	}
}

func TestDecodeImageDataURLSizeLimit(t *testing.T) {
	data := make([]byte, llm.ImageMaxResultBytes+1)
	for _, size := range []int{llm.ImageMaxResultBytes, llm.ImageMaxResultBytes + 1} {
		url := "data:image/png;base64," + base64.StdEncoding.EncodeToString(data[:size])
		img, err := llm.DecodeImageDataURL(url)
		if size <= llm.ImageMaxResultBytes && (err != nil || len(img.Bytes) != size) {
			t.Fatalf("at the limit: got %d bytes, %v", len(img.Bytes), err)
		}
		if size > llm.ImageMaxResultBytes && !errors.Is(err, llm.ErrBadOutput) {
			t.Fatalf("over the limit: %v", err)
		}
	}
}

// MODEL-103: the resolved call names the model's own endpoint — chat completions whenever
// chat is on, the images endpoint only when chat is off — and carries the catalog's input-
// image limit; a model on neither endpoint is refused before the provider is called.
func TestEditImageRoutesToTheModelsEndpoint(t *testing.T) {
	p := &fakeImageProvider{reply: llm.ImageResponse{Image: llm.EncodedImage{Bytes: []byte("png"), MIME: "image/png"}}}
	reg := imageRegistry(t, p,
		llm.SourceModel{ModelID: "chat-only", Vision: true, ImageOutput: true, ChatEndpoint: true},
		llm.SourceModel{ModelID: "both", Vision: true, ImageOutput: true, ChatEndpoint: true, ImagesEndpoint: true, ImageReferenceMax: 4},
		llm.SourceModel{ModelID: "images-only", Vision: true, ImageOutput: true, ImagesEndpoint: true, ImageReferenceMax: 3},
		llm.SourceModel{ModelID: "images-unknown", Vision: true, ImageOutput: true, ImagesEndpoint: true},
		llm.SourceModel{ModelID: "neither", Vision: true, ImageOutput: true},
	)
	for model, want := range map[string]struct {
		endpoint llm.ImageEndpoint
		limit    int
	}{
		"chat-only":      {llm.ImageEndpointChat, 0},
		"both":           {llm.ImageEndpointChat, 4},
		"images-only":    {llm.ImageEndpointImages, 3},
		"images-unknown": {llm.ImageEndpointImages, 0},
	} {
		if _, err := reg.EditImage(context.Background(), imageEdit(model)); err != nil {
			t.Fatalf("%s: %v", model, err)
		}
		if p.lastImage.Model != model || p.lastImage.Endpoint != want.endpoint || p.lastImage.ReferenceLimit != want.limit {
			t.Errorf("%s: call = %+v, want endpoint %d limit %d", model, p.lastImage, want.endpoint, want.limit)
		}
	}
	calls := p.imageCalls
	if _, err := reg.EditImage(context.Background(), imageEdit("neither")); !errors.Is(err, llm.ErrUnsupported) {
		t.Fatalf("neither: err = %v", err)
	}
	if p.imageCalls != calls || p.calls != 0 {
		t.Fatalf("a model on neither endpoint reached the provider: %d image, %d completion", p.imageCalls-calls, p.calls)
	}
}

// The images route decodes a bare base64 payload under the same bound as a data URL.
func TestDecodeImageBase64SharesTheBound(t *testing.T) {
	if _, err := llm.DecodeImageBase64("", ""); !errors.Is(err, llm.ErrNoImage) {
		t.Fatalf("empty: %v", err)
	}
	if _, err := llm.DecodeImageBase64("image/png", "%%%"); !errors.Is(err, llm.ErrBadOutput) {
		t.Fatalf("malformed: %v", err)
	}
	over := base64.StdEncoding.EncodeToString(make([]byte, llm.ImageMaxResultBytes+1))
	if _, err := llm.DecodeImageBase64("image/png", over); !errors.Is(err, llm.ErrBadOutput) {
		t.Fatalf("over the limit: %v", err)
	}
	img, err := llm.DecodeImageBase64("image/webp", base64.StdEncoding.EncodeToString([]byte("ok")))
	if err != nil || string(img.Bytes) != "ok" || img.MIME != "image/webp" {
		t.Fatalf("img = %+v err = %v", img, err)
	}
}
