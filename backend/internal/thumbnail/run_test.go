package thumbnail_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"strings"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/thumbnail"
)

type runModels struct {
	usable bool
	calls  []llm.ImageEditRequest
	answer llm.ImageResponse
	err    error
}

func (m *runModels) ThumbnailModel(context.Context, string) (llm.ModelInfo, bool, error) {
	if !m.usable {
		return llm.ModelInfo{}, false, nil
	}
	return llm.ModelInfo{Ref: llm.ModelRef{ProviderID: "openrouter", ModelID: "img/edit"}, Levels: map[string]string{llm.StageNameThumbnail: "value"}}, true, nil
}

func (m *runModels) EditImage(_ context.Context, req llm.ImageEditRequest) (llm.ImageResponse, error) {
	m.calls = append(m.calls, req)
	return m.answer, m.err
}

type runEstimator struct{}

func (runEstimator) MaxCredits(context.Context, llm.ModelInfo) (int, bool) {
	return 60, true
}

type runPosts struct{ photo []byte }

func (p runPosts) PostPhoto(_ context.Context, userID, slug, imageID string) (thumbnail.PostPhoto, error) {
	if userID != "alice" || slug != "post-1" || imageID != "img-1" {
		return thumbnail.PostPhoto{}, thumbnail.ErrNotFound
	}
	return thumbnail.PostPhoto{Bytes: p.photo}, nil
}

func (p runPosts) PostBrief(_ context.Context, userID, slug string) (thumbnail.PostBrief, error) {
	if userID != "alice" || slug != "post-1" {
		return thumbnail.PostBrief{}, thumbnail.ErrNotFound
	}
	return thumbnail.PostBrief{Title: "성수 파스타 맛집", Conditions: "필수 키워드: 성수"}, nil
}

type runSamples struct{ photo []byte }

func (s runSamples) PhotoBytes(_ context.Context, userID, id string) ([]byte, error) {
	if userID != "alice" || id != "photo-1" {
		return nil, thumbnail.ErrPhotoNotFound
	}
	return s.photo, nil
}

type runListings struct{}

func (runListings) ListingRun(_ context.Context, viewerID, id string) (thumbnail.RunDesign, error) {
	if viewerID != "alice" || id != "listing-1" {
		return thumbnail.RunDesign{}, thumbnail.ErrNotFound
	}
	return thumbnail.RunDesign{FrameKey: "market/listing-1/kept/after.png", Request: "분홍 네온 글씨", Words: thumbnail.WordsCustom, CustomWords: "오늘의 한 끼"}, nil
}

type runJobs struct {
	receipt  *thumbnail.RunSettlement
	enqueued []thumbnail.RunJob
	refuse   error
	results  map[string][]byte
}

func (j *runJobs) EnqueueRun(_ context.Context, job thumbnail.RunJob) (string, error) {
	if j.refuse != nil {
		return "", j.refuse
	}
	j.enqueued = append(j.enqueued, job)
	return "job-1", nil
}

func (j *runJobs) ReadSettlement(_ context.Context, owner, id string) (*thumbnail.RunSettlement, bool, error) {
	if owner != "alice" || id != "job-1" {
		return nil, false, thumbnail.ErrNotFound
	}
	return j.receipt, j.receipt == nil, nil
}

func (j *runJobs) SaveRunResult(_ context.Context, id string, payload []byte) error {
	j.results[id] = payload
	return nil
}

func (j *runJobs) RunResultPayload(_ context.Context, userID, id string) ([]byte, error) {
	payload, ok := j.results[id]
	if !ok || userID != "alice" {
		return nil, thumbnail.ErrNotFound
	}
	return payload, nil
}

func (j *runJobs) CancelRun(context.Context, string, string) error { return nil }

type runObjects struct{ stored map[string][]byte }

func (o *runObjects) Put(_ context.Context, key string, data []byte, _ string) error {
	if _, taken := o.stored[key]; taken {
		return errors.New("key exists")
	}
	o.stored[key] = data
	return nil
}

