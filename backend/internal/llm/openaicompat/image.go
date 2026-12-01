package openaicompat

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/postpilot/backend/internal/llm"
)

// imageRequest is chat completions with an image output: `modalities` asks for the image
// beside any text, and the call is not streamed — the answer is one image, so there is no
// long draft to keep an intermediary awake for, and the image arrives whole in one message.
type imageRequest struct {
	Provider   any           `json:"provider,omitempty"`
	Model      string        `json:"model"`
	Messages   []chatMessage `json:"messages"`
	Modalities []string      `json:"modalities"`
	Stream     bool          `json:"stream"`
}

// imageRouting is the paid image path's routing: parameter filtering on, so a leaf that
// ignores `modalities` is never chosen to answer with text alone.
type imageRouting struct {
	RequireParameters bool `json:"require_parameters"`
}

// imageReply reads only what a completion reply does not: the images beside the message.
type imageReply struct {
	Choices []struct {
		Message struct {
			Images []struct {
				ImageURL imageURL `json:"image_url"`
			} `json:"images"`
		} `json:"message"`
	} `json:"choices"`
}

// EditImage sends the instruction, the new photo and any saved frame in that order.
// Both paths use the strict transport — no redirect is followed and the POST is never
// replayed — and a free call is pinned to one verified zero-price leaf for image output.
func (c *Client) EditImage(ctx context.Context, call llm.ImageCall) (llm.ImageResponse, error) {
	if !call.Photo.IsImage() || strings.TrimSpace(call.Instruction) == "" {
		return llm.ImageResponse{}, llm.ErrUnsupported
	}
	parts := []llm.Part{llm.TextPart(call.Instruction), call.Photo}
	if call.Frame != nil {
		parts = append(parts, *call.Frame)
	}
	wire := imageRequest{
		Model:      call.Model,
		Messages:   []chatMessage{{Role: string(llm.RoleUser), Content: content(parts, false)}},
		Modalities: []string{"image", "text"},
	}
	if call.FreeCall {
		endpoint, err := c.freeImageEndpoint(ctx, call.Model)
		if err != nil {
			return llm.ImageResponse{}, err
		}
		wire.Provider = &strictRouting{AllowFallbacks: false, RequireParameters: true,
			Only: []string{endpoint}, Order: []string{endpoint}, MaxPrice: strictPrices{
				Prompt: "0", Completion: "0", Request: "0", Image: "0", Audio: "0",
			}}
	} else if c.reasoningFormat == "openrouter" {
		wire.Provider = &imageRouting{RequireParameters: true}
	}
	body, err := json.Marshal(wire)
	if err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%s: encode request: %w", c.name, err)
	}
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%s: build request: %w", c.name, err)
	}
	httpReq.GetBody = nil
	if c.apiKey != "" {
		httpReq.Header.Set("Authorization", "Bearer "+c.apiKey)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")
	resp, err := c.strictHTTP().Do(httpReq)
	if err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%s: %w", c.name, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return llm.ImageResponse{}, c.httpError(resp)
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, llm.ImageMaxResponseBytes+1))
	if err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%s: read response: %w", c.name, err)
	}
	if len(raw) > llm.ImageMaxResponseBytes {
		return llm.ImageResponse{}, fmt.Errorf("%w: %s sent a response over %d bytes", llm.ErrBadOutput, c.name, llm.ImageMaxResponseBytes)
	}
	return c.readImage(raw)
}

// readImage keeps the reported usage beside every failure after the provider answered:
// a reply without an image may still have been billed. The usage, an in-body error, the
// text and the finish reason fold exactly as a completion's do; only the images are new.
func (c *Client) readImage(raw []byte) (llm.ImageResponse, error) {
	var chunk chatChunk
	var reply imageReply
	if err := json.Unmarshal(raw, &chunk); err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%w: %s sent an unreadable response: %v", llm.ErrBadOutput, c.name, err)
	}
	if err := json.Unmarshal(raw, &reply); err != nil {
		return llm.ImageResponse{}, fmt.Errorf("%w: %s sent an unreadable response: %v", llm.ErrBadOutput, c.name, err)
	}
	var text strings.Builder
	var folded llm.Response
	err := c.apply(chunk, &text, &folded)
	out := llm.ImageResponse{Usage: folded.Usage, Text: text.String(), FinishReason: folded.FinishReason}
	if err != nil {
		return out, err
	}
	for _, choice := range reply.Choices {
		for _, image := range choice.Message.Images {
			if len(out.Image.Bytes) > 0 || image.ImageURL.URL == "" {
				continue
			}
			decoded, err := llm.DecodeImageDataURL(image.ImageURL.URL)
			if err != nil {
				return out, err
			}
			out.Image = decoded
		}
	}
	if len(out.Image.Bytes) == 0 {
		return out, fmt.Errorf("%w (finish_reason=%q)", llm.ErrNoImage, out.FinishReason)
	}
	return out, nil
}

// freeImageEndpoint picks one verified zero-price leaf for an image-output call (MODEL-68).
func (c *Client) freeImageEndpoint(ctx context.Context, model string) (string, error) {
	if c.reasoningFormat != "openrouter" || !strictModelID.MatchString(model) || model == "openrouter/auto" {
		return "", llm.ErrUnsupported
	}
	endpoints, err := c.endpoints(ctx, c.strictHTTP(), model)
	if err != nil {
		return "", err
	}
	for _, endpoint := range endpoints {
		if freeLeaf(endpoint, endpoints, model, llm.FreeImageOutput) {
			return endpoint.Tag, nil
		}
	}
	return "", llm.ErrFreePathUnavailable
}
