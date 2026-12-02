package thumbnail

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/postpilot/backend/internal/llm"
)

// A run (THUMB-8) is one image edit on one of the owner's photos: the photo and the template's
// request go to the 썸네일 stage's model (THUMB-9), which draws the overlay itself (THUMB-2), and
// one square result comes back. It is a durable job the thumbnail context owns, started only by
// an explicit 만들기, 다시 만들기 or 견본 만들기, admitted and settled by the shared queue.

// RunJobKind is the job kind a run is enqueued under.
const RunJobKind = "thumbnail-make"

const (
	// ResultEdgePx is THUMB_RESULT_EDGE_PX: every stored result is this square.
	ResultEdgePx = 1024
	// RunCompletionTokens is the per-image worst case a run holds (QUOTA-14): one image of up to
	// 2048 px is at most four 1290-token tiles, with headroom for the prose beside it.
	RunCompletionTokens = 6_000
	// RunInputImages is the most a run sends — the chosen photo and the template's saved example
	// (llm.ImageEditRequest.Photo and .Frame). A run is quoted and held at this maximum, never at
	// its actual count, because the shown maximum is the reservation (THUMB-8).
	RunInputImages = 2
	// ConditionsMaxChars bounds the 광고주 조건 a run carries, so the instruction stays inside
	// the provider boundary's ceiling whatever the guide holds.
	ConditionsMaxChars = 400
	// RunTTL is THUMB_RUN_TTL: how long a result nothing references is kept.
	RunTTL          = 7 * 24 * time.Hour
	runInputVersion = 1
)

var (
	// ErrRunModelUnavailable is a 썸네일 stage with no usable model; nothing is enqueued.
	ErrRunModelUnavailable = errors.New("thumbnail stage has no usable model")
	// ErrRunInvalid is a start that names no photo, no request or words the choice needs.
	ErrRunInvalid = errors.New("thumbnail run input is invalid")
	// ErrRunNotReady is a result read for a run that has not finished.
	ErrRunNotReady = errors.New("thumbnail run is not done")
	// ErrRunRunning is a start while the account's previous run is still active.
	ErrRunRunning = errors.New("a thumbnail run is already running")
)

// RunStart is what 만들기 sends: one photo (a post photo with its post, or a sample photo), a
// saved template or the owner's own description, and the word choice.
type RunStart struct {
	PostSlug    string
	PostImageID string
	PhotoID     string
	TemplateID  string
	Request     string
	// ListingID tries a market listing on the viewer's own photo (MARKET-8): its snapshot request
	// and word choice run once, and no template or example is made.
	ListingID   string
	Words       Words
	CustomWords string
	// ReviseRunID is 수정하기: a finished run of the caller whose result is changed slightly, as
	// Revision says, rather than drawn again from the photo. Its photo, words and template stand.
	ReviseRunID string
	Revision    string
}

// RunEstimate is the run's maximum credits on the stage's model.
type RunEstimate struct {
	Available bool
	Free      bool
	Credits   int
	Model     string
}

// RunSettlement contains the actual per-job ledger amounts. A pending settlement has no receipt yet.
type RunSettlement struct {
	MaxCredits      int
	UsedCredits     int
	ReturnedCredits int
}

// RunView carries the finished image even while settlement is pending.
type RunView struct {
	URL               string
	Settlement        *RunSettlement
	SettlementPending bool
}

// RunResult is a finished run: where its square result is stored.
type RunResult struct {
	ID        string
	ResultKey string
	Words     string
	// TemplateID is the saved template the run started from; empty for the owner's own words.
	TemplateID string
	photo      runPhoto
}

// PostPhoto is a post photo as the run reads it: the stored JPEG and its clockwise turn.
type PostPhoto struct {
	Bytes    []byte
	Rotation int
}

// PostBrief is what a named post adds to the request: its current title (the 제목 words) and
// its 광고주 조건, empty unless the post is a 체험단 글 (POST-117).
type PostBrief struct {
	Title      string
	Conditions string
}

// RunModels is the 썸네일 stage as a run needs it.
type RunModels interface {
	// ThumbnailModel is the account's 썸네일 choice when it can serve: registered, enabled and
	// serving the stage. ok is false otherwise.
	ThumbnailModel(ctx context.Context, userID string) (info llm.ModelInfo, ok bool, err error)
	EditImage(ctx context.Context, req llm.ImageEditRequest) (llm.ImageResponse, error)
}