func (o *runObjects) Read(_ context.Context, key string) ([]byte, error) { return o.stored[key], nil }

func (o *runObjects) PresignGet(_ context.Context, key string, _ time.Duration) (string, error) {
	return "https://view.test/" + key, nil
}

func encoded(t *testing.T, w, h int, asPNG bool) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for x := 0; x < w; x++ {
		img.Set(x, 0, color.RGBA{R: 200, A: 255})
	}
	var out bytes.Buffer
	var err error
	if asPNG {
		err = png.Encode(&out, img)
	} else {
		err = jpeg.Encode(&out, img, nil)
	}
	if err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

type runHarness struct {
	runs      *thumbnail.Runs
	templates *thumbnail.Service
	models    *runModels
	jobs      *runJobs
	objects   *runObjects
}

func newRuns(t *testing.T) runHarness {
	t.Helper()
	templates, _ := newService(t)
	photo := encoded(t, 8, 6, false)
	h := runHarness{templates: templates, models: &runModels{usable: true}, jobs: &runJobs{results: map[string][]byte{}}, objects: &runObjects{stored: map[string][]byte{}}}
	h.runs = thumbnail.NewRuns(templates, h.models, runEstimator{}, runPosts{photo: photo}, runSamples{photo: photo}, runListings{}, h.jobs, h.objects)
	return h
}

func (h runHarness) input(t *testing.T) thumbnail.RunJobInput {
	t.Helper()
	if len(h.jobs.enqueued) != 1 {
		t.Fatalf("enqueued %d runs, want 1", len(h.jobs.enqueued))
	}
	return thumbnail.RunJobInput{ID: "job-1", UserID: "alice", Model: h.jobs.enqueued[0].Model, Payload: h.jobs.enqueued[0].Payload}
}

func instruction(t *testing.T, job thumbnail.RunJob) string {
	t.Helper()
	var in struct{ Instruction string }
	if err := json.Unmarshal(job.Payload, &in); err != nil {
		t.Fatal(err)
	}
	return in.Instruction
}

func TestRunStartRefusesBeforeAnyProviderWork(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	cases := map[string]struct {
		user  string
		start thumbnail.RunStart
		want  error
	}{
		"foreign sample photo": {"bob", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsNone}, thumbnail.ErrNotFound},
		"unknown sample photo": {"alice", thumbnail.RunStart{PhotoID: "nope", Request: "네온", Words: thumbnail.WordsNone}, thumbnail.ErrNotFound},
		"foreign post photo":   {"bob", thumbnail.RunStart{PostSlug: "post-1", PostImageID: "img-1", Request: "네온", Words: thumbnail.WordsNone}, thumbnail.ErrNotFound},
		"post without a photo": {"alice", thumbnail.RunStart{PostSlug: "post-1", Request: "네온", Words: thumbnail.WordsNone}, thumbnail.ErrRunInvalid},
		"foreign template":     {"alice", thumbnail.RunStart{PhotoID: "photo-1", TemplateID: "missing", Words: thumbnail.WordsNone}, thumbnail.ErrNotFound},
		"custom without words": {"alice", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsCustom}, thumbnail.ErrRunInvalid},
	}
	for name, c := range cases {
		if _, err := h.runs.Start(ctx, c.user, c.start); !errors.Is(err, c.want) {
			t.Errorf("%s: err = %v, want %v", name, err, c.want)
		}
	}
	h.models.usable = false
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsNone}); !errors.Is(err, thumbnail.ErrRunModelUnavailable) {
		t.Errorf("unusable stage: err = %v", err)
	}
	h.models.usable = true
	short := &plan.InsufficientCreditsError{Required: 60, Balance: 10}
	h.jobs.refuse = short
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsNone}); !errors.As(err, &short) {
		t.Errorf("short balance: err = %v", err)
	}
	if len(h.models.calls) != 0 || len(h.jobs.enqueued) != 0 {
		t.Fatalf("a refused start reached the provider (%d) or the queue (%d)", len(h.models.calls), len(h.jobs.enqueued))
	}
}

