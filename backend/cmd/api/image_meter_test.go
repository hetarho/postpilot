package main

import (
	"context"
	"testing"

	"github.com/postpilot/backend/internal/llm"
)

type imageMeterEditor struct {
	calls int
	reply llm.ImageResponse
	err   error
}

func (e *imageMeterEditor) EditImage(context.Context, llm.ImageEditRequest) (llm.ImageResponse, error) {
	e.calls++
	return e.reply, e.err
}

type imageMeterRecorder struct {
	events []llm.Usage
	stages []string
	errs   []error
}

func (r *imageMeterRecorder) RecordCall(_ context.Context, _ llm.ModelRef, stage string, u llm.Usage, callErr error) error {
	r.events = append(r.events, u)
	r.stages = append(r.stages, stage)
	r.errs = append(r.errs, callErr)
	return nil
}

// One image call is one usage event under the call's stage, a failed call with reported
// usage included: the bill for an image that never arrived is still recorded.
func TestImageEditMetersOneUsageEventPerCall(t *testing.T) {
	req := llm.ImageEditRequest{Ref: llm.ModelRef{ProviderID: "p", ModelID: "editor"}, Stage: "thumbnail"}
	for name, editor := range map[string]*imageMeterEditor{
		"image":    {reply: llm.ImageResponse{Image: llm.EncodedImage{Bytes: []byte("png")}, Usage: llm.Usage{PromptTokens: 10, CompletionTokens: 1290}}},
		"no image": {reply: llm.ImageResponse{Usage: llm.Usage{PromptTokens: 10, CompletionTokens: 3, CostReported: true}}, err: llm.ErrNoImage},
	} {
		recorder := &imageMeterRecorder{}
		_, err := meterImageEdit(context.Background(), editor, recorder, req)
		if err != editor.err {
			t.Fatalf("%s: err = %v", name, err)
		}
		if editor.calls != 1 || len(recorder.events) != 1 || recorder.stages[0] != "thumbnail" || recorder.events[0] != editor.reply.Usage || recorder.errs[0] != editor.err {
			t.Fatalf("%s: calls=%d events=%+v stages=%v", name, editor.calls, recorder.events, recorder.stages)
		}
	}
}
