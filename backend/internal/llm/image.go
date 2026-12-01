package llm

import (
	"context"
	"encoding/base64"
	"fmt"
	"strings"
)

// Image-edit limits belong to the provider boundary, like the speech ones: the reply
// carries the edited image inline as a base64 data URL, so the whole answer is bounded.
const (
	ImageMaxResultBytes   = 16 << 20
	ImageMaxResponseBytes = 32 << 20
	// Includes up to 1,000 user-supplied Unicode characters and the edit instructions.
	ImageMaxInstruction = 6_000
)

// ErrNoImage is an image call that came back without an image. It is a kind of
// ErrBadOutput, so Failure maps it to MODEL_OUTPUT_INVALID; it is never an empty success.
var ErrNoImage = fmt.Errorf("%w: the model returned no image", ErrBadOutput)

// ImageEditRequest sends a background photo, an optional frame and an instruction
// for one edited image (THUMB-2). Ref and Stage are explicit, like every model call
// (MODEL-1): the registry reads no default and resolves the admitted grade by both.
type ImageEditRequest struct {
	Ref         ModelRef
	Stage       string
	Instruction string
	// Photo is an image part (ImagePart): the owner's photo the model edits.
	Photo Part
	// Frame is the saved example whose foreground layout the new photo should inherit.
	Frame *Part
}

// EncodedImage owns the returned bytes and their MIME type as the provider declared them.
type EncodedImage struct {
	Bytes []byte
	MIME  string
}

// ImageResponse is one edited image with the usage the provider reported.
type ImageResponse struct {
	Image EncodedImage
	Usage Usage
	// Text is any prose the model sent beside the image; diagnostic only.
	Text         string
	FinishReason string
}

// ImageEndpoint is the API an image edit is sent to (MODEL-103). The zero value is chat
// completions, the call every image model took before the catalog published endpoints.
type ImageEndpoint int

const (
	// ImageEndpointChat is chat completions with an image output modality.
	ImageEndpointChat ImageEndpoint = iota
	// ImageEndpointImages is the images endpoint (`POST {base_url}/images`).
	ImageEndpointImages
)

// ImageCall is the adapter-facing form: the registry fills Model, FreeCall, Endpoint and
// ReferenceLimit after the capability and admission checks, exactly as it does for Request.
type ImageCall struct {
	Model       string
	Instruction string
	Photo       Part
	Frame       *Part
	FreeCall    bool
	Endpoint    ImageEndpoint
	// ReferenceLimit is the most input images the images endpoint accepts for this model,
	// 0 when unknown (MODEL-102). The images route sends the frame only when it is 2 or more.
	ReferenceLimit int
}

// ImageProvider is the optional adapter capability for image edits. A provider that does
// not implement it cannot serve one, whatever the catalog says.
type ImageProvider interface {
	EditImage(ctx context.Context, call ImageCall) (ImageResponse, error)
}

func (r ImageEditRequest) validate() error {
	instruction := strings.TrimSpace(r.Instruction)
	if instruction == "" || len(r.Instruction) > ImageMaxInstruction {
		return fmt.Errorf("%w: an image edit needs an instruction of at most %d bytes", ErrUnsupported, ImageMaxInstruction)
	}
	if !r.Photo.Valid() || !r.Photo.IsImage() {
		return fmt.Errorf("%w: an image edit needs a background photo", ErrUnsupported)
	}
	if r.Frame != nil && (!r.Frame.Valid() || !r.Frame.IsImage()) {
		return fmt.Errorf("%w: the frame reference must be an image", ErrUnsupported)
	}
	return nil
}

// EditImage checks the model can take an image in and give one back before any network
// work, then runs one non-streaming call under the stage timeout.
func (r *Registry) EditImage(ctx context.Context, req ImageEditRequest) (ImageResponse, error) {
	call, err := r.resolveImage(ctx, req)
	if err != nil {
		return ImageResponse{}, err
	}
	editor, _ := r.provider.(ImageProvider)
	callCtx, cancel := context.WithTimeout(ctx, r.opts.Timeout)
	defer cancel()
	out, err := editor.EditImage(callCtx, call)
	if err == nil && len(out.Image.Bytes) == 0 {
		err = ErrNoImage
	}
	return out, err
}