func TestRunWithoutAPhotoDrawsTheFrameOnABlankCanvas(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{Request: "테두리만", Words: thumbnail.WordsNone}); err != nil {
		t.Fatal(err)
	}
	if got := instruction(t, h.jobs.enqueued[0]); !strings.Contains(got, thumbnail.BlankCanvasNote) {
		t.Fatalf("instruction does not say the canvas is blank:\n%s", got)
	}
	h.models.answer = llm.ImageResponse{Image: llm.EncodedImage{Bytes: encoded(t, 40, 40, true), MIME: "image/png"}}
	if err := h.runs.Run(ctx, h.input(t), nil); err != nil {
		t.Fatal(err)
	}
	blank, err := thumbnail.BlankCanvas()
	if err != nil {
		t.Fatal(err)
	}
	if len(h.models.calls) != 1 || !bytes.Equal(h.models.calls[0].Photo.Image, blank) {
		t.Fatalf("the model was not given the blank canvas")
	}
}

func TestRevisionSendsTheEarlierResultWithTheChange(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsCustom, CustomWords: "오늘의 한 끼"}); err != nil {
		t.Fatal(err)
	}
	h.models.answer = llm.ImageResponse{Image: llm.EncodedImage{Bytes: encoded(t, 40, 40, true), MIME: "image/png"}}
	if err := h.runs.Run(ctx, h.input(t), nil); err != nil {
		t.Fatal(err)
	}
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{ReviseRunID: "job-1", Revision: "  "}); !errors.Is(err, thumbnail.ErrRequestRequired) {
		t.Fatalf("blank revision: err = %v", err)
	}
	if _, err := h.runs.Start(ctx, "bob", thumbnail.RunStart{ReviseRunID: "job-1", Revision: "글씨 크게"}); err == nil {
		t.Fatal("another account revised alice's result")
	}
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{ReviseRunID: "job-1", Revision: "글씨 크게"}); err != nil {
		t.Fatal(err)
	}
	if len(h.jobs.enqueued) != 2 {
		t.Fatalf("enqueued %d runs, want 2", len(h.jobs.enqueued))
	}
	got := instruction(t, h.jobs.enqueued[1])
	for _, want := range []string{"글씨 크게", "Make only the change", "오늘의 한 끼", "Never add a person"} {
		if !strings.Contains(got, want) {
			t.Errorf("revision instruction lacks %q:\n%s", want, got)
		}
	}
	if err := h.runs.Run(ctx, thumbnail.RunJobInput{ID: "job-2", UserID: "alice", Model: h.jobs.enqueued[1].Model, Payload: h.jobs.enqueued[1].Payload}, nil); err != nil {
		t.Fatal(err)
	}
	earlier := h.objects.stored[thumbnail.RunResultKey("alice", "job-1")]
	if len(h.models.calls) != 2 || !bytes.Equal(h.models.calls[1].Photo.Image, earlier) {
		t.Fatal("the revision did not send the earlier result")
	}
}

func TestRunInstructionCarriesTheRulesTheRequestTheWordsAndTheConditions(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	tmpl, err := h.templates.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "분홍 네온 글씨", Words: thumbnail.WordsTitle})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PostSlug: "post-1", PostImageID: "img-1", TemplateID: tmpl.ID, Words: thumbnail.WordsTitle}); err != nil {
		t.Fatal(err)
	}
	got := instruction(t, h.jobs.enqueued[0])
	for _, want := range []string{"Keep the photo itself unchanged", "centred square", "분홍 네온 글씨", "exactly as written", "성수 파스타 맛집", "필수 키워드: 성수"} {
		if !strings.Contains(got, want) {
			t.Errorf("instruction lacks %q:\n%s", want, got)
		}
	}
	if job := h.jobs.enqueued[0]; job.CompletionTokens != thumbnail.RunCompletionTokens || job.InputImages != thumbnail.RunInputImages || job.Model != "openrouter/img/edit" {
		t.Errorf("planned call = %+v", job)
	}
	none := thumbnail.Instruction("분홍 네온", "", "")
	if !strings.Contains(none, "Draw no words") || !strings.Contains(none, "Still apply the requested visual treatment") || strings.Contains(none, "advertiser") {
		t.Errorf("글자 없음 without a post:\n%s", none)
	}
}

