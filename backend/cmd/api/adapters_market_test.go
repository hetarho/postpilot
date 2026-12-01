package main

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/auth"
	authstore "github.com/postpilot/backend/internal/auth/store"
	"github.com/postpilot/backend/internal/market"
	marketstore "github.com/postpilot/backend/internal/market/store"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/platform/db/dbtest"
	"github.com/postpilot/backend/internal/template"
	templatestore "github.com/postpilot/backend/internal/template/store"
	"github.com/postpilot/backend/internal/thumbnail"
	thumbnailstore "github.com/postpilot/backend/internal/thumbnail/store"
)

// marketBucket is one private bucket the market, the thumbnail context and the importer share.
type marketBucket struct {
	mu      sync.Mutex
	objects map[string]string
}

func (b *marketBucket) Copy(_ context.Context, src, dst string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	body, ok := b.objects[src]
	if !ok {
		return errors.New("missing " + src)
	}
	b.objects[dst] = body
	return nil
}

func (b *marketBucket) Delete(_ context.Context, key string) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	delete(b.objects, key)
	return nil
}

func (b *marketBucket) PresignGet(_ context.Context, key string, _ time.Duration) (string, error) {
	return "https://view.test/" + key, nil
}

func (b *marketBucket) has(key string) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	_, ok := b.objects[key]
	return ok
}

type marketRig struct {
	market     *market.Service
	templates  *template.Service
	thumbnails *thumbnail.Service
	bucket     *marketBucket
}

func newMarketRig(t *testing.T, maxTemplates int) marketRig {
	t.Helper()
	handle := dbtest.Open(t)
	users := authstore.New(handle.Writer, handle.Reader)
	for _, id := range []string{"alice", "bob"} {
		if err := users.CreateUser(context.Background(), auth.User{ID: id, PasswordHash: "hash", Plan: plan.Free, CreatedAt: time.Now()}); err != nil {
			t.Fatalf("seed user %s: %v", id, err)
		}
	}
	bucket := &marketBucket{objects: map[string]string{}}
	templates := template.NewService(templatestore.New(handle.Writer, handle.Reader), template.NewLimits(template.Ceilings{
		NameMaxChars: 40, DescriptionMaxChars: 200, BodyMaxChars: 4000, TitleAreaMaxChars: 200,
		MaxPerAccount: maxTemplates, PhotoRowMax: 3, AskLabelMaxChars: 40, AskMaxPerBody: 10,
	}, postNumberBounds()))
	thumbnails := thumbnail.NewService(thumbnailstore.New(handle.Writer, handle.Reader), bucket, thumbnail.DefaultLimits())
	service := market.NewService(marketstore.New(handle.Writer, handle.Reader),
		marketStructures{templates: templates}, marketThumbnails{thumbnails: thumbnails}, bucket,
		marketImporter{templates: templates, thumbnails: thumbnails, objects: bucket})
	return marketRig{market: service, templates: templates, thumbnails: thumbnails, bucket: bucket}
}

// MARKET-7: an import is the importer's own template, blank places filled or left out, with a
// numeric suffix on a name already taken, and the account's template cap still applies.
func TestMarketImportCreatesTheImportersOwnTemplate(t *testing.T) {
	r := newMarketRig(t, 2)
	ctx := context.Background()
	source, err := r.templates.Create(ctx, "alice", template.Authored{Name: "맛집 기본", Body: "고정 문구\n<slot kind=\"photo\"/>"})
	if err != nil {
		t.Fatalf("create source: %v", err)
	}
	listing, err := r.market.ShareListing(ctx, "alice", market.Share{
		Kind: market.KindStructure, SourceID: source.ID, Category: market.CategoryFood,
		Body: market.BlankText + "\n<slot kind=\"photo\"/>\n" + market.BlankText,
	})
	if err != nil {
		t.Fatalf("share: %v", err)
	}

	first, err := r.market.ImportListing(ctx, "bob", listing.ID, []string{"어서 오세요", ""})
	if err != nil || first.Name != "맛집 기본" {
		t.Fatalf("first import: %+v %v", first, err)
	}
	second, err := r.market.ImportListing(ctx, "bob", listing.ID, nil)
	if err != nil || second.Name != "맛집 기본 2" {
		t.Fatalf("second import: %+v %v, want the next free name", second, err)
	}
	owned, err := r.templates.List(ctx, "bob")
	if err != nil || len(owned) != 2 {
		t.Fatalf("bob's templates: %v %v", owned, err)
	}
	for _, tpl := range owned {
		want := "<slot kind=\"photo\"/>"
		if tpl.ID == first.ID {
			want = "어서 오세요\n<slot kind=\"photo\"/>"
		}
		if tpl.Body != want || tpl.UserID != "bob" {
			t.Errorf("copy %s = %q for %s, want %q for bob", tpl.Name, tpl.Body, tpl.UserID, want)
		}
	}
	if _, err := r.market.ImportListing(ctx, "bob", listing.ID, nil); !errors.Is(err, market.ErrLimitReached) {
		t.Fatalf("import past the cap: %v, want ErrLimitReached", err)
	}
	// The copy is the importer's own: editing the sharer's template reaches neither it nor the listing.
	body := "바뀐 문구"
	if _, err := r.templates.Update(ctx, "alice", source.ID, template.Patch{Body: &body}); err != nil {
		t.Fatalf("update source: %v", err)
	}
	after, err := r.templates.List(ctx, "bob")
	if err != nil || len(after) != 2 || strings.Contains(after[0].Body+after[1].Body, "바뀐") {
		t.Fatalf("bob's copies after the sharer's edit: %v %v", after, err)
	}
	if got, _ := r.market.GetListing(ctx, "bob", listing.ID); got.ImportCount != 1 {
		t.Fatalf("import count %d, want one importer", got.ImportCount)
	}
}

