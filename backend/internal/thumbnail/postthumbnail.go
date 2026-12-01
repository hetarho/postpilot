package thumbnail

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"
)

// A post's 대표 이미지 (THUMB-6): the finished run the owner confirmed with 이 글에 사용. The
// result is copied under the post's own prefix, so the run sweep never removes a confirmed
// image, and editing or deleting the template it came from changes nothing here (THUMB-11).

// postPrefix is every confirmed 대표 이미지 this context writes.
const postPrefix = "thumbnails/posts/"

var (
	// ErrPostNotFound is a post that is unknown or belongs to another account, which read the same.
	ErrPostNotFound = errors.New("post not found")
	// ErrPostLocked is a post that is published and so takes no write (POST-74).
	ErrPostLocked = errors.New("post is published")
	// ErrPostThumbnailNotFound is a post with no confirmed 대표 이미지.
	ErrPostThumbnailNotFound = errors.New("post has no thumbnail")
)

// PostThumbnailRecord is the stored 대표 이미지. TemplateID is empty when the run had no
// saved template; the template itself may be gone by the time it is read.
type PostThumbnailRecord struct {
	PostSlug    string
	UserID      string
	ImageKey    string
	TemplateID  string
	Words       string
	ConfirmedAt time.Time
}

// PostThumbnail is a record read back with the template it came from while that still exists.
type PostThumbnail struct {
	PostThumbnailRecord
	Template *Template
}

// PostThumbnailKey is `thumbnails/posts/<user>/<slug>/<n>.png`, written once. n is minted per
// confirmation, so replacing the image never overwrites the object a reader may still hold.
func PostThumbnailKey(userID, slug string, n int64) string {
	return fmt.Sprintf("%s%s/%s/%d.png", postPrefix, userID, slug, n)
}

// PostThumbnailStore is the record as this context reads and writes it. Every method scopes
// its SQL by the account.
type PostThumbnailStore interface {
	// UpsertPostThumbnail stores the record, replacing the post's previous one, and returns the
	// key the previous record held ("" when there was none).
	UpsertPostThumbnail(ctx context.Context, r PostThumbnailRecord) (previousKey string, err error)
	// GetPostThumbnail answers ErrPostThumbnailNotFound when the post has none.
	GetPostThumbnail(ctx context.Context, userID, slug string) (PostThumbnailRecord, error)
	// DeletePostThumbnail removes the record and returns its key; none is ErrPostThumbnailNotFound.
	DeletePostThumbnail(ctx context.Context, userID, slug string) (key string, err error)
	PostThumbnailKeyHeld(ctx context.Context, userID, key string) (bool, error)
}

// PostGuard is the post context as this one needs it, declared by its consumer: the post must
// be the caller's, and for a write it must not be published (POST-74).
type PostGuard interface {
	// OwnedPost answers ErrPostNotFound for an unknown post and for another account's.
	OwnedPost(ctx context.Context, userID, slug string) error
	// WritablePost is OwnedPost that also answers ErrPostLocked for a published post.
	WritablePost(ctx context.Context, userID, slug string) error
}

// RunResults is a finished run as a post confirms it; *Runs implements it.
type RunResults interface {
	Result(ctx context.Context, userID, runID string) (RunResult, error)
}

// PostThumbnails sets, reads and clears the posts' 대표 이미지, and answers for the keys it holds.
type PostThumbnails struct {
	store     PostThumbnailStore
	posts     PostGuard
	runs      RunResults
	objects   RunObjects
	templates *Service
	now       func() time.Time
}

func NewPostThumbnails(store PostThumbnailStore, posts PostGuard, runs RunResults, objects RunObjects, templates *Service) *PostThumbnails {
	if store == nil || posts == nil || runs == nil || objects == nil || templates == nil {
		panic("thumbnail: post thumbnails need a store, a post guard, runs, objects and templates")
	}
	return &PostThumbnails{store: store, posts: posts, runs: runs, objects: objects, templates: templates, now: time.Now}
}

// Set confirms the caller's finished run as the post's 대표 이미지. The result is copied to a
// new key before the record changes, so a failure leaves the previous image in place; the
// previous object is deleted only once the record no longer names it.
func (p *PostThumbnails) Set(ctx context.Context, userID, slug, runID string) (PostThumbnail, error) {
	if strings.TrimSpace(slug) == "" || strings.TrimSpace(runID) == "" {
		return PostThumbnail{}, ErrNotFound
	}
	if err := p.posts.WritablePost(ctx, userID, slug); err != nil {
		return PostThumbnail{}, err
	}
	result, err := p.runs.Result(ctx, userID, runID)
	if err != nil {
		return PostThumbnail{}, err
	}
	image, err := p.objects.Read(ctx, result.ResultKey)
	if err != nil {
		return PostThumbnail{}, fmt.Errorf("read thumbnail result: %w", err)
	}
	now := p.now().UTC()
	key := PostThumbnailKey(userID, slug, now.UnixNano())
	if err := p.objects.Put(ctx, key, image, "image/png"); err != nil {
		return PostThumbnail{}, fmt.Errorf("store post thumbnail: %w", err)
	}
	record := PostThumbnailRecord{PostSlug: slug, UserID: userID, ImageKey: key, TemplateID: result.TemplateID, Words: result.Words, ConfirmedAt: now}
	previous, err := p.store.UpsertPostThumbnail(ctx, record)
	if err != nil {
		p.templates.release(ctx, userID, []string{key})
		return PostThumbnail{}, err
	}
	if previous != "" {
		p.templates.release(ctx, userID, []string{previous})
	}
	return p.view(ctx, record), nil
}

