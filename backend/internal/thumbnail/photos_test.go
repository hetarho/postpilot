package thumbnail_test

import (
	"context"
	"errors"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/auth"
	authstore "github.com/postpilot/backend/internal/auth/store"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/platform/db/dbtest"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/thumbnail/store"
)

const photoMaxBytes = 1 << 20

// fakeBucket stores what a test "uploads"; a key it holds answers Head, a key it does not is
// the object that never landed.
type fakeBucket struct {
	mu      sync.Mutex
	heads   map[string]thumbnail.PhotoHead
	deleted []string
}

func (b *fakeBucket) PresignPut(_ context.Context, key, contentType string, _ time.Duration) (string, error) {
	return "https://put.test/" + key + "?type=" + contentType, nil
}

func (b *fakeBucket) PresignGet(_ context.Context, key string, _ time.Duration) (string, error) {
	return "https://view.test/" + key, nil
}

func (b *fakeBucket) Head(_ context.Context, key string) (thumbnail.PhotoHead, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	head, ok := b.heads[key]
	if !ok {
		return thumbnail.PhotoHead{}, thumbnail.ErrObjectNotFound
	}
	return head, nil
}

func (b *fakeBucket) Read(_ context.Context, key string) ([]byte, error) { return []byte(key), nil }

func (b *fakeBucket) Delete(_ context.Context, key string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.deleted = append(b.deleted, key)
	delete(b.heads, key)
	return nil
}

func (b *fakeBucket) land(key string, head thumbnail.PhotoHead) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.heads[key] = head
}

type photoHarness struct {
	photos    *thumbnail.Photos
	templates *thumbnail.Service
	store     *store.Store
	bucket    *fakeBucket
	at        time.Time
}

func newPhotos(t *testing.T) *photoHarness {
	t.Helper()
	handle := dbtest.Open(t)
	users := authstore.New(handle.Writer, handle.Reader)
	for _, id := range []string{"alice", "bob"} {
		if err := users.CreateUser(context.Background(), auth.User{ID: id, PasswordHash: "hash", Plan: plan.Free, CreatedAt: time.Now()}); err != nil {
			t.Fatalf("seed user %s: %v", id, err)
		}
	}
	h := &photoHarness{bucket: &fakeBucket{heads: map[string]thumbnail.PhotoHead{}}, at: time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)}
	st := store.New(handle.Writer, handle.Reader)
	h.store = st
	h.templates = thumbnail.NewService(st, &fakeObjects{}, thumbnail.DefaultLimits())
	h.photos = thumbnail.NewPhotos(st, h.bucket, thumbnail.PhotoLimits{PutTTL: 10 * time.Minute, GetTTL: 10 * time.Minute, MaxBytes: photoMaxBytes})
	h.photos.SetClock(func() time.Time { return h.at })
	return h
}

// upload runs the whole handshake for one photo and returns it ready.
func (h *photoHarness) upload(t *testing.T, user, filename string) thumbnail.Photo {
	t.Helper()
	ctx := context.Background()
	up, err := h.photos.Create(ctx, user, filename)
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	h.bucket.land(up.Photo.Key, thumbnail.PhotoHead{Size: 2048, ContentType: thumbnail.PhotoContentType})
	photo, err := h.photos.Confirm(ctx, user, up.Photo.ID, 800, 600)
	if err != nil {
		t.Fatalf("confirm: %v", err)
	}
	return photo
}