// MARKET-7: a thumbnail import copies the examples' objects into the importer's own prefix.
func TestMarketImportCopiesThumbnailExamplesForTheImporter(t *testing.T) {
	r := newMarketRig(t, 5)
	ctx := context.Background()
	source, err := r.thumbnails.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "네온 글씨", Words: thumbnail.WordsCustom, CustomWords: "오늘의 맛집"})
	if err != nil {
		t.Fatalf("create source: %v", err)
	}
	before, after := thumbnail.ExampleKeys("alice", "ex1", ".jpg")
	r.bucket.objects[before], r.bucket.objects[after] = "photo", "result"
	example, err := r.thumbnails.AddExample(ctx, "alice", source.ID, thumbnail.Example{ID: "ex1", BeforeKey: before, AfterKey: after, Words: "맛집"})
	if err != nil {
		t.Fatalf("add example: %v", err)
	}
	newBefore, newAfter := thumbnail.ExampleKeys("alice", "ex2", ".jpg")
	r.bucket.objects[newBefore], r.bucket.objects[newAfter] = "new photo", "approved frame"
	cover, err := r.thumbnails.AddExample(ctx, "alice", source.ID, thumbnail.Example{ID: "ex2", BeforeKey: newBefore, AfterKey: newAfter, Words: "새 틀"})
	if err != nil {
		t.Fatal(err)
	}
	listing, err := r.market.ShareListing(ctx, "alice", market.Share{Kind: market.KindThumbnail, SourceID: source.ID, Category: market.CategoryCafe, KeptExampleIDs: []string{example.ID, cover.ID}})
	if err != nil {
		t.Fatalf("share: %v", err)
	}

	imported, err := r.market.ImportListing(ctx, "bob", listing.ID, nil)
	if err != nil || imported.Kind != market.KindThumbnail || imported.Name != "네온" {
		t.Fatalf("import: %+v %v", imported, err)
	}
	copy, err := r.thumbnails.Get(ctx, "bob", imported.ID)
	if err != nil || copy.Request != "네온 글씨" || copy.Words != thumbnail.WordsCustom || copy.CustomWords != "오늘의 맛집" || len(copy.Examples) != 2 {
		t.Fatalf("copy %+v %v", copy, err)
	}
	own := copy.Examples[0]
	if !strings.HasPrefix(own.BeforeKey, "thumbnails/examples/bob/") || !strings.HasPrefix(own.AfterKey, "thumbnails/examples/bob/") || own.Words != "새 틀" || r.bucket.objects[own.AfterKey] != "approved frame" || copy.Examples[1].Words != "맛집" {
		t.Fatalf("example %+v is not under the importer's prefix", own)
	}
	// Deleting the sharer's template removes its objects and nothing of the importer's.
	if err := r.thumbnails.Delete(ctx, "alice", source.ID); err != nil {
		t.Fatalf("delete source: %v", err)
	}
	if r.bucket.has(before) || !r.bucket.has(own.BeforeKey) || !r.bucket.has(own.AfterKey) {
		t.Fatal("the importer's example objects must outlive the sharer's template")
	}
	if got, err := r.thumbnails.List(ctx, "alice"); err != nil || len(got) != 0 {
		t.Fatalf("sharer's templates: %v %v", got, err)
	}
}

// A copy that cannot finish leaves no template behind.
func TestMarketImportLeavesNothingWhenAnExampleCannotBeCopied(t *testing.T) {
	r := newMarketRig(t, 5)
	ctx := context.Background()
	source, err := r.thumbnails.Create(ctx, "alice", thumbnail.Draft{Name: "네온", Request: "네온 글씨", Words: thumbnail.WordsNone})
	if err != nil {
		t.Fatalf("create source: %v", err)
	}
	before, after := thumbnail.ExampleKeys("alice", "ex1", ".jpg")
	r.bucket.objects[before], r.bucket.objects[after] = "photo", "result"
	if _, err := r.thumbnails.AddExample(ctx, "alice", source.ID, thumbnail.Example{ID: "ex1", BeforeKey: before, AfterKey: after}); err != nil {
		t.Fatalf("add example: %v", err)
	}
	listing, err := r.market.ShareListing(ctx, "alice", market.Share{Kind: market.KindThumbnail, SourceID: source.ID, Category: market.CategoryCafe, KeptExampleIDs: []string{"ex1"}})
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	for key := range r.bucket.objects {
		if strings.HasPrefix(key, market.ListingPrefix(listing.ID)) {
			delete(r.bucket.objects, key)
		}
	}
	if _, err := r.market.ImportListing(ctx, "bob", listing.ID, nil); err == nil {
		t.Fatal("import with the listing's objects gone must fail")
	}
	if got, err := r.thumbnails.List(ctx, "bob"); err != nil || len(got) != 0 {
		t.Fatalf("bob's templates after a failed import: %v %v", got, err)
	}
	if got, _ := r.market.GetListing(ctx, "bob", listing.ID); got.ImportCount != 0 {
		t.Fatalf("a failed import counted: %d", got.ImportCount)
	}
}