func (r *Registry) resolveImage(ctx context.Context, req ImageEditRequest) (ImageCall, error) {
	if err := ctx.Err(); err != nil {
		return ImageCall{}, err
	}
	if err := req.validate(); err != nil {
		return ImageCall{}, err
	}
	free := false
	if r.modelGrades {
		grade, found := admittedGrade(ctx, req.Ref, req.Stage)
		switch {
		case !found:
			return ImageCall{}, ErrModelUnavailable
		case grade == "free":
			free = true
		case grade != "value" && grade != "balanced" && grade != "premium" && grade != "top":
			return ImageCall{}, ErrModelUnavailable
		}
	}
	if req.Ref.ProviderID != r.providerID {
		return ImageCall{}, fmt.Errorf("%w: %s is not registered", ErrModelUnavailable, req.Ref)
	}
	found, ok := r.source.Lookup(req.Ref.ModelID)
	if !ok {
		return ImageCall{}, fmt.Errorf("%w: %s is not registered", ErrModelUnavailable, req.Ref)
	}
	if r.disabled {
		return ImageCall{}, fmt.Errorf("%w: %s", ErrProviderDisabled, req.Ref)
	}
	if found.Delisted {
		return ImageCall{}, fmt.Errorf("%w: %s is no longer offered", ErrModelUnavailable, req.Ref)
	}
	// THUMB-9: the result must be the owner's photo, edited — a text-to-image model is refused.
	if !found.Vision {
		return ImageCall{}, fmt.Errorf("%w: %s does not take images", ErrUnsupported, req.Ref)
	}
	if !found.ImageOutput {
		return ImageCall{}, fmt.Errorf("%w: %s does not return images", ErrUnsupported, req.Ref)
	}
	// MODEL-103: chat completions first, the images endpoint only when chat is absent.
	var endpoint ImageEndpoint
	switch {
	case found.ChatEndpoint:
		endpoint = ImageEndpointChat
	case found.ImagesEndpoint:
		endpoint = ImageEndpointImages
	default:
		return ImageCall{}, fmt.Errorf("%w: %s is served on neither chat completions nor the images endpoint", ErrUnsupported, req.Ref)
	}
	if _, ok := r.provider.(ImageProvider); !ok {
		return ImageCall{}, fmt.Errorf("%w: %s cannot edit images", ErrUnsupported, r.providerID)
	}
	return ImageCall{Model: req.Ref.ModelID, Instruction: req.Instruction, Photo: req.Photo, Frame: req.Frame, FreeCall: free,
		Endpoint: endpoint, ReferenceLimit: found.ImageReferenceMax}, nil
}

// DecodeImageDataURL reads a `data:<mime>;base64,<payload>` URL into bytes, bounded by
// ImageMaxResultBytes. Only image MIME types are accepted.
func DecodeImageDataURL(url string) (EncodedImage, error) {
	header, payload, ok := strings.Cut(strings.TrimPrefix(url, "data:"), ",")
	if !ok || !strings.HasPrefix(url, "data:") {
		return EncodedImage{}, fmt.Errorf("%w: the image is not a data URL", ErrBadOutput)
	}
	mime, encoding, _ := strings.Cut(header, ";")
	if encoding != "base64" || !strings.HasPrefix(mime, "image/") {
		return EncodedImage{}, fmt.Errorf("%w: unsupported image data URL %q", ErrBadOutput, header)
	}
	return DecodeImageBase64(mime, payload)
}

// DecodeImageBase64 reads a standard base64 image payload, bounded by ImageMaxResultBytes
// before and after decoding; an empty payload is ErrNoImage. Both image-edit routes share it.
func DecodeImageBase64(mime, payload string) (EncodedImage, error) {
	if len(payload) > base64.StdEncoding.EncodedLen(ImageMaxResultBytes) {
		return EncodedImage{}, fmt.Errorf("%w: the image exceeds %d bytes", ErrBadOutput, ImageMaxResultBytes)
	}
	data, err := base64.StdEncoding.DecodeString(payload)
	if err != nil {
		return EncodedImage{}, fmt.Errorf("%w: unreadable image data: %v", ErrBadOutput, err)
	}
	if len(data) > ImageMaxResultBytes {
		return EncodedImage{}, fmt.Errorf("%w: the image exceeds %d bytes", ErrBadOutput, ImageMaxResultBytes)
	}
	if len(data) == 0 {
		return EncodedImage{}, ErrNoImage
	}
	return EncodedImage{Bytes: data, MIME: mime}, nil
}
