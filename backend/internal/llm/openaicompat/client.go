// Package openaicompat is the adapter for every provider that speaks the OpenAI
// chat-completions protocol — OpenRouter, Together, Groq, Fireworks, DeepInfra, OpenAI,
// Ollama, vLLM, LM Studio, Google's compatible endpoint (PRD §6.4). Only the base URL
// differs between them.
//
// It is imported by the composition root alone (cmd/api); nothing above internal/llm
// sees it (ARCHITECTURE §2.1, enforced by llm's boundary test).
package openaicompat

import (
	"bufio"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"net/url"
	"regexp"
	"strings"

	"github.com/postpilot/backend/internal/llm"
)

// maxErrorBody bounds how much of an error response is read for its message.
const maxErrorBody = 64 << 10

// maxSSELine bounds one server-sent event line. A chunk is one token's worth of JSON
// normally, but a provider that does not stream sends the whole completion as one
// line, and a long draft has to fit.
const maxSSELine = 4 << 20

// Client implements llm.Provider over POST {base_url}/chat/completions.
type Client struct {
	name            string
	baseURL         string
	apiKey          string
	reasoningFormat string
	http            *http.Client
	endpointDocs    *endpointCache
}

// Factory is the llm.AdapterFactory for `adapter: openai_compatible`.
func Factory(cfg llm.AdapterConfig) (llm.Provider, error) {
	if strings.TrimSpace(cfg.BaseURL) == "" {
		return nil, fmt.Errorf("openai_compatible: base_url is required")
	}
	u, err := url.Parse(cfg.BaseURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, fmt.Errorf("openai_compatible: base_url must be an http(s) URL, got %q", cfg.BaseURL)
	}
	if cfg.ReasoningFormat != "" && cfg.ReasoningFormat != "openrouter" {
		return nil, fmt.Errorf("openai_compatible: reasoning_format must be openrouter or empty, got %q", cfg.ReasoningFormat)
	}
	return New(cfg, nil), nil
}

// New builds a client. A nil httpClient means http.DefaultClient; tests pass an
// httptest server's client. Per-call deadlines come from the context the registry
// sets, so the client itself carries no timeout.
func New(cfg llm.AdapterConfig, httpClient *http.Client) *Client {
	if httpClient == nil {
		httpClient = http.DefaultClient
	}
	return &Client{
		name:            cfg.ProviderID,
		baseURL:         strings.TrimRight(cfg.BaseURL, "/"),
		apiKey:          cfg.APIKey,
		reasoningFormat: cfg.ReasoningFormat,
		http:            httpClient,
		endpointDocs:    newEndpointCache(cfg.EndpointCacheTTL, cfg.EndpointFetchTimeout),
	}
}

func (c *Client) Name() string { return c.name }