func TestCreatePresignsOnePutAndConfirmRecordsTheMeasuredObject(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	up, err := h.photos.Create(ctx, "alice", "  식당.jpg ")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if up.Photo.Status != thumbnail.PhotoPending || up.Photo.Filename != "식당.jpg" || up.ContentType != "image/jpeg" || up.PutURL == "" {
		t.Fatalf("upload = %+v", up)
	}
	if want := "thumbnails/photos/alice/" + up.Photo.ID + ".jpg"; up.Photo.Key != want {
		t.Fatalf("key = %q, want %q", up.Photo.Key, want)
	}
	if !up.PutExpires.Equal(h.at.Add(10 * time.Minute)) {
		t.Fatalf("put expiry = %v", up.PutExpires)
	}
	h.bucket.land(up.Photo.Key, thumbnail.PhotoHead{Size: 4096, ContentType: "image/jpeg"})
	photo, err := h.photos.Confirm(ctx, "alice", up.Photo.ID, 1024, 768)
	if err != nil {
		t.Fatalf("confirm: %v", err)
	}
	if photo.Status != thumbnail.PhotoReady || photo.Bytes != 4096 || photo.Width != 1024 || photo.Height != 768 {
		t.Fatalf("confirmed = %+v", photo)
	}
	// A confirm whose answer was lost can be repeated and keeps the first measurement.
	again, err := h.photos.Confirm(ctx, "alice", up.Photo.ID, 10, 10)
	if err != nil || again.Bytes != 4096 || again.Width != 1024 {
		t.Fatalf("repeat = %+v, %v", again, err)
	}
	if url, _, err := h.photos.ViewURL(ctx, photo.Key); err != nil || url == "" {
		t.Fatalf("view url = %q, %v", url, err)
	}
}

func TestConfirmingASecondPhotoReplacesTheFirstAndLeavesOtherAccountsAlone(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	first := h.upload(t, "alice", "첫째.jpg")
	h.at = h.at.Add(time.Minute)
	bobs := h.upload(t, "bob", "남의.jpg")
	h.at = h.at.Add(time.Minute)
	// Pending: created but never confirmed, so it is neither listed nor a replacement.
	pending, err := h.photos.Create(ctx, "alice", "대기.jpg")
	if err != nil {
		t.Fatal(err)
	}
	if got, _ := h.photos.List(ctx, "alice"); len(got) != 1 || got[0].ID != first.ID {
		t.Fatalf("before the second confirm, list = %+v", got)
	}
	second := h.upload(t, "alice", "둘째.jpg")

	got, err := h.photos.List(ctx, "alice")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].ID != second.ID {
		t.Fatalf("list = %+v, want only the second photo", got)
	}
	if !slices.Equal(h.bucket.deleted, []string{first.Key}) {
		t.Fatalf("deleted = %v, want only the first photo's object", h.bucket.deleted)
	}
	if _, err := h.photos.PhotoBytes(ctx, "alice", first.ID); !errors.Is(err, thumbnail.ErrPhotoNotFound) {
		t.Fatalf("replaced photo bytes: err = %v, want ErrPhotoNotFound", err)
	}
	// Repeating the new photo's confirm is idempotent and deletes nothing more.
	again, err := h.photos.Confirm(ctx, "alice", second.ID, 10, 10)
	if err != nil || again.ID != second.ID || again.Width != second.Width {
		t.Fatalf("repeat = %+v, %v", again, err)
	}
	if len(h.bucket.deleted) != 1 {
		t.Fatalf("repeat deleted more: %v", h.bucket.deleted)
	}
	// The pending upload is still confirmable, and that confirm replaces the second one.
	h.bucket.land(pending.Photo.Key, thumbnail.PhotoHead{Size: 10, ContentType: "image/jpeg"})
	third, err := h.photos.Confirm(ctx, "alice", pending.Photo.ID, 10, 10)
	if err != nil {
		t.Fatal(err)
	}
	if got, _ := h.photos.List(ctx, "alice"); len(got) != 1 || got[0].ID != third.ID {
		t.Fatalf("list after the third = %+v", got)
	}
	// Another account's photo is untouched throughout.
	if other, _ := h.photos.List(ctx, "bob"); len(other) != 1 || other[0].ID != bobs.ID {
		t.Fatalf("bob's list = %+v", other)
	}
	if slices.Contains(h.bucket.deleted, bobs.Key) {
		t.Fatalf("bob's object was deleted: %v", h.bucket.deleted)
	}
}

func TestDeletingTheKeptPhotoRemovesItsRowAndObjectOnlyForItsOwner(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	kept := h.upload(t, "alice", "사진.jpg")
	if err := h.photos.Delete(ctx, "bob", kept.ID); !errors.Is(err, thumbnail.ErrPhotoNotFound) {
		t.Fatalf("another account's delete: err = %v, want ErrPhotoNotFound", err)
	}
	if err := h.photos.Delete(ctx, "alice", kept.ID); err != nil {
		t.Fatal(err)
	}
	if got, _ := h.photos.List(ctx, "alice"); len(got) != 0 {
		t.Fatalf("list after delete = %+v", got)
	}
	if !slices.Equal(h.bucket.deleted, []string{kept.Key}) {
		t.Fatalf("deleted = %v, want the photo's object", h.bucket.deleted)
	}
	if err := h.photos.Delete(ctx, "alice", kept.ID); !errors.Is(err, thumbnail.ErrPhotoNotFound) {
		t.Fatalf("second delete: err = %v, want ErrPhotoNotFound", err)
	}
}