// Get reads the post's 대표 이미지 back with its source template while that still exists. A post
// with none is ErrPostThumbnailNotFound.
func (p *PostThumbnails) Get(ctx context.Context, userID, slug string) (PostThumbnail, error) {
	if err := p.posts.OwnedPost(ctx, userID, slug); err != nil {
		return PostThumbnail{}, err
	}
	record, err := p.store.GetPostThumbnail(ctx, userID, slug)
	if err != nil {
		return PostThumbnail{}, err
	}
	return p.view(ctx, record), nil
}

// Clear removes the record and frees its image when nothing else holds it. A post that has none
// is already clear.
func (p *PostThumbnails) Clear(ctx context.Context, userID, slug string) error {
	if err := p.posts.WritablePost(ctx, userID, slug); err != nil {
		return err
	}
	key, err := p.store.DeletePostThumbnail(ctx, userID, slug)
	if errors.Is(err, ErrPostThumbnailNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	p.templates.release(ctx, userID, []string{key})
	return nil
}

// ViewURL signs a short-lived read URL for the confirmed image.
func (p *PostThumbnails) ViewURL(ctx context.Context, key string) (string, error) {
	return p.objects.PresignGet(ctx, key, ViewURLTTL)
}

// Referenced is the References port for the keys held here: a confirmed 대표 이미지 keeps its
// object whatever happens to a template or a run.
func (p *PostThumbnails) Referenced(ctx context.Context, userID, key string) (bool, error) {
	return p.store.PostThumbnailKeyHeld(ctx, userID, key)
}

// view attaches the source template. A template that is gone, or cannot be read, leaves the
// image without a name for it: the image itself never depends on the template (THUMB-11).
func (p *PostThumbnails) view(ctx context.Context, r PostThumbnailRecord) PostThumbnail {
	out := PostThumbnail{PostThumbnailRecord: r}
	if r.TemplateID == "" {
		return out
	}
	template, err := p.templates.Get(ctx, r.UserID, r.TemplateID)
	switch {
	case err == nil:
		out.Template = &template
	case !errors.Is(err, ErrNotFound):
		slog.Warn("thumbnail: could not read a post thumbnail's template", "template", r.TemplateID, "err", err)
	}
	return out
}

// PostImageSweeper frees the images whose post is gone. Deleting a post removes its record with
// it (the row is tied to the post), and the object it named is left for this sweep, like a
// deleted post's photos (POST-40). Only an object no record names and older than minAge (the
// post sweep's ORPHAN_MIN_AGE, since a confirmation writes the object a moment before its
// record) is removed; a failed listing or a holder that cannot be asked deletes nothing.
type PostImageSweeper struct {
	listing RunListing
	holders References
	minAge  time.Duration
	now     func() time.Time
}

func NewPostImageSweeper(listing RunListing, holders References, minAge time.Duration) *PostImageSweeper {
	return &PostImageSweeper{listing: listing, holders: holders, minAge: minAge, now: time.Now}
}

// Run sweeps every interval, never at start, like the post sweep.
func (s *PostImageSweeper) Run(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.SweepOnce(ctx)
		}
	}
}

// SweepOnce deletes the unreferenced, old-enough objects and reports how many it removed.
func (s *PostImageSweeper) SweepOnce(ctx context.Context) int {
	stored, err := s.listing.ListRuns(ctx, postPrefix)
	if err != nil {
		slog.Warn("thumbnail post image sweep: listing failed", "err", err)
		return 0
	}
	cutoff, removed := s.now().Add(-s.minAge), 0
	for _, object := range stored {
		user, _, ok := strings.Cut(strings.TrimPrefix(object.Key, postPrefix), "/")
		if !strings.HasPrefix(object.Key, postPrefix) || !ok || user == "" || !object.LastModified.Before(cutoff) {
			continue
		}
		held, err := s.holders.Referenced(ctx, user, object.Key)
		if err != nil || held {
			continue
		}
		if err := s.listing.Delete(ctx, object.Key); err != nil {
			slog.Warn("thumbnail post image sweep: delete failed", "key", object.Key, "err", err)
			continue
		}
		removed++
	}
	return removed
}