// RunEstimator quotes the reservation for the same image call Start enqueues.
type RunEstimator interface {
	MaxCredits(ctx context.Context, model llm.ModelInfo) (int, bool)
}

// PostSource reads a post the account owns. Another account's post or photo is ErrNotFound.
type PostSource interface {
	PostPhoto(ctx context.Context, userID, slug, imageID string) (PostPhoto, error)
	PostBrief(ctx context.Context, userID, slug string) (PostBrief, error)
}

// RunDesign is the resolved overlay description, caption choice and optional saved frame.
type RunDesign struct {
	FrameKey    string
	Request     string
	Words       Words
	CustomWords string
}

// RunListings reads a market listing as the viewer may see it; a listing that is gone, hidden or
// not a thumbnail template is ErrNotFound.
type RunListings interface {
	ListingRun(ctx context.Context, viewerID, listingID string) (RunDesign, error)
}

// SamplePhotos reads the owner's own sample photos (THUMB-5); Photos implements it.
type SamplePhotos interface {
	PhotoBytes(ctx context.Context, userID, id string) ([]byte, error)
}

// RunJob is one run handed to the queue with its planned call.
type RunJob struct {
	UserID, Model    string
	Payload          []byte
	CompletionTokens int
	InputImages      int
}

// RunJobs is the queue as a run needs it.
type RunJobs interface {
	// EnqueueRun admits and reserves the planned call; an active run of the account is ErrRunRunning.
	EnqueueRun(ctx context.Context, job RunJob) (string, error)
	SaveRunResult(ctx context.Context, jobID string, payload []byte) error
	// RunResultPayload is ErrNotFound for an unknown or foreign run and ErrRunNotReady before done.
	RunResultPayload(ctx context.Context, userID, jobID string) ([]byte, error)
	// The bool is true only while an existing admission awaits settlement.
	ReadSettlement(ctx context.Context, userID, jobID string) (*RunSettlement, bool, error)
	CancelRun(ctx context.Context, userID, jobID string) error
}

// RunObjects is the private bucket as a run writes and reads its images.
type RunObjects interface {
	// Put writes a key once; a key already there is an error, never an overwrite.
	Put(ctx context.Context, key string, data []byte, contentType string) error
	Read(ctx context.Context, key string) ([]byte, error)
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
}

// Runs starts, executes and reads thumbnail runs.
type Runs struct {
	templates *Service
	models    RunModels
	estimator RunEstimator
	posts     PostSource
	samples   SamplePhotos
	listings  RunListings
	jobs      RunJobs
	objects   RunObjects
	limits    Limits
	newID     func() string
}

func NewRuns(templates *Service, models RunModels, estimator RunEstimator, posts PostSource, samples SamplePhotos, listings RunListings, jobs RunJobs, objects RunObjects) *Runs {
	if templates == nil || models == nil || estimator == nil || posts == nil || samples == nil || listings == nil || jobs == nil || objects == nil {
		panic("thumbnail: runs need templates, models, estimator, posts, samples, listings, jobs and objects")
	}
	return &Runs{templates: templates, models: models, estimator: estimator, posts: posts, samples: samples, listings: listings, jobs: jobs, objects: objects, limits: templates.limits, newID: newID}
}

type runPhoto struct {
	PostSlug    string `json:"post_slug,omitempty"`
	PostImageID string `json:"post_image_id,omitempty"`
	PhotoID     string `json:"photo_id,omitempty"`
	// Blank is a template sample made with no photo: a plain canvas stands in for the photos the
	// template will later be used on, and only the frame is drawn.
	Blank bool `json:"blank,omitempty"`
}

type runInput struct {
	Version  int      `json:"version"`
	Photo    runPhoto `json:"photo"`
	FrameKey string   `json:"frame_key,omitempty"`
	// EditKey is the earlier result a 수정하기 changes: the image sent in the photo's place,
	// while Photo still names the photo the thumbnail was made from.
	EditKey     string `json:"edit_key,omitempty"`
	Instruction string `json:"instruction"`
	Words       string `json:"words"`
	TemplateID  string `json:"template_id,omitempty"`
}

type runOutput struct {
	ResultKey  string   `json:"result_key"`
	Words      string   `json:"words"`
	Photo      runPhoto `json:"photo"`
	TemplateID string   `json:"template_id,omitempty"`
}

// RunResultKey is `thumbnails/runs/<user>/<job>.png`, written once.
func RunResultKey(userID, jobID string) string {
	return "thumbnails/runs/" + userID + "/" + jobID + ".png"
}