func TestRunUsesTheSavedFrameOnTheNewPhoto(t *testing.T) {
	const style = "팝아트 스타일로 멋지게"
	for _, source := range []string{"new design", "saved template", "market listing"} {
		t.Run(source, func(t *testing.T) {
			ctx := context.Background()
			h := newRuns(t)
			start := thumbnail.RunStart{PostSlug: "post-1", PostImageID: "img-1", Words: thumbnail.WordsCustom, CustomWords: style}
			var frameKey string
			switch source {
			case "new design":
				start.Request = style
			case "saved template":
				tmpl, err := h.templates.Create(ctx, "alice", thumbnail.Draft{Name: "팝아트", Request: style, Words: thumbnail.WordsNone})
				if err != nil {
					t.Fatal(err)
				}
				start.TemplateID = tmpl.ID
				addExample(t, h.templates, "alice", tmpl.ID, "old")
				frameKey = addExample(t, h.templates, "alice", tmpl.ID, "approved").AfterKey
			case "market listing":
				start.ListingID = "listing-1"
				frameKey = "market/listing-1/kept/after.png"
			}
			frame := encoded(t, 4, 4, true)
			if frameKey != "" {
				h.objects.stored[frameKey] = frame
			}
			if _, err := h.runs.Start(ctx, "alice", start); err != nil {
				t.Fatal(err)
			}
			if got := h.jobs.enqueued[0].InputImages; got != thumbnail.RunInputImages {
				t.Fatalf("queued input images = %d, want the run maximum %d", got, thumbnail.RunInputImages)
			}
			h.models.answer = llm.ImageResponse{Image: llm.EncodedImage{Bytes: frame}}
			if err := h.runs.Run(ctx, h.input(t), nil); err != nil {
				t.Fatal(err)
			}
			if len(h.models.calls) != 1 {
				t.Fatalf("model calls = %d", len(h.models.calls))
			}
			call := h.models.calls[0]
			if !bytes.Equal(call.Photo.Image, encoded(t, 8, 6, false)) {
				t.Fatal("the model did not get the selected background photo")
			}
			if source != "market listing" && strings.Count(call.Instruction, style) != 2 {
				t.Fatal("the matching style request and caption must both reach the model")
			}
			if frameKey == "" {
				if call.Frame != nil || strings.Contains(call.Instruction, "Image 2") {
					t.Fatal("a new design referenced an absent frame")
				}
			} else if call.Frame == nil || !bytes.Equal(call.Frame.Image, frame) || !strings.Contains(call.Instruction, "Image 2 is the saved template") {
				t.Fatal("the saved foreground design was not supplied as the second image")
			}
		})
	}
}

