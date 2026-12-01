package thumbnail_test

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/auth"
	authstore "github.com/postpilot/backend/internal/auth/store"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/platform/db/dbtest"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/thumbnail/store"
)

// postGuard answers for the posts the harness seeded: the slug names its owner, and a slug
// starting with "pub-" is published.
type postGuard struct{ owners map[string]string }

func (g postGuard) OwnedPost(_ context.Context, userID, slug string) error {
	if g.owners[slug] != userID {
		return thumbnail.ErrPostNotFound
	}
	return nil
}

func (g postGuard) WritablePost(ctx context.Context, userID, slug string) error {
	if err := g.OwnedPost(ctx, userID, slug); err != nil {
		return err
	}
	if strings.HasPrefix(slug, "pub-") {
		return thumbnail.ErrPostLocked
	}
	return nil
}

// finishedRuns is the finished runs of the harness, by run id.
type finishedRuns map[string]struct {
	user   string
	result thumbnail.RunResult
}

func (r finishedRuns) Result(_ context.Context, userID, runID string) (thumbnail.RunResult, error) {
	found, ok := r[runID]
	if !ok || found.user != userID {
		return thumbnail.RunResult{}, thumbnail.ErrNotFound
	}
	return found.result, nil
}

type postHarness struct {
	posts     *thumbnail.PostThumbnails
	templates *thumbnail.Service
	removed   *fakeObjects
	objects   *runObjects
	runs      finishedRuns
	exec      func(query string, args ...any)
	listing   *runListing
}

func newPostThumbnails(t *testing.T) postHarness {
	t.Helper()
	handle := dbtest.Open(t)
	users := authstore.New(handle.Writer, handle.Reader)
	for _, id := range []string{"alice", "bob"} {
		if err := users.CreateUser(context.Background(), auth.User{ID: id, PasswordHash: "hash", Plan: plan.Free, CreatedAt: time.Now()}); err != nil {
			t.Fatalf("seed user %s: %v", id, err)
		}
	}
	stamp := time.Now().UTC().Format("2006-01-02T15:04:05Z")
	owners := map[string]string{}
	for slug, user := range map[string]string{"post-a": "alice", "post-b": "alice", "pub-a": "alice", "post-bob": "bob"} {
		if _, err := handle.Writer.Exec(`INSERT INTO posts(slug,user_id,created_at,updated_at) VALUES(?,?,?,?)`, slug, user, stamp, stamp); err != nil {
			t.Fatalf("seed post %s: %v", slug, err)
		}
		owners[slug] = user
	}
	removed := &fakeObjects{}
	st := store.New(handle.Writer, handle.Reader)
	templates := thumbnail.NewService(st, removed, thumbnail.DefaultLimits())
	objects := &runObjects{stored: map[string][]byte{}}
	runs := finishedRuns{}
	posts := thumbnail.NewPostThumbnails(st, postGuard{owners: owners}, runs, objects, templates)
	templates.WithReferences(posts)
	return postHarness{
		posts: posts, templates: templates, removed: removed, objects: objects, runs: runs, listing: &runListing{},
		exec: func(query string, args ...any) {
			t.Helper()
			if _, err := handle.Writer.Exec(query, args...); err != nil {
				t.Fatalf("%s: %v", query, err)
			}
		},
	}
}

// finish records a finished run of a user and the result object it wrote.
func (h postHarness) finish(userID, runID, templateID, words string) string {
	key := thumbnail.RunResultKey(userID, runID)
	h.objects.stored[key] = []byte("png-" + runID)
	h.runs[runID] = struct {
		user   string
		result thumbnail.RunResult
	}{userID, thumbnail.RunResult{ID: runID, ResultKey: key, Words: words, TemplateID: templateID}}
	return key
}

func TestPostThumbnailSetNeedsTheCallersPostAndRun(t *testing.T) {
	ctx := context.Background()
	h := newPostThumbnails(t)
	h.finish("alice", "run-a", "", "")
	h.finish("bob", "run-bob", "", "")

	if _, err := h.posts.Set(ctx, "alice", "post-bob", "run-a"); !errors.Is(err, thumbnail.ErrPostNotFound) {
		t.Fatalf("another account's post: %v, want ErrPostNotFound", err)
	}
	if _, err := h.posts.Set(ctx, "alice", "nope", "run-a"); !errors.Is(err, thumbnail.ErrPostNotFound) {
		t.Fatalf("unknown post: %v, want ErrPostNotFound", err)
	}
	if _, err := h.posts.Set(ctx, "alice", "post-a", "run-bob"); !errors.Is(err, thumbnail.ErrNotFound) {
		t.Fatalf("another account's run: %v, want ErrNotFound", err)
	}
	if _, err := h.posts.Set(ctx, "alice", "pub-a", "run-a"); !errors.Is(err, thumbnail.ErrPostLocked) {
		t.Fatalf("published post: %v, want ErrPostLocked", err)
	}
	if _, err := h.posts.Get(ctx, "alice", "post-a"); !errors.Is(err, thumbnail.ErrPostThumbnailNotFound) {
		t.Fatalf("after refusals: %v, want no record", err)
	}
	if len(h.objects.stored) != 2 {
		t.Fatalf("a refused set wrote an object: %d stored", len(h.objects.stored))
	}
}