// Complete runs one chat completion. The response is requested as a stream and joined
// here: a long draft can take minutes, and an idle connection with no bytes flowing is
// what intermediaries cut (PRD §6.6). The stream never leaves the process.
func (c *Client) Complete(ctx context.Context, req llm.Request) (llm.Response, error) {
	if err := req.ValidateParts(); err != nil {
		return llm.Response{}, err
	}
	if req.Execution != nil {
		return c.completeStrict(ctx, req)
	}
	wire := c.buildRequest(req)
	client := c.http
	if req.FreeCall {
		endpoint, err := c.freeEndpoint(ctx, req)
		if err != nil {
			return llm.Response{}, err
		}
		wire.Provider = &strictRouting{AllowFallbacks: false, RequireParameters: true,
			Only: []string{endpoint}, Order: []string{endpoint}, MaxPrice: strictPrices{
				Prompt: "0", Completion: "0", Request: "0", Image: "0", Audio: "0",
			}}
		client = c.strictHTTP()
	}
	body, err := json.Marshal(wire)
	if err != nil {
		return llm.Response{}, fmt.Errorf("%s: encode request: %w", c.name, err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return llm.Response{}, fmt.Errorf("%s: build request: %w", c.name, err)
	}
	// A keyless endpoint (a local Ollama) gets no header at all rather than "Bearer ".
	if c.apiKey != "" {
		httpReq.Header.Set("Authorization", "Bearer "+c.apiKey)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "text/event-stream, application/json")

	resp, err := client.Do(httpReq)
	if err != nil {
		return llm.Response{}, fmt.Errorf("%s: %w", c.name, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return llm.Response{}, c.httpError(resp)
	}

	var out llm.Response
	if strings.HasPrefix(resp.Header.Get("Content-Type"), "text/event-stream") {
		out, err = c.readStream(resp.Body)
	} else {
		// A provider that ignores `stream: true` answers with the whole completion.
		out, err = c.readJSON(resp.Body)
	}
	if err != nil {
		return out, err
	}
	if strings.TrimSpace(out.Text) == "" {
		// The 2026-09-03 failure shape: a model that reasoned through its whole budget and
		// wrote nothing. The usage is in hand right here, so the split is attached here — the
		// mid-JSON path in generation/parse.go attaches it for a non-empty body.
		if out.FinishReason == "length" && out.Usage.ReasoningTokens > 0 {
			return out, &llm.TruncatedError{
				ReasoningTokens:  out.Usage.ReasoningTokens,
				CompletionTokens: out.Usage.CompletionTokens,
			}
		}
		kind := llm.ErrBadOutput
		if out.FinishReason == "length" {
			kind = llm.ErrOutputTruncated
		}
		return out, fmt.Errorf("%w: %s returned an empty completion (finish_reason=%q)", kind, c.name, out.FinishReason)
	}
	return out, nil
}

// --- request shape ---

type chatRequest struct {
	Provider       *strictRouting  `json:"provider,omitempty"`
	Model          string          `json:"model"`
	Messages       []chatMessage   `json:"messages"`
	MaxTokens      int             `json:"max_tokens,omitempty"`
	Stream         bool            `json:"stream"`
	StreamOptions  *streamOptions  `json:"stream_options,omitempty"`
	ResponseFormat *responseFormat `json:"response_format,omitempty"`
	Reasoning      *reasoning      `json:"reasoning,omitempty"`
}

type chatMessage struct {
	Role string `json:"role"`
	// Content is a string for a text-only message and a part list when an image is
	// present — the string form is what every compatible server accepts.
	Content any `json:"content"`
}

type contentPart struct {
	Type     string    `json:"type"`
	Text     string    `json:"text,omitempty"`
	ImageURL *imageURL `json:"image_url,omitempty"`
	VideoURL *videoURL `json:"video_url,omitempty"`
}

type imageURL struct {
	URL string `json:"url"`
}

// processing sits inside video_url next to url in Chat Completions. Ordinary
// post URLs omit it; strict inline CLIP requests explicitly select static.
type videoURL struct {
	URL        string `json:"url"`
	Processing string `json:"processing,omitempty"`
}

type streamOptions struct {
	IncludeUsage bool `json:"include_usage"`
}

type reasoning struct {
	Effort  llm.ReasoningEffort `json:"effort,omitempty"`
	Enabled *bool               `json:"enabled,omitempty"`
}

type responseFormat struct {
	Type       string     `json:"type"`
	JSONSchema jsonSchema `json:"json_schema"`
}

type jsonSchema struct {
	Name   string          `json:"name"`
	Schema json.RawMessage `json:"schema"`
}

func (c *Client) buildRequest(req llm.Request) chatRequest {
	messages := make([]chatMessage, 0, len(req.Messages)+1)
	if req.System != "" {
		messages = append(messages, chatMessage{Role: "system", Content: req.System})
	}
	for _, m := range req.Messages {
		messages = append(messages, chatMessage{Role: string(m.Role), Content: content(m.Parts, c.VideoDelivery(req.Model).InlineStaticVideo)})
	}
	out := chatRequest{
		Model:         req.Model,
		Messages:      messages,
		MaxTokens:     req.MaxTokens,
		Stream:        true,
		StreamOptions: &streamOptions{IncludeUsage: true},
	}
	if req.JSONSchema != nil {
		// `strict` is deliberately not set: strict mode demands every property be required
		// and additionalProperties=false, and the schemas belong to the callers.
		out.ResponseFormat = &responseFormat{
			Type:       "json_schema",
			JSONSchema: jsonSchema{Name: "response", Schema: req.JSONSchema},
		}
	}
	if c.reasoningFormat == "openrouter" && req.DisableReasoning {
		enabled := false
		out.Reasoning = &reasoning{Enabled: &enabled}
	} else if c.reasoningFormat == "openrouter" && req.Reasoning != llm.ReasoningUnspecified && req.Reasoning != llm.ReasoningUnset {
		out.Reasoning = &reasoning{Effort: req.Reasoning}
	}
	return out
}

// staticProcessing is whether the model's documented profile takes the
// `processing: static` control (see Client.VideoDelivery); every other route
// sends the bounded inline part with no provider-specific processing field, and
// no route ever asks for adaptive exploration (CLIP-43).
func content(parts []llm.Part, staticProcessing bool) any {
	// A text-only message goes as a string: it is the one form every compatible server
	// accepts, and an empty part list must be "" rather than [] for the same reason.
	if len(parts) == 0 {
		return ""
	}
	if len(parts) == 1 && !parts[0].IsImage() && !parts[0].IsVideo() {
		return parts[0].Text
	}
	out := make([]contentPart, 0, len(parts))
	for _, p := range parts {
		if p.InlineVideo != nil {
			video := &videoURL{URL: "data:video/mp4;base64,"}
			if staticProcessing {
				video.Processing = "static"
			}
			out = append(out, contentPart{Type: "video_url", VideoURL: video})
			continue
		}
		if p.IsImage() {
			out = append(out, imagePart(p))
			continue
		}
		if p.IsVideo() {
			// The URL goes as the caller minted it. Nothing is inlined and nothing is
			// re-signed here: the bytes never enter this process (VIDEO-10).
			out = append(out, contentPart{Type: "video_url", VideoURL: &videoURL{URL: p.VideoURL}})
			continue
		}
		out = append(out, contentPart{Type: "text", Text: p.Text})
	}
	return out
}

// imagePart is an image part as an `image_url` data URL, `image/jpeg` when the part names
// no MIME type. Chat content and the images endpoint's input references share it.
func imagePart(p llm.Part) contentPart {
	mime := p.MIME
	if mime == "" {
		mime = "image/jpeg"
	}
	return contentPart{
		Type:     "image_url",
		ImageURL: &imageURL{URL: "data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(p.Image)},
	}
}

// --- response shape ---

type chatChunk struct {
	Choices []struct {
		Delta struct {
			Content string `json:"content"`
		} `json:"delta"`
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
		FinishReason string `json:"finish_reason"`
	} `json:"choices"`
	Usage *struct {
		PromptTokens     int             `json:"prompt_tokens"`
		CompletionTokens int             `json:"completion_tokens"`
		Cost             json.RawMessage `json:"cost"`
		// Where the completion budget went. Absent for a provider that does not report it,
		// which leaves the count zero — "not reported", like every other usage field.
		CompletionTokensDetails *struct {
			ReasoningTokens int `json:"reasoning_tokens"`
		} `json:"completion_tokens_details"`
	} `json:"usage"`
	Error *apiError `json:"error"`
}

type apiError struct {
	Message string `json:"message"`
	Code    any    `json:"code"`
}

func (c *Client) readStream(body io.Reader) (llm.Response, error) {
	var out llm.Response
	var text strings.Builder
	finished := false
	scanner := bufio.NewScanner(body)
	scanner.Buffer(make([]byte, 0, 64<<10), maxSSELine)
	for scanner.Scan() {
		line := scanner.Bytes()
		if !bytes.HasPrefix(line, []byte("data:")) {
			// Comments (": OPENROUTER PROCESSING"), event names, blank separators.
			continue
		}
		data := bytes.TrimSpace(bytes.TrimPrefix(line, []byte("data:")))
		if len(data) == 0 {
			continue
		}
		if bytes.Equal(data, []byte("[DONE]")) {
			finished = true
			break
		}
		var chunk chatChunk
		if err := json.Unmarshal(data, &chunk); err != nil {
			out.Text = text.String()
			return out, fmt.Errorf("%w: %s sent an unreadable stream chunk: %v", llm.ErrBadOutput, c.name, err)
		}
		if err := c.apply(chunk, &text, &out); err != nil {
			out.Text = text.String()
			return out, err
		}
		for _, choice := range chunk.Choices {
			finished = finished || choice.FinishReason != ""
		}
	}
	if err := scanner.Err(); err != nil {
		out.Text = text.String()
		return out, fmt.Errorf("%s: read stream: %w", c.name, err)
	}
	// A connection cut mid-stream looks like a clean EOF. Without a terminal marker —
	// `[DONE]` or a `finish_reason` — the text collected so far is a truncated draft, and
	// handing it on as the answer would be worse than failing.
	if !finished {
		out.Text = text.String()
		return out, fmt.Errorf("%w: %s stream ended before the completion finished", llm.ErrBadOutput, c.name)
	}
	out.Text = text.String()
	return out, nil
}

func (c *Client) readJSON(body io.Reader) (llm.Response, error) {
	var chunk chatChunk
	if err := json.NewDecoder(body).Decode(&chunk); err != nil {
		return llm.Response{}, fmt.Errorf("%w: %s sent an unreadable response: %v", llm.ErrBadOutput, c.name, err)
	}
	var out llm.Response
	var text strings.Builder
	if err := c.apply(chunk, &text, &out); err != nil {
		out.Text = text.String()
		return out, err
	}
	out.Text = text.String()
	return out, nil
}

// apply folds one chunk — a stream delta or a whole non-streamed answer — into the
// text and usage being collected. The two shapes differ only in where the content sits.
func (c *Client) apply(chunk chatChunk, text *strings.Builder, out *llm.Response) error {
	if chunk.Usage != nil {
		out.Usage.PromptTokens = chunk.Usage.PromptTokens
		out.Usage.CompletionTokens = chunk.Usage.CompletionTokens
		// One place for both response shapes: `apply` folds a stream's usage chunk and the
		// whole document a provider that ignores `stream: true` returns.
		if details := chunk.Usage.CompletionTokensDetails; details != nil {
			out.Usage.ReasoningTokens = details.ReasoningTokens
		}
		if len(chunk.Usage.Cost) > 0 && !bytes.Equal(bytes.TrimSpace(chunk.Usage.Cost), []byte("null")) {
			cost, err := decimalUSDTomicrousd(chunk.Usage.Cost)
			if err != nil {
				return fmt.Errorf("%w: %s sent invalid usage.cost: %v", llm.ErrBadOutput, c.name, err)
			}
			out.Usage.CostMicrousd = cost
			out.Usage.CostReported = true
		}
	}
	// A provider can fail mid-stream (a quota reached after the headers went out) and
	// says so inside the body rather than with a status code.
	if chunk.Error != nil {
		kind, cause := kindOfMessage(chunk.Error)
		return &llm.ProviderError{Provider: c.name, Status: http.StatusOK, Code: numericErrorCode(chunk.Error.Code), Message: chunk.Error.Message, Kind: kind, Cause: cause}
	}
	for _, choice := range chunk.Choices {
		text.WriteString(choice.Message.Content)
		text.WriteString(choice.Delta.Content)
		if choice.FinishReason != "" {
			out.FinishReason = choice.FinishReason
		}
	}
	return nil
}

func decimalUSDTomicrousd(raw []byte) (int64, error) {
	value := strings.TrimSpace(string(raw))
	if strings.HasPrefix(value, "\"") {
		var decoded string
		if err := json.Unmarshal(raw, &decoded); err != nil {
			return 0, err
		}
		value = decoded
	}
	amount, ok := new(big.Rat).SetString(value)
	if !ok || amount.Sign() < 0 {
		return 0, fmt.Errorf("must be a non-negative decimal")
	}
	amount.Mul(amount, big.NewRat(1_000_000, 1))
	quotient, remainder := new(big.Int), new(big.Int)
	quotient.QuoRem(amount.Num(), amount.Denom(), remainder)
	if new(big.Int).Lsh(remainder, 1).Cmp(amount.Denom()) >= 0 {
		quotient.Add(quotient, big.NewInt(1))
	}
	if !quotient.IsInt64() {
		return 0, fmt.Errorf("overflows int64 microusd")
	}
	return quotient.Int64(), nil
}

// --- error mapping ---

// modelNotFound matches the phrasings compatible servers use for an unknown model in a
// 400/404 body. A vanished free model lands here (PRD §6.5). Kept narrow on purpose: a
// 400 about `max_tokens` or `response_format` that happens to mention the word "model"
// must stay a generic error, or the user is told to re-pick a model that is fine.
var modelNotFound = regexp.MustCompile(`(?i)\bmodel\b[^.]{0,40}\b(not found|does not exist|not exist)\b|\b(no such|unknown) model\b|\binvalid model (id|name)\b|\bmodel not found\b|\bno endpoints found\b`)

// noEndpoint matches a gateway's answer that no endpoint will serve the model for this
// account — OpenRouter's "No endpoints found matching your data policy", "No allowed
// providers are available for the selected model" and its guardrail form "0 endpoints out
// of 1 requested are available matching your guardrail restrictions and data policy", and
// its shorter "No endpoints available matching your data policy". None of them is a
// malformed request: whatever status carries it, the model cannot be used as the account
// stands, and another model can.
var noEndpoint = regexp.MustCompile(`(?i)\bno endpoints found\b|\bno endpoints? available\b|\b0 endpoints? out of \d+ requested (are|is) available\b|\bno (allowed |available )?(providers|endpoints) (are|is) available\b`)

// policyRefusal tells an endpoint the account's own settings exclude (guardrails, privacy,
// data or training policy) apart from a model that is not offered at all.
var policyRefusal = regexp.MustCompile(`(?i)\bguardrail|\bdata policy\b|\bprivacy\b|\btraining\b`)

// modelUnavailable classifies a provider message as ErrModelUnavailable with its cause, or
// returns a nil kind when the message is not about the model's availability.
func modelUnavailable(message string, status int) (error, string) {
	if noEndpoint.MatchString(message) {
		if policyRefusal.MatchString(message) {
			return llm.ErrModelUnavailable, llm.ModelUnavailableCausePolicy
		}
		return llm.ErrModelUnavailable, llm.ModelUnavailableCauseGone
	}
	// A 404 alone is not "the model is gone": a wrong base_url or a gateway page is a 404
	// too. Only a body that says so means the model.
	if (status == http.StatusNotFound || status == http.StatusBadRequest || status == http.StatusOK) && modelNotFound.MatchString(message) {
		return llm.ErrModelUnavailable, llm.ModelUnavailableCauseGone
	}
	return nil, ""
}

func (c *Client) httpError(resp *http.Response) error {
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, maxErrorBody))
	message := strings.TrimSpace(string(raw))
	var envelope struct {
		Error *apiError `json:"error"`
	}
	if json.Unmarshal(raw, &envelope) == nil && envelope.Error != nil && envelope.Error.Message != "" {
		message = envelope.Error.Message
	}
	if message == "" {
		message = http.StatusText(resp.StatusCode)
	}

	var kind error
	cause := ""
	if resp.StatusCode == http.StatusTooManyRequests {
		kind = llm.ErrRateLimited
	} else if resp.StatusCode != http.StatusOK {
		kind, cause = modelUnavailable(message, resp.StatusCode)
	}
	var code int
	if envelope.Error != nil {
		code = numericErrorCode(envelope.Error.Code)
	}
	return &llm.ProviderError{Provider: c.name, Status: resp.StatusCode, Code: code, Message: message, Kind: kind, Cause: cause}
}

// kindOfMessage classifies an error delivered inside a 200 body, where there is no
// status to go by. OpenRouter puts the upstream status in `code`. The second value is
// ErrModelUnavailable's cause (llm.ModelUnavailableCause*), empty for any other kind.
func kindOfMessage(e *apiError) (error, string) {
	code, numeric := e.Code.(float64)
	if numeric && int(code) == http.StatusTooManyRequests {
		return llm.ErrRateLimited, ""
	}
	if kind, cause := modelUnavailable(e.Message, http.StatusOK); kind != nil {
		return kind, cause
	}
	if numeric && int(code) == http.StatusNotFound {
		return llm.ErrModelUnavailable, llm.ModelUnavailableCauseGone
	}
	if strings.Contains(strings.ToLower(e.Message), "rate limit") {
		return llm.ErrRateLimited, ""
	}
	return nil, ""
}