func TestRunStoresASquareResultReadThroughResult(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsCustom, CustomWords: "  오늘의 한 끼 "}); err != nil {
		t.Fatal(err)
	}
	h.models.answer = llm.ImageResponse{Image: llm.EncodedImage{Bytes: encoded(t, 300, 200, true), MIME: "image/png"}}
	if err := h.runs.Run(ctx, h.input(t), nil); err != nil {
		t.Fatal(err)
	}
	if len(h.models.calls) != 1 || h.models.calls[0].Stage != llm.StageNameThumbnail || !h.models.calls[0].Photo.IsImage() {
		t.Fatalf("calls = %+v", h.models.calls)
	}
	key := thumbnail.RunResultKey("alice", "job-1")
	stored, err := png.Decode(bytes.NewReader(h.objects.stored[key]))
	if err != nil {
		t.Fatal(err)
	}
	if b := stored.Bounds(); b.Dx() != thumbnail.ResultEdgePx || b.Dy() != thumbnail.ResultEdgePx {
		t.Fatalf("result is %v, want a %d square", b, thumbnail.ResultEdgePx)
	}
	result, err := h.runs.Result(ctx, "alice", "job-1")
	if err != nil || result.ResultKey != key || result.Words != "오늘의 한 끼" {
		t.Fatalf("result = %+v, %v", result, err)
	}
	pending, err := h.runs.View(ctx, "alice", "job-1")
	if err != nil || pending.URL == "" || !pending.SettlementPending || pending.Settlement != nil {
		t.Fatalf("pending image receipt: %+v, %v", pending, err)
	}
	h.jobs.receipt = &thumbnail.RunSettlement{MaxCredits: 8, UsedCredits: 3, ReturnedCredits: 5}
	view, err := h.runs.View(ctx, "alice", "job-1")
	if err != nil || view.SettlementPending || view.Settlement == nil || *view.Settlement != *h.jobs.receipt {
		t.Fatalf("settled image receipt: %+v, %v", view, err)
	}
	if _, err := h.runs.View(ctx, "bob", "job-1"); !errors.Is(err, thumbnail.ErrNotFound) {
		t.Fatalf("foreign receipt: %v", err)
	}
	if _, err := h.runs.Result(ctx, "bob", "job-1"); !errors.Is(err, thumbnail.ErrNotFound) {
		t.Fatalf("foreign result: %v", err)
	}
}

func TestRunFailureStoresNothingAndIsNotRetried(t *testing.T) {
	ctx := context.Background()
	for name, models := range map[string]*runModels{
		"provider failure": {usable: true, err: llm.ErrModelUnavailable},
		"empty image":      {usable: true},
		"unreadable image": {usable: true, answer: llm.ImageResponse{Image: llm.EncodedImage{Bytes: []byte("not an image")}}},
	} {
		h := newRuns(t)
		h.models = models
		h.runs = thumbnail.NewRuns(h.templates, models, runEstimator{}, runPosts{}, runSamples{photo: encoded(t, 4, 4, false)}, runListings{}, h.jobs, h.objects)
		if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", Request: "네온", Words: thumbnail.WordsNone}); err != nil {
			t.Fatal(err)
		}
		if err := h.runs.Run(ctx, h.input(t), nil); err == nil {
			t.Errorf("%s: run succeeded", name)
		}
		if len(models.calls) != 1 || len(h.objects.stored) != 0 || len(h.jobs.results) != 0 {
			t.Errorf("%s: calls %d, stored %d, results %d", name, len(models.calls), len(h.objects.stored), len(h.jobs.results))
		}
	}
}

func TestAddExampleStoresTheRunsPhotoAndResult(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	tmpl, err := h.templates.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "분홍 네온", Words: thumbnail.WordsNone})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", TemplateID: tmpl.ID, Words: thumbnail.WordsNone}); err != nil {
		t.Fatal(err)
	}
	h.models.answer = llm.ImageResponse{Image: llm.EncodedImage{Bytes: encoded(t, 64, 64, true)}}
	if err := h.runs.Run(ctx, h.input(t), nil); err != nil {
		t.Fatal(err)
	}
	if _, err := h.runs.AddExample(ctx, "bob", "job-1", tmpl.ID); !errors.Is(err, thumbnail.ErrNotFound) {
		t.Fatalf("foreign add: %v", err)
	}
	got, err := h.runs.AddExample(ctx, "alice", "job-1", tmpl.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Examples) != 1 {
		t.Fatalf("examples = %+v", got.Examples)
	}
	e := got.Examples[0]
	if !strings.HasPrefix(e.BeforeKey, thumbnail.ExamplePrefix("alice", e.ID)) || len(h.objects.stored[e.BeforeKey]) == 0 ||
		!bytes.Equal(h.objects.stored[e.AfterKey], h.objects.stored[thumbnail.RunResultKey("alice", "job-1")]) {
		t.Fatalf("example objects not stored: %+v", e)
	}
}

