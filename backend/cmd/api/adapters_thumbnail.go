package main

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"time"

	"github.com/postpilot/backend/internal/job"
	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/market"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/post"
	"github.com/postpilot/backend/internal/provider"
	"github.com/postpilot/backend/internal/storage"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/usage"
	usagestore "github.com/postpilot/backend/internal/usage/store"
)

// thumbnailRunModels is the account's 썸네일 stage choice (THUMB-9) and the metered image edit.
type thumbnailRunModels struct {
	selections *provider.Service
	registry   meteredRegistry
}

func (a thumbnailRunModels) ThumbnailModel(ctx context.Context, userID string) (llm.ModelInfo, bool, error) {
	selections, err := a.selections.GetSelections(ctx, userID)
	if err != nil {
		return llm.ModelInfo{}, false, err
	}
	for _, s := range selections {
		if s.Stage != provider.StageThumbnail || s.Slot != provider.SlotActive || s.Missing {
			continue
		}
		info, found := a.registry.Lookup(s.Ref)
		if !found || info.Disabled || !info.ServesStage(llm.StageNameThumbnail) {
			return llm.ModelInfo{}, false, nil
		}
		return info, true, nil
	}
	return llm.ModelInfo{}, false, nil
}

func (a thumbnailRunModels) EditImage(ctx context.Context, req llm.ImageEditRequest) (llm.ImageResponse, error) {
	return a.registry.EditImage(ctx, req)
}

// thumbnailRunEstimate uses the same input allowance and charge rounding as the job hold.
type thumbnailRunEstimate struct{ rates estimateRates }

func (a thumbnailRunEstimate) MaxCredits(ctx context.Context, model llm.ModelInfo) (int, bool) {
	cost, ok := usage.ImageCallMicrousd(model, 0, thumbnail.RunCompletionTokens, thumbnail.RunInputImages)
	if !ok || cost == 0 {
		return 0, ok
	}
	rate, err := a.rates.SelectRate(ctx)
	if err != nil {
		return 0, false
	}
	credits, err := plan.ChargeAt(cost, rate)
	return credits, err == nil
}

// thumbnailPosts reads a post the account owns through the post service's ownership check;
// the thumbnail context never learns the post's tables or its errors.
type thumbnailPosts struct {
	posts  *post.Service
	bucket *storage.Bucket
}

func (a thumbnailPosts) owned(ctx context.Context, userID, slug string) (post.Post, error) {
	found, err := a.posts.AttachedImages(ctx, userID, slug)
	if errors.Is(err, post.ErrNotFound) || errors.Is(err, post.ErrForbidden) {
		return post.Post{}, thumbnail.ErrNotFound
	}
	return found, err
}

func (a thumbnailPosts) PostPhoto(ctx context.Context, userID, slug, imageID string) (thumbnail.PostPhoto, error) {
	found, err := a.owned(ctx, userID, slug)
	if err != nil {
		return thumbnail.PostPhoto{}, err
	}
	for _, image := range found.Images {
		if image.ID != imageID {
			continue
		}
		data, err := a.bucket.ReadObject(ctx, image.Key)
		if err != nil {
			return thumbnail.PostPhoto{}, err
		}
		return thumbnail.PostPhoto{Bytes: data, Rotation: int(image.Rotation)}, nil
	}
	return thumbnail.PostPhoto{}, thumbnail.ErrNotFound
}

// OwnedPost and WritablePost are the thumbnail context's PostGuard over the post service's own
// checks: ownership as every read of a post's attachments asks it, and the published lock
// every guarded write asks (POST-74), so a 대표 이미지 follows the rules the post does.
func (a thumbnailPosts) OwnedPost(ctx context.Context, userID, slug string) error {
	_, err := a.owned(ctx, userID, slug)
	return postGuardError(err)
}

func (a thumbnailPosts) WritablePost(ctx context.Context, userID, slug string) error {
	found, err := a.owned(ctx, userID, slug)
	if err != nil {
		return postGuardError(err)
	}
	if found.Status == post.StatusPublished {
		return thumbnail.ErrPostLocked
	}
	return nil
}

// postGuardError translates the one ownership refusal `owned` already made into the guard's own.
func postGuardError(err error) error {
	if errors.Is(err, thumbnail.ErrNotFound) {
		return thumbnail.ErrPostNotFound
	}
	return err
}

// PostBrief carries the 광고주 조건 only while the post is a 체험단 글: a 내돈내산 post's kept
// guide enters no request (POST-117).
func (a thumbnailPosts) PostBrief(ctx context.Context, userID, slug string) (thumbnail.PostBrief, error) {
	found, err := a.owned(ctx, userID, slug)
	if err != nil {
		return thumbnail.PostBrief{}, err
	}
	brief := thumbnail.PostBrief{Title: found.Title}
	if strings.TrimSpace(brief.Title) == "" && found.Content != nil {
		brief.Title = found.Content.Title
	}
	if found.Campaign {
		var lines []string
		if len(found.AdvertiserGuide.Keywords) > 0 {
			lines = append(lines, "필수 키워드: "+strings.Join(found.AdvertiserGuide.Keywords, ", "))
		}
		if text := strings.TrimSpace(found.AdvertiserGuide.Text); text != "" {
			lines = append(lines, text)
		}
		brief.Conditions = strings.Join(lines, "\n")
	}
	return brief, nil
}

// thumbnailRunJobs is the queue as a run needs it: one planned image call on the 썸네일 stage,
// reserved at its worst case by the shared admission (QUOTA-13, QUOTA-14).
type thumbnailRunJobs struct {
	queue  *job.Queue
	ledger *usagestore.Store
}