// Estimate is the run's maximum on the account's 썸네일 model; an unusable stage is unavailable.
func (r *Runs) Estimate(ctx context.Context, userID string) (RunEstimate, error) {
	info, ok, err := r.models.ThumbnailModel(ctx, userID)
	if err != nil || !ok {
		return RunEstimate{}, err
	}
	if info.Levels[llm.StageNameThumbnail] == "free" {
		return RunEstimate{Available: true, Free: true, Model: info.Ref.String()}, nil
	}
	credits, available := r.estimator.MaxCredits(ctx, info)
	return RunEstimate{Available: available, Credits: credits, Model: info.Ref.String()}, nil
}

// Start checks the photo and the template belong to the caller and the stage can serve, freezes
// the instruction and enqueues one admitted run. Every refusal happens before any provider work.
func (r *Runs) Start(ctx context.Context, userID string, start RunStart) (string, error) {
	if start.ReviseRunID != "" {
		return r.startRevision(ctx, userID, start)
	}
	photo, err := r.photoRef(start)
	if err != nil {
		return "", err
	}
	if _, err := r.readPhoto(ctx, userID, photo); err != nil {
		return "", err
	}
	design, err := r.design(ctx, userID, start)
	if err != nil {
		return "", err
	}
	var brief PostBrief
	if start.PostSlug != "" {
		if brief, err = r.posts.PostBrief(ctx, userID, start.PostSlug); err != nil {
			return "", err
		}
	}
	words, err := r.words(design.Words, design.CustomWords, brief)
	if err != nil {
		return "", err
	}
	instruction := Instruction(design.Request, words, brief.Conditions)
	if photo.Blank {
		instruction += BlankCanvasNote
	}
	if design.FrameKey != "" {
		instruction += "Image 1 is the new background photo. Image 2 is the saved template. Keep its foreground border, stickers, palette, sizes, positions and typography fixed. Replace the entire example photograph with image 1 and use only the current caption. Omit the example lettering even when the current caption is empty.\n"
	}
	if len(instruction) > llm.ImageMaxInstruction {
		return "", ErrRunInvalid
	}
	info, ok, err := r.models.ThumbnailModel(ctx, userID)
	if err != nil {
		return "", err
	}
	if !ok {
		return "", ErrRunModelUnavailable
	}
	payload, err := json.Marshal(runInput{Version: runInputVersion, Photo: photo, FrameKey: design.FrameKey, Instruction: instruction, Words: words, TemplateID: start.TemplateID})
	if err != nil {
		return "", err
	}
	return r.jobs.EnqueueRun(ctx, RunJob{UserID: userID, Model: info.Ref.String(), Payload: payload, CompletionTokens: RunCompletionTokens, InputImages: RunInputImages})
}

// startRevision is 수정하기: the caller's finished result goes back to the image model with the
// owner's change, and the new square keeps the earlier one's photo, words and template, so it is
// shown and kept exactly as a fresh run would be.
func (r *Runs) startRevision(ctx context.Context, userID string, start RunStart) (string, error) {
	revision, err := r.templates.validRequest(start.Revision)
	if err != nil {
		return "", err
	}
	base, err := r.Result(ctx, userID, start.ReviseRunID)
	if err != nil {
		return "", err
	}
	instruction := RevisionInstruction(revision, base.Words)
	if len(instruction) > llm.ImageMaxInstruction {
		return "", ErrRunInvalid
	}
	info, ok, err := r.models.ThumbnailModel(ctx, userID)
	if err != nil {
		return "", err
	}
	if !ok {
		return "", ErrRunModelUnavailable
	}
	payload, err := json.Marshal(runInput{Version: runInputVersion, Photo: base.photo, EditKey: base.ResultKey, Instruction: instruction, Words: base.Words, TemplateID: base.TemplateID})
	if err != nil {
		return "", err
	}
	return r.jobs.EnqueueRun(ctx, RunJob{UserID: userID, Model: info.Ref.String(), Payload: payload, CompletionTokens: RunCompletionTokens, InputImages: RunInputImages})
}

// BlankCanvasNote follows the instruction of a sample made with no photo: image 1 is a plain
// canvas, not a scene, and the window it shows stays plain for the photos to come.
const BlankCanvasNote = "There is no photo yet: the image is a plain blank canvas standing in for the photos this template will be used on. Keep the open window in the middle plain and empty, showing only that canvas, and draw the frame, stickers, shapes and lettering around it.\n"