func TestUprightTurnsAPostPhotoByItsRotation(t *testing.T) {
	turned, err := thumbnail.Upright(encoded(t, 8, 6, false), 90)
	if err != nil {
		t.Fatal(err)
	}
	img, _, err := image.Decode(bytes.NewReader(turned))
	if err != nil || img.Bounds().Dx() != 6 || img.Bounds().Dy() != 8 {
		t.Fatalf("turned = %v, %v", img.Bounds(), err)
	}
}

type runListing struct {
	runs    []thumbnail.StoredRun
	err     error
	deleted []string
}

func (l *runListing) ListRuns(context.Context, string) ([]thumbnail.StoredRun, error) {
	return l.runs, l.err
}

func (l *runListing) Delete(_ context.Context, key string) error {
	l.deleted = append(l.deleted, key)
	return nil
}

func TestRunSweepRemovesOnlyExpiredUnheldResults(t *testing.T) {
	ctx := context.Background()
	templates, _ := newService(t)
	old, fresh := time.Now().Add(-thumbnail.RunTTL-time.Hour), time.Now()
	held := thumbnail.RunResultKey("alice", "held")
	listing := &runListing{runs: []thumbnail.StoredRun{
		{Key: thumbnail.RunResultKey("alice", "old"), LastModified: old},
		{Key: thumbnail.RunResultKey("alice", "fresh"), LastModified: fresh},
		{Key: held, LastModified: old},
		{Key: "posts/elsewhere.jpg", LastModified: old},
	}}
	sweeper := thumbnail.NewRunSweeper(listing, templates.WithReferences(heldKeys{held: true}), thumbnail.RunTTL)
	if removed := sweeper.SweepOnce(ctx); removed != 1 || len(listing.deleted) != 1 || listing.deleted[0] != thumbnail.RunResultKey("alice", "old") {
		t.Fatalf("removed %d: %v", removed, listing.deleted)
	}
	listing.err, listing.deleted = errors.New("listing failed"), nil
	if removed := sweeper.SweepOnce(ctx); removed != 0 || len(listing.deleted) != 0 {
		t.Fatalf("a failed listing deleted %v", listing.deleted)
	}
}

func TestRunFromListingUsesTheSnapshotAndSavesNothing(t *testing.T) {
	ctx := context.Background()
	h := newRuns(t)
	if _, err := h.runs.Start(ctx, "alice", thumbnail.RunStart{PhotoID: "photo-1", ListingID: "listing-1", Words: thumbnail.WordsNone}); err != nil {
		t.Fatal(err)
	}
	got := instruction(t, h.jobs.enqueued[0])
	for _, want := range []string{"분홍 네온 글씨", "오늘의 한 끼"} {
		if !strings.Contains(got, want) {
			t.Errorf("instruction lacks %q:\n%s", want, got)
		}
	}
	if list, _ := h.templates.List(ctx, "alice"); len(list) != 0 {
		t.Errorf("a listing run made %d templates", len(list))
	}
	for name, start := range map[string]thumbnail.RunStart{
		"gone or hidden listing": {PhotoID: "photo-1", ListingID: "nope", Words: thumbnail.WordsNone},
		"listing and request":    {PhotoID: "photo-1", ListingID: "listing-1", Request: "네온", Words: thumbnail.WordsNone},
	} {
		h2 := newRuns(t)
		if _, err := h2.runs.Start(ctx, "alice", start); err == nil || len(h2.jobs.enqueued) != 0 {
			t.Errorf("%s: err=%v enqueued=%d", name, err, len(h2.jobs.enqueued))
		}
	}
}