func (a thumbnailRunJobs) ReadSettlement(ctx context.Context, userID, runID string) (*thumbnail.RunSettlement, bool, error) {
	entry, err := a.ledger.AccountingForJob(ctx, userID, runID, []string{thumbnail.RunJobKind})
	if err != nil || entry == nil {
		return nil, false, err
	}
	if !entry.Settled {
		return nil, true, nil
	}
	receipt, err := thumbnailSettlement(entry)
	return receipt, false, err
}

func thumbnailSettlement(entry *usage.ReservationAccounting) (*thumbnail.RunSettlement, error) {
	maxCredits, used := entry.Reserved, entry.FinalCharge
	if entry.Exempt {
		maxCredits, used = entry.NominalReservation, entry.ShadowCharge
	}
	if maxCredits == nil || used == nil || entry.Refund == nil {
		return nil, errors.New("thumbnail settlement is missing ledger amounts")
	}
	return &thumbnail.RunSettlement{MaxCredits: *maxCredits, UsedCredits: *used, ReturnedCredits: *entry.Refund}, nil
}

// thumbnailRunNewJob is the job a run enqueues: exactly one declared image call, so the hold
// prices the same call the shown maximum does (THUMB-8, QUOTA-14).
func thumbnailRunNewJob(run thumbnail.RunJob) job.NewJob {
	return job.NewJob{Kind: thumbnail.RunJobKind, UserID: run.UserID, WriteModel: run.Model, Payload: run.Payload,
		CancellationPolicyVersion: templateRequestCancellationPolicy,
		PricingCalls:              []job.PlannedCall{{Ref: run.Model, Stage: llm.StageNameThumbnail, Count: 1, CompletionTokens: run.CompletionTokens, ImageCall: true, InputImages: run.InputImages}},
	}
}

func (a thumbnailRunJobs) EnqueueRun(ctx context.Context, run thumbnail.RunJob) (string, error) {
	id, err := a.queue.Enqueue(ctx, thumbnailRunNewJob(run))
	if errors.Is(err, job.ErrActiveConflict) {
		return "", thumbnail.ErrRunRunning
	}
	return id, err
}

func (a thumbnailRunJobs) SaveRunResult(ctx context.Context, id string, payload []byte) error {
	return a.queue.SaveResult(ctx, id, payload)
}

func (a thumbnailRunJobs) RunResultPayload(ctx context.Context, userID, id string) ([]byte, error) {
	found, err := a.queue.Result(ctx, userID, id)
	if errors.Is(err, job.ErrNotFound) || errors.Is(err, job.ErrForbidden) {
		return nil, thumbnail.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if found.Kind != thumbnail.RunJobKind {
		return nil, thumbnail.ErrNotFound
	}
	if found.Status != job.StatusDone {
		return nil, thumbnail.ErrRunNotReady
	}
	return found.Payload, nil
}

func (a thumbnailRunJobs) CancelRun(ctx context.Context, userID, id string) error {
	found, err := a.queue.Result(ctx, userID, id)
	if errors.Is(err, job.ErrNotFound) || errors.Is(err, job.ErrForbidden) || (err == nil && found.Kind != thumbnail.RunJobKind) {
		return thumbnail.ErrNotFound
	}
	if err != nil {
		return err
	}
	_, err = a.queue.CancelOwned(ctx, userID, id)
	return err
}

// thumbnailRunObjects writes a run's images once (IfNoneMatch "*", like the spoken audio).
type thumbnailRunObjects struct{ bucket *storage.Bucket }

func (a thumbnailRunObjects) Put(ctx context.Context, key string, data []byte, contentType string) error {
	return a.bucket.Upload(ctx, key, bytes.NewReader(data), int64(len(data)), contentType)
}

func (a thumbnailRunObjects) Read(ctx context.Context, key string) ([]byte, error) {
	return a.bucket.ReadObject(ctx, key)
}

func (a thumbnailRunObjects) PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error) {
	return a.bucket.PresignGet(ctx, key, ttl)
}

// thumbnailRunListing lists the run results for the sweep in the thumbnail context's words.
type thumbnailRunListing struct{ bucket *storage.Bucket }

func (a thumbnailRunListing) ListRuns(ctx context.Context, prefix string) ([]thumbnail.StoredRun, error) {
	objects, err := a.bucket.List(ctx, prefix)
	if err != nil {
		return nil, err
	}
	runs := make([]thumbnail.StoredRun, len(objects))
	for i, o := range objects {
		runs[i] = thumbnail.StoredRun{Key: o.Key, LastModified: o.LastModified}
	}
	return runs, nil
}

func (a thumbnailRunListing) Delete(ctx context.Context, key string) error {
	return a.bucket.Delete(ctx, key)
}

// thumbnailRunListings reads a market listing's snapshot for a run on the viewer's own photo
// (MARKET-8). GetListing answers a hidden listing too, so visibility comes from the viewer's
// own browse list: a listing the viewer hid or reported is not in it and reads as gone.
type thumbnailRunListings struct{ market *market.Service }

func (a thumbnailRunListings) ListingRun(ctx context.Context, viewerID, listingID string) (thumbnail.RunDesign, error) {
	visible, err := a.market.ListListings(ctx, viewerID, market.Filter{Kind: market.KindThumbnail})
	if err != nil {
		return thumbnail.RunDesign{}, err
	}
	for _, l := range visible {
		if l.ID == listingID {
			d := thumbnail.RunDesign{Request: l.Request, Words: thumbnail.Words(l.Words), CustomWords: l.CustomWords}
			if len(l.Examples) > 0 {
				d.FrameKey = l.Examples[0].AfterKey
			}
			return d, nil
		}
	}
	return thumbnail.RunDesign{}, thumbnail.ErrNotFound
}