// RevisionInstruction is the code-owned request a 수정하기 sends: the thumbnail as it stands, the
// owner's one change, and everything else — the photo above all — left as it is.
func RevisionInstruction(revision, words string) string {
	var b strings.Builder
	b.WriteString("This is a square blog thumbnail template: the owner's own photo with a graphic overlay (frame, stickers, shapes, lettering) drawn on top.\n")
	b.WriteString("Make only the change below, in the owner's own words, and keep everything else exactly as it is: the layout, frame, stickers, colours, lettering and the photo inside the frame.\n")
	b.WriteString("Change:\n\"\"\"\n" + strings.TrimSpace(revision) + "\n\"\"\"\n")
	b.WriteString("The change is about the overlay. Never add a person, face, character, animal or object to the photo that is not already there, and never alter what the photo shows.\n")
	if words == "" {
		b.WriteString("Draw no words, letters or numbers on the image.\n")
	} else {
		b.WriteString("Keep these words exactly as written, every character verbatim, with no other text:\n\"\"\"\n" + words + "\n\"\"\"\n")
	}
	b.WriteString("Keep the image square.\n")
	return b.String()
}

func (r *Runs) photoRef(start RunStart) (runPhoto, error) {
	switch {
	case start.PostImageID != "" && start.PhotoID == "" && start.PostSlug != "":
		return runPhoto{PostSlug: start.PostSlug, PostImageID: start.PostImageID}, nil
	case start.PhotoID != "" && start.PostImageID == "":
		return runPhoto{PhotoID: start.PhotoID}, nil
	case start.PhotoID == "" && start.PostImageID == "" && start.PostSlug == "":
		// A template sample may be made before any photo: the frame alone, on a plain canvas.
		return runPhoto{Blank: true}, nil
	}
	return runPhoto{}, ErrRunInvalid
}

// readPhoto reads the photo the run sends, upright: a post photo carries its stored turn (POST-107).
func (r *Runs) readPhoto(ctx context.Context, userID string, photo runPhoto) ([]byte, error) {
	if photo.Blank {
		return BlankCanvas()
	}
	if photo.PhotoID != "" {
		data, err := r.samples.PhotoBytes(ctx, userID, photo.PhotoID)
		if errors.Is(err, ErrPhotoNotFound) {
			return nil, ErrNotFound
		}
		return data, err
	}
	found, err := r.posts.PostPhoto(ctx, userID, photo.PostSlug, photo.PostImageID)
	if err != nil {
		return nil, err
	}
	return Upright(found.Bytes, found.Rotation)
}

// design resolves the source before admission. Frame keys only come from a template the
// caller owns or an example its sharer kept in a listing visible to this caller.
func (r *Runs) design(ctx context.Context, userID string, start RunStart) (RunDesign, error) {
	d := RunDesign{Words: start.Words, CustomWords: start.CustomWords}
	switch {
	case start.ListingID != "":
		if start.TemplateID != "" || strings.TrimSpace(start.Request) != "" {
			return RunDesign{}, ErrRunInvalid
		}
		l, err := r.listings.ListingRun(ctx, userID, start.ListingID)
		if err != nil {
			return RunDesign{}, err
		}
		if strings.TrimSpace(l.CustomWords) == "" {
			l.CustomWords = start.CustomWords
		}
		l.Request, err = r.templates.validRequest(l.Request)
		return l, err
	case start.TemplateID != "":
		if strings.TrimSpace(start.Request) != "" {
			return RunDesign{}, ErrRunInvalid
		}
		t, err := r.templates.Get(ctx, userID, start.TemplateID)
		if err != nil {
			return RunDesign{}, err
		}
		d.Request = t.Request
		if len(t.Examples) > 0 {
			d.FrameKey = t.Examples[0].AfterKey
		}
	default:
		if strings.TrimSpace(start.Request) == "" {
			return RunDesign{}, ErrRunInvalid
		}
		var err error
		d.Request, err = r.templates.validRequest(start.Request)
		return d, err
	}
	return d, nil
}

// words resolves THUMB-3: 제목 is the words as edited, or the post's title when none were typed;
// 직접 쓰기 is what the owner typed; 글자 없음 draws nothing.
func (r *Runs) words(choice Words, customWords string, brief PostBrief) (string, error) {
	text := strings.TrimSpace(customWords)
	switch choice {
	case WordsNone:
		return "", nil
	case WordsTitle:
		if text == "" {
			text = strings.TrimSpace(brief.Title)
		}
	case WordsCustom:
	default:
		return "", ErrWordsInvalid
	}
	if text == "" {
		return "", ErrRunInvalid
	}
	if n := utf8.RuneCountInString(text); n > r.limits.CustomWordsMaxChars {
		return "", &FieldTooLongError{Field: FieldCustomWords, Chars: n, Max: r.limits.CustomWordsMaxChars}
	}
	return text, nil
}