func TestPostThumbnailGetReturnsTheImageWordsAndSourceTemplate(t *testing.T) {
	ctx := context.Background()
	h := newPostThumbnails(t)
	tmpl, err := h.templates.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "네온 글씨", Words: thumbnail.WordsTitle})
	if err != nil {
		t.Fatal(err)
	}
	runKey := h.finish("alice", "run-a", tmpl.ID, "성수 파스타")

	set, err := h.posts.Set(ctx, "alice", "post-a", "run-a")
	if err != nil {
		t.Fatalf("set: %v", err)
	}
	got, err := h.posts.Get(ctx, "alice", "post-a")
	if err != nil {
		t.Fatalf("get: %v", err)
	}
	if got.ImageKey != set.ImageKey || !strings.HasPrefix(got.ImageKey, "thumbnails/posts/alice/post-a/") || !strings.HasSuffix(got.ImageKey, ".png") {
		t.Fatalf("image key %q", got.ImageKey)
	}
	if got.Words != "성수 파스타" || got.Template == nil || got.Template.ID != tmpl.ID || got.Template.Name != "네온" {
		t.Fatalf("read back %+v", got)
	}
	if string(h.objects.stored[got.ImageKey]) != "png-run-a" || string(h.objects.stored[runKey]) != "png-run-a" {
		t.Fatal("the result was not copied under the post's prefix, or the run's own copy changed")
	}
	if url, err := h.posts.ViewURL(ctx, got.ImageKey); err != nil || !strings.Contains(url, got.ImageKey) {
		t.Fatalf("view url %q, %v", url, err)
	}
	if _, err := h.posts.Get(ctx, "bob", "post-a"); !errors.Is(err, thumbnail.ErrPostNotFound) {
		t.Fatalf("another account reads: %v, want ErrPostNotFound", err)
	}
}

// THUMB-11: the template may be edited or deleted after the image is confirmed.
func TestPostThumbnailSurvivesTemplateEditAndDelete(t *testing.T) {
	ctx := context.Background()
	h := newPostThumbnails(t)
	tmpl, err := h.templates.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "네온 글씨", Words: thumbnail.WordsNone})
	if err != nil {
		t.Fatal(err)
	}
	h.finish("alice", "run-a", tmpl.ID, "")
	set, err := h.posts.Set(ctx, "alice", "post-a", "run-a")
	if err != nil {
		t.Fatal(err)
	}

	renamed := "새 이름"
	if _, err := h.templates.Update(ctx, "alice", tmpl.ID, thumbnail.Patch{Name: &renamed}); err != nil {
		t.Fatal(err)
	}
	got, err := h.posts.Get(ctx, "alice", "post-a")
	if err != nil || got.ImageKey != set.ImageKey || got.Template == nil || got.Template.Name != renamed {
		t.Fatalf("after an edit: %+v, %v", got, err)
	}

	if err := h.templates.Delete(ctx, "alice", tmpl.ID); err != nil {
		t.Fatal(err)
	}
	got, err = h.posts.Get(ctx, "alice", "post-a")
	if err != nil || got.ImageKey != set.ImageKey || got.Template != nil || got.TemplateID != tmpl.ID {
		t.Fatalf("after the delete: %+v, %v", got, err)
	}
	if slices.Contains(h.removed.deleted, set.ImageKey) {
		t.Fatal("deleting the template removed the confirmed image")
	}
}

