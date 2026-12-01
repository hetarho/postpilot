package openaicompat

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"github.com/postpilot/backend/internal/llm"
)

// The images endpoint's fixed request shape (MODEL-103): one square image at the 1K tier,
// returned inline so the server never fetches a URL a reply names.
const (
	imagesAspectRatio    = "1:1"
	imagesResolution     = "1K"
	imagesResponseFormat = "b64_json"
	// imagesFrameMinReferences is the least input-image limit that leaves room for the saved
	// frame beside the photo; an unknown limit (0) or 1 sends the photo alone.
	imagesFrameMinReferences = 2
)

// imagesRequest is `POST {base_url}/images`. It carries no `provider` object: the chat
// routing keys (allow_fallbacks, require_parameters, max_price) are chat-only.
type imagesRequest struct {
	Model           string        `json:"model"`
	Prompt          string        `json:"prompt"`
	InputReferences []contentPart `json:"input_references"`
	AspectRatio     string        `json:"aspect_ratio"`
	Resolution      string        `json:"resolution"`
	N               int           `json:"n"`
	ResponseFormat  string        `json:"response_format"`
}

// imagesReply reads only the generated entries; usage and an in-body error are read through
// chatChunk, so they fold exactly as a completion's do.
type imagesReply struct {
	Data []struct {
		B64JSON   string `json:"b64_json"`
		URL       string `json:"url"`
		MediaType string `json:"media_type"`
	} `json:"data"`
}

// editImageOnImages sends the instruction as the prompt and the photo first, then the frame
// only when the model's limit allows a second input image (MODEL-102, THUMB-2).
func (c *Client) editImageOnImages(ctx context.Context, call llm.ImageCall) (llm.ImageResponse, error) {
	// MODEL-68: the images endpoint offers no zero-price pin, so no free call is sent.
	if call.FreeCall {
		return llm.ImageResponse{}, llm.ErrFreePathUnavailable
	}
	references := []contentPart{imagePart(call.Photo)}
	if call.Frame != nil && call.ReferenceLimit >= imagesFrameMinReferences {
		references = append(references, imagePart(*call.Frame))
	}
	raw, err := c.postImage(ctx, "/images", imagesRequest{
		Model:           call.Model,
		Prompt:          call.Instruction,
		InputReferences: references,
		AspectRatio:     imagesAspectRatio,
		Resolution:      imagesResolution,
		N:               1,
		ResponseFormat:  imagesResponseFormat,
	})
	if err != nil {
		return llm.ImageResponse{}, err
	}
	return c.readImages(raw)
}

// readImages keeps the reported usage beside every failure after the provider answered. The
// first entry carrying `b64_json` is the image; an entry naming only a URL carries none and
// the URL is never fetched.
func (c *Client) readImages(raw []byte) (llm.ImageResponse, error) {
	var chunk chatChunk
	var reply imagesReply
	if err := json.Unmarshal(raw, &chunk); err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%w: %s sent an unreadable response: %v", llm.ErrBadOutput, c.name, err)
	}
	if err := json.Unmarshal(raw, &reply); err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%w: %s sent an unreadable response: %v", llm.ErrBadOutput, c.name, err)
	}
	var text strings.Builder
	var folded llm.Response
	err := c.apply(chunk, &text, &folded)
	out := llm.ImageResponse{Usage: folded.Usage}
	if err != nil {
		return out, err
	}
	for _, entry := range reply.Data {
		if entry.B64JSON == "" {
			continue
		}
		mime := ""
		if strings.HasPrefix(entry.MediaType, "image/") {
			mime = entry.MediaType
		}
		decoded, err := llm.DecodeImageBase64(mime, entry.B64JSON)
		if err != nil {
			return out, err
		}
		if decoded.MIME == "" {
			sniffed := http.DetectContentType(decoded.Bytes)
			if !strings.HasPrefix(sniffed, "image/") {
				return out, fmt.Errorf("%w: %s returned %s, not an image", llm.ErrBadOutput, c.name, sniffed)
			}
			decoded.MIME = sniffed
		}
		out.Image = decoded
		return out, nil
	}
	return out, fmt.Errorf("%w: %s returned no inline image", llm.ErrNoImage, c.name)
}