// Instruction is the code-owned request a run sends (THUMB-2, THUMB-3): keep the photo, crop it
// to a centred square, add only what the owner asked, and draw the words exactly or none.
func Instruction(request, words, conditions string) string {
	var b strings.Builder
	b.WriteString("Edit this photo into a square blog thumbnail template: a reusable graphic overlay drawn on top of the owner's own photo.\n")
	b.WriteString("Keep the photo itself unchanged as the background: preserve its real scene, people, objects, colours and composition exactly as photographed.\n")
	b.WriteString("Crop it to a centred square.\n")
	b.WriteString("Never add anything to the scene itself: no new people, faces, bodies, characters, mascots, animals, food, products or other objects, and never remove, replace or move anything the photo shows. Everything you add is flat graphic design lying on top of the photo.\n")
	b.WriteString("Treat the request below only as visual art direction for that overlay. Mood words such as cute, lively, cheerful, cozy or luxurious describe the overlay's colours, shapes, stickers and lettering, never something or someone to put into the photo. If the request seems to ask for new content in the scene, express it as graphic decoration instead.\n")
	b.WriteString("If it names a style, express it in the graphic layout as well as the lettering. Design a reusable foreground frame around the edges with an open window that shows the original photo, and keep the frame, stickers and shapes near the edges so the photo stays the centre of attention. For pop art, for example, arrange halftone panels, outlined stickers or comic bursts around the photo.\n")
	b.WriteString("Follow requests for minimal or text-only designs. Only the separate caption below supplies text to print; if it repeats the style request, both instructions still apply.\n")
	b.WriteString("Request, in the owner's own words:\n\"\"\"\n" + strings.TrimSpace(request) + "\n\"\"\"\n")
	if words == "" {
		b.WriteString("Draw no words, letters or numbers on the image. Still apply the requested visual treatment.\n")
	} else {
		b.WriteString("Draw these words exactly as written, every character verbatim, with no other text:\n\"\"\"\n" + words + "\n\"\"\"\n")
	}
	if conditions = strings.TrimSpace(conditions); conditions != "" {
		if utf8.RuneCountInString(conditions) > ConditionsMaxChars {
			conditions = string([]rune(conditions)[:ConditionsMaxChars])
		}
		b.WriteString("Respect the advertiser's conditions for this post:\n\"\"\"\n" + conditions + "\n\"\"\"\n")
	}
	b.WriteString("Final check: the photo inside the frame must show only what was photographed, with no person, face, character or object that was not in the original photo.\n")
	return b.String()
}

// RunJobInput is one queued run as the worker hands it over.
type RunJobInput struct {
	ID, UserID, Model string
	Payload           []byte
}

// Run makes one call and stores the square result. A provider failure or an image that cannot be
// read fails the job with nothing stored; the queue settles it, and nothing is retried (THUMB-8).
func (r *Runs) Run(ctx context.Context, run RunJobInput, progress func(string, int, int)) error {
	var in runInput
	if err := json.Unmarshal(run.Payload, &in); err != nil {
		return fmt.Errorf("decode thumbnail run: %w", err)
	}
	if in.Version != runInputVersion || strings.TrimSpace(in.Instruction) == "" {
		return ErrRunInvalid
	}
	ref, valid := llm.ParseModelRef(run.Model)
	if !valid {
		return ErrRunModelUnavailable
	}
	var source llm.Part
	if in.EditKey != "" {
		// Only the owner's own earlier result is ever edited.
		if !strings.HasPrefix(in.EditKey, "thumbnails/runs/"+run.UserID+"/") {
			return ErrRunInvalid
		}
		earlier, err := r.objects.Read(ctx, in.EditKey)
		if err != nil {
			return fmt.Errorf("read thumbnail to revise: %w", err)
		}
		source = llm.ImagePart(earlier, "image/png")
	} else {
		photo, err := r.readPhoto(ctx, run.UserID, in.Photo)
		if err != nil {
			return err
		}
		source = llm.ImagePart(photo, "image/jpeg")
	}
	if progress != nil {
		progress(llm.StageNameThumbnail, 0, 1)
	}
	req := llm.ImageEditRequest{Ref: ref, Stage: llm.StageNameThumbnail, Instruction: in.Instruction, Photo: source}
	if in.FrameKey != "" {
		frame, err := r.objects.Read(ctx, in.FrameKey)
		if err != nil {
			return fmt.Errorf("read saved thumbnail frame: %w", err)
		}
		part := llm.ImagePart(frame, "image/png")
		req.Frame = &part
	}
	response, err := r.models.EditImage(ctx, req)
	if err != nil {
		return err
	}
	if len(response.Image.Bytes) == 0 {
		return llm.ErrNoImage
	}
	if len(response.Image.Bytes) > llm.ImageMaxResultBytes {
		return fmt.Errorf("%w: the image exceeds %d bytes", llm.ErrBadOutput, llm.ImageMaxResultBytes)
	}
	square, err := SquarePNG(response.Image.Bytes, ResultEdgePx)
	if err != nil {
		return err
	}
	key := RunResultKey(run.UserID, run.ID)
	if err := r.objects.Put(ctx, key, square, "image/png"); err != nil {
		return fmt.Errorf("store thumbnail result: %w", err)
	}
	payload, err := json.Marshal(runOutput{ResultKey: key, Words: in.Words, Photo: in.Photo, TemplateID: in.TemplateID})
	if err != nil {
		return err
	}
	if err := r.jobs.SaveRunResult(ctx, run.ID, payload); err != nil {
		return fmt.Errorf("save thumbnail result: %w", err)
	}
	if progress != nil {
		progress(llm.StageNameThumbnail, 1, 1)
	}
	return nil
}