func TestExamplesMadeFromAnEarlierPhotoKeepTheirOwnObjects(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	tpl, err := h.templates.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "글씨", Words: thumbnail.WordsNone})
	if err != nil {
		t.Fatal(err)
	}
	before, after := thumbnail.ExampleKeys("alice", "ex-1", ".JPG")
	if _, err := h.templates.AddExample(ctx, "alice", tpl.ID, thumbnail.Example{ID: "ex-1", BeforeKey: before, AfterKey: after}); err != nil {
		t.Fatal(err)
	}
	h.upload(t, "alice", "첫째.jpg")
	h.upload(t, "alice", "둘째.jpg")
	got, err := h.templates.Get(ctx, "alice", tpl.ID)
	if err != nil || len(got.Examples) != 1 || got.Examples[0].BeforeKey != before || got.Examples[0].AfterKey != after {
		t.Fatalf("examples = %+v, %v", got.Examples, err)
	}
	if slices.Contains(h.bucket.deleted, before) || slices.Contains(h.bucket.deleted, after) {
		t.Fatalf("an example object was deleted: %v", h.bucket.deleted)
	}
}

// failingDeleteBucket refuses every delete, as storage might when it is unreachable.
type failingDeleteBucket struct{ *fakeBucket }

func (failingDeleteBucket) Delete(context.Context, string) error { return errors.New("storage down") }

func TestAFailedDeleteOfTheEarlierObjectNeverFailsTheConfirm(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	first := h.upload(t, "alice", "첫째.jpg")
	h.photos = thumbnail.NewPhotos(h.store, failingDeleteBucket{h.bucket}, thumbnail.PhotoLimits{PutTTL: time.Minute, GetTTL: time.Minute, MaxBytes: photoMaxBytes})
	second := h.upload(t, "alice", "둘째.jpg")
	got, err := h.photos.List(ctx, "alice")
	if err != nil || len(got) != 1 || got[0].ID != second.ID {
		t.Fatalf("list = %+v, %v; the first (%s) should be gone", got, err, first.ID)
	}
}

func TestNoSweeperListsThePhotoPrefix(t *testing.T) {
	if thumbnail.RunPrefix != "thumbnails/runs/" || thumbnail.PostPrefix != "thumbnails/posts/" {
		t.Fatalf("sweeper prefixes = %q, %q", thumbnail.RunPrefix, thumbnail.PostPrefix)
	}
	key := thumbnail.PhotoKey("alice", "p1")
	if strings.HasPrefix(key, thumbnail.RunPrefix) || strings.HasPrefix(key, thumbnail.PostPrefix) {
		t.Fatalf("photo key %q sits under a swept prefix", key)
	}
}

func TestPendingPastItsPutExpiryIsNeverListedAndAReadyPhotoIsNeverDeleted(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	if _, err := h.photos.Create(ctx, "alice", "만료.jpg"); err != nil {
		t.Fatal(err)
	}
	ready := h.upload(t, "alice", "남음.jpg")
	// Far past every PUT window: the pending upload is still not a photo, and the ready one stays.
	h.at = h.at.Add(365 * 24 * time.Hour)
	got, err := h.photos.List(ctx, "alice")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].ID != ready.ID {
		t.Fatalf("list = %+v, want only the ready photo", got)
	}
	if len(h.bucket.deleted) != 0 {
		t.Fatalf("objects deleted: %v", h.bucket.deleted)
	}
}