func TestPostThumbnailReplaceAndClearFreeTheObject(t *testing.T) {
	ctx := context.Background()
	h := newPostThumbnails(t)
	h.finish("alice", "run-1", "", "")
	h.finish("alice", "run-2", "", "")
	first, err := h.posts.Set(ctx, "alice", "post-a", "run-1")
	if err != nil {
		t.Fatal(err)
	}
	second, err := h.posts.Set(ctx, "alice", "post-a", "run-2")
	if err != nil {
		t.Fatal(err)
	}
	if second.ImageKey == first.ImageKey || string(h.objects.stored[second.ImageKey]) != "png-run-2" {
		t.Fatalf("replace wrote %q after %q", second.ImageKey, first.ImageKey)
	}
	if !slices.Equal(h.removed.deleted, []string{first.ImageKey}) {
		t.Fatalf("replace freed %v, want only the first image", h.removed.deleted)
	}

	if err := h.posts.Clear(ctx, "alice", "post-a"); err != nil {
		t.Fatalf("clear: %v", err)
	}
	if _, err := h.posts.Get(ctx, "alice", "post-a"); !errors.Is(err, thumbnail.ErrPostThumbnailNotFound) {
		t.Fatalf("after clear: %v", err)
	}
	if !slices.Contains(h.removed.deleted, second.ImageKey) {
		t.Fatalf("clear freed %v, want the second image", h.removed.deleted)
	}
	if err := h.posts.Clear(ctx, "alice", "post-a"); err != nil {
		t.Fatalf("clearing a clear post: %v", err)
	}
	if err := h.posts.Clear(ctx, "alice", "pub-a"); !errors.Is(err, thumbnail.ErrPostLocked) {
		t.Fatalf("clear on a published post: %v", err)
	}
	if err := h.posts.Clear(ctx, "bob", "post-a"); !errors.Is(err, thumbnail.ErrPostNotFound) {
		t.Fatalf("clear by another account: %v", err)
	}
}

func TestPostThumbnailDeletingThePostRemovesTheRecordAndTheSweepFreesTheObject(t *testing.T) {
	ctx := context.Background()
	h := newPostThumbnails(t)
	h.finish("alice", "run-a", "", "")
	h.finish("alice", "run-b", "", "")
	gone, err := h.posts.Set(ctx, "alice", "post-a", "run-a")
	if err != nil {
		t.Fatal(err)
	}
	kept, err := h.posts.Set(ctx, "alice", "post-b", "run-b")
	if err != nil {
		t.Fatal(err)
	}
	h.exec(`DELETE FROM posts WHERE slug = ?`, "post-a")
	if held, err := h.posts.Referenced(ctx, "alice", gone.ImageKey); err != nil || held {
		t.Fatalf("the deleted post's image is still held: %v, %v", held, err)
	}
	if held, err := h.posts.Referenced(ctx, "alice", kept.ImageKey); err != nil || !held {
		t.Fatalf("the other post's image is not held: %v, %v", held, err)
	}

	old, fresh := time.Now().Add(-2*time.Hour), time.Now()
	orphanFresh := thumbnail.PostThumbnailKey("alice", "post-a", 2)
	h.listing.runs = []thumbnail.StoredRun{
		{Key: gone.ImageKey, LastModified: old},
		{Key: kept.ImageKey, LastModified: old},
		{Key: orphanFresh, LastModified: fresh},
		{Key: thumbnail.RunResultKey("alice", "old"), LastModified: old},
	}
	sweeper := thumbnail.NewPostImageSweeper(h.listing, h.posts, time.Hour)
	if removed := sweeper.SweepOnce(ctx); removed != 1 || !slices.Equal(h.listing.deleted, []string{gone.ImageKey}) {
		t.Fatalf("removed %d: %v, want only the deleted post's image", removed, h.listing.deleted)
	}
	h.listing.err, h.listing.deleted = errors.New("listing failed"), nil
	if removed := sweeper.SweepOnce(ctx); removed != 0 || len(h.listing.deleted) != 0 {
		t.Fatalf("a failed listing deleted %v", h.listing.deleted)
	}
}

func TestPostThumbnailRunSweepNeverReachesAConfirmedImage(t *testing.T) {
	ctx := context.Background()
	h := newPostThumbnails(t)
	h.finish("alice", "run-a", "", "")
	set, err := h.posts.Set(ctx, "alice", "post-a", "run-a")
	if err != nil {
		t.Fatal(err)
	}
	old := time.Now().Add(-thumbnail.RunTTL - time.Hour)
	h.listing.runs = []thumbnail.StoredRun{{Key: set.ImageKey, LastModified: old}}
	if removed := thumbnail.NewRunSweeper(h.listing, h.templates, thumbnail.RunTTL).SweepOnce(ctx); removed != 0 {
		t.Fatalf("the run sweep removed %v", h.listing.deleted)
	}
}