// Result reads a finished run of the caller.
func (r *Runs) Result(ctx context.Context, userID, runID string) (RunResult, error) {
	payload, err := r.jobs.RunResultPayload(ctx, userID, runID)
	if err != nil {
		return RunResult{}, err
	}
	var out runOutput
	if err := json.Unmarshal(payload, &out); err != nil || out.ResultKey != RunResultKey(userID, runID) {
		return RunResult{}, ErrRunNotReady
	}
	return RunResult{ID: runID, ResultKey: out.ResultKey, Words: out.Words, TemplateID: out.TemplateID, photo: out.Photo}, nil
}

// View returns a short-lived URL and the credits recorded for the same owner and job.
func (r *Runs) View(ctx context.Context, userID, runID string) (RunView, error) {
	result, err := r.Result(ctx, userID, runID)
	if err != nil {
		return RunView{}, err
	}
	url, err := r.objects.PresignGet(ctx, result.ResultKey, ViewURLTTL)
	if err != nil {
		return RunView{}, err
	}
	settlement, pending, err := r.jobs.ReadSettlement(ctx, userID, runID)
	if err != nil {
		return RunView{}, err
	}
	return RunView{URL: url, Settlement: settlement, SettlementPending: pending}, nil
}

// Cancel stops the caller's run under the existing job rules.
func (r *Runs) Cancel(ctx context.Context, userID, runID string) error {
	return r.jobs.CancelRun(ctx, userID, runID)
}

// AddExample stores a finished run's photo and result as one of the template's examples
// (THUMB-5): both are copied under the example's own prefix, so the run's sweep never reaches them.
func (r *Runs) AddExample(ctx context.Context, userID, runID, templateID string) (Template, error) {
	if _, err := r.templates.Get(ctx, userID, templateID); err != nil {
		return Template{}, err
	}
	result, err := r.Result(ctx, userID, runID)
	if err != nil {
		return Template{}, err
	}
	photo, err := r.readPhoto(ctx, userID, result.photo)
	if err != nil {
		return Template{}, err
	}
	after, err := r.objects.Read(ctx, result.ResultKey)
	if err != nil {
		return Template{}, fmt.Errorf("read thumbnail result: %w", err)
	}
	id := r.newID()
	beforeKey, afterKey := ExampleKeys(userID, id, ".jpg")
	if err := r.objects.Put(ctx, beforeKey, photo, PhotoContentType); err != nil {
		return Template{}, fmt.Errorf("store example photo: %w", err)
	}
	if err := r.objects.Put(ctx, afterKey, after, "image/png"); err != nil {
		return Template{}, fmt.Errorf("store example result: %w", err)
	}
	if _, err := r.templates.AddExample(ctx, userID, templateID, Example{ID: id, BeforeKey: beforeKey, AfterKey: afterKey, Words: result.Words}); err != nil {
		r.templates.release(ctx, userID, []string{beforeKey, afterKey})
		return Template{}, err
	}
	return r.templates.Get(ctx, userID, templateID)
}