func TestAnotherAccountsOrUnknownUploadIsNotFound(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	up, err := h.photos.Create(ctx, "alice", "a.jpg")
	if err != nil {
		t.Fatal(err)
	}
	h.bucket.land(up.Photo.Key, thumbnail.PhotoHead{Size: 10, ContentType: "image/jpeg"})
	for name, id := range map[string]string{"foreign": up.Photo.ID, "unknown": "nope"} {
		if _, err := h.photos.Confirm(ctx, "bob", id, 10, 10); !errors.Is(err, thumbnail.ErrPhotoNotFound) {
			t.Errorf("%s confirm: err = %v, want ErrPhotoNotFound", name, err)
		}
	}
	// The foreign confirm touched nothing: the owner's photo is still pending, not ready.
	if got, _ := h.photos.List(ctx, "alice"); len(got) != 0 {
		t.Fatalf("list = %+v", got)
	}
	ready := h.upload(t, "alice", "ready.jpg")
	if _, err := h.photos.PhotoBytes(ctx, "bob", ready.ID); !errors.Is(err, thumbnail.ErrPhotoNotFound) {
		t.Fatalf("foreign bytes: err = %v", err)
	}
	if _, err := h.photos.PhotoBytes(ctx, "alice", up.Photo.ID); !errors.Is(err, thumbnail.ErrPhotoNotFound) {
		t.Fatalf("pending bytes: err = %v", err)
	}
	if data, err := h.photos.PhotoBytes(ctx, "alice", ready.ID); err != nil || string(data) != ready.Key {
		t.Fatalf("owner bytes = %q, %v", data, err)
	}
}

func TestConfirmWithoutALandedObjectLeavesNoReadyRow(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	up, err := h.photos.Create(ctx, "alice", "a.jpg")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := h.photos.Confirm(ctx, "alice", up.Photo.ID, 100, 100); !errors.Is(err, thumbnail.ErrPhotoNotLanded) {
		t.Fatalf("err = %v, want ErrPhotoNotLanded", err)
	}
	if got, _ := h.photos.List(ctx, "alice"); len(got) != 0 {
		t.Fatalf("list = %+v", got)
	}
	// The row stayed, so the same id confirms once the PUT lands.
	h.bucket.land(up.Photo.Key, thumbnail.PhotoHead{Size: 10, ContentType: "image/jpeg"})
	if _, err := h.photos.Confirm(ctx, "alice", up.Photo.ID, 100, 100); err != nil {
		t.Fatalf("retry: %v", err)
	}
}

func TestConfirmRefusesWhatTheRulesRefuse(t *testing.T) {
	h := newPhotos(t)
	ctx := context.Background()
	if _, err := h.photos.Create(ctx, "alice", "   "); !errors.Is(err, thumbnail.ErrPhotoInvalid) {
		t.Fatalf("blank filename: err = %v", err)
	}
	for name, tc := range map[string]struct {
		head          thumbnail.PhotoHead
		width, height int64
		dropped       bool
	}{
		"empty object":   {thumbnail.PhotoHead{Size: 0, ContentType: "image/jpeg"}, 10, 10, true},
		"too large":      {thumbnail.PhotoHead{Size: photoMaxBytes + 1, ContentType: "image/jpeg"}, 10, 10, true},
		"wrong type":     {thumbnail.PhotoHead{Size: 10, ContentType: "image/png"}, 10, 10, true},
		"zero width":     {thumbnail.PhotoHead{Size: 10, ContentType: "image/jpeg"}, 0, 10, false},
		"huge dimension": {thumbnail.PhotoHead{Size: 10, ContentType: "image/jpeg"}, 10, thumbnail.PhotoMaxDimension + 1, false},
	} {
		up, err := h.photos.Create(ctx, "alice", name+".jpg")
		if err != nil {
			t.Fatal(err)
		}
		h.bucket.land(up.Photo.Key, tc.head)
		if _, err := h.photos.Confirm(ctx, "alice", up.Photo.ID, tc.width, tc.height); !errors.Is(err, thumbnail.ErrPhotoInvalid) {
			t.Errorf("%s: err = %v, want ErrPhotoInvalid", name, err)
		}
		if _, held := h.bucket.heads[up.Photo.Key]; held == tc.dropped {
			t.Errorf("%s: object held = %v, want dropped = %v", name, held, tc.dropped)
		}
	}
	if got, _ := h.photos.List(ctx, "alice"); len(got) != 0 {
		t.Fatalf("a refused confirm produced ready rows: %+v", got)
	}
}
