package market_test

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
	"github.com/postpilot/backend/internal/market/store"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/platform/db/dbtest"
	"github.com/postpilot/backend/internal/template"
)

// fakeStructures holds each account's post templates by id and checks a copy with the real
// template grammar, as the composition root's adapter does.
type fakeStructures map[string]map[string]string

func (f fakeStructures) Structure(_ context.Context, userID, id string) (market.StructureSource, error) {
	name, ok := f[userID][id]
	if !ok {
		return market.StructureSource{}, market.ErrSourceNotFound
	}
	return market.StructureSource{Name: name}, nil
}

func (fakeStructures) Validate(titleArea, body string) error {
	_, _, err := template.ParseTemplate(titleArea, body, template.ParseOptions{PhotoRowMax: 3, AskMaxPerBody: 10})
	var parseErr *template.ParseError
	if errors.As(err, &parseErr) {
		return &market.ParseError{Line: parseErr.Line, Reason: parseErr.Reason, Area: parseErr.Area}
	}
	return err
}

type fakeThumbnails map[string]map[string]*market.ThumbnailSource

func (f fakeThumbnails) Thumbnail(_ context.Context, userID, id string) (market.ThumbnailSource, error) {
	t, ok := f[userID][id]
	if !ok {
		return market.ThumbnailSource{}, market.ErrSourceNotFound
	}
	return *t, nil
}

// fakeObjects is a bucket: a copy duplicates the bytes, so deleting the source later leaves it.
type fakeObjects struct {
	mu      sync.Mutex
	objects map[string]string
}

func (f *fakeObjects) Copy(_ context.Context, src, dst string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	body, ok := f.objects[src]
	if !ok {
		return errors.New("missing " + src)
	}
	f.objects[dst] = body
	return nil
}

func (f *fakeObjects) Delete(_ context.Context, key string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.objects, key)
	return nil
}

func (f *fakeObjects) PresignGet(_ context.Context, key string, _ time.Duration) (string, error) {
	return "https://view.test/" + key, nil
}

type hiddenFor map[string]map[string]bool

func (h hiddenFor) Hidden(_ context.Context, viewerID string) (map[string]bool, error) {
	return h[viewerID], nil
}

type fixture struct {
	service    *market.Service
	thumbnails fakeThumbnails
	objects    *fakeObjects
}

func newFixture(t *testing.T) fixture {
	t.Helper()
	handle := dbtest.Open(t)
	users := authstore.New(handle.Writer, handle.Reader)
	for _, id := range []string{"alice", "bob", "carol"} {
		if err := users.CreateUser(context.Background(), auth.User{ID: id, PasswordHash: "hash", Plan: plan.Free, CreatedAt: time.Now()}); err != nil {
			t.Fatalf("seed user %s: %v", id, err)
		}
	}
	structures := fakeStructures{"alice": {"tpl-a": "맛집 기본"}, "bob": {"tpl-b": "카페 투어"}}
	thumbnails := fakeThumbnails{"alice": {"th-a": {
		Name: "네온", Request: "네온 글씨", Words: "custom", CustomWords: "오늘의 맛집",
		Examples: []market.SourceExample{
			{ID: "e1", BeforeKey: "thumbnails/examples/alice/e1/before.jpg", AfterKey: "thumbnails/examples/alice/e1/after.png", Words: "하나"},
			{ID: "e2", BeforeKey: "thumbnails/examples/alice/e2/before.jpg", AfterKey: "thumbnails/examples/alice/e2/after.png", Words: "둘"},
			{ID: "e3", BeforeKey: "thumbnails/examples/alice/e3/before.jpg", AfterKey: "thumbnails/examples/alice/e3/after.png", Words: "셋"},
		},
	}}}
	objects := &fakeObjects{objects: map[string]string{}}
	for _, e := range thumbnails["alice"]["th-a"].Examples {
		objects.objects[e.BeforeKey], objects.objects[e.AfterKey] = "photo "+e.ID, "result "+e.ID
	}
	s := market.NewService(store.New(handle.Writer, handle.Reader), structures, thumbnails, objects)
	return fixture{service: s, thumbnails: thumbnails, objects: objects}
}

func structureShare(source string) market.Share {
	return market.Share{Kind: market.KindStructure, SourceID: source, Category: market.CategoryFood,
		TitleArea: "<write>가게 이름</write>", Body: "BLANK_TEXT\n<slot kind=\"photo\"/>\n<write>메뉴 소개</write>\n"}
}

func TestShareRefusesASourceTheCallerDoesNotOwn(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	if _, err := f.service.ShareListing(ctx, "alice", structureShare("tpl-b")); !errors.Is(err, market.ErrSourceNotFound) {
		t.Fatalf("bob's template shared by alice: %v, want ErrSourceNotFound", err)
	}
	thumb := market.Share{Kind: market.KindThumbnail, SourceID: "th-a", Category: market.CategoryCafe}
	if _, err := f.service.ShareListing(ctx, "bob", thumb); !errors.Is(err, market.ErrSourceNotFound) {
		t.Fatalf("alice's thumbnail template shared by bob: %v, want ErrSourceNotFound", err)
	}
	listings, err := f.service.ListListings(ctx, "carol", market.Filter{})
	if err != nil || len(listings) != 0 {
		t.Fatalf("refused shares listed: %v %v", listings, err)
	}
}

func TestStructureSnapshotStoresThePublicCopyAsSentAndRefusesOneThatDoesNotParse(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	sh := structureShare("tpl-a")
	got, err := f.service.ShareListing(ctx, "alice", sh)
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	stored, err := f.service.GetListing(ctx, got.ID)
	if err != nil {
		t.Fatalf("get: %v", err)
	}
	if stored.Body != sh.Body || stored.TitleArea != sh.TitleArea || stored.Name != "맛집 기본" || stored.Kind != market.KindStructure {
		t.Fatalf("stored %+v, want the public copy byte for byte", stored)
	}
	if stored.Request != "" || len(stored.Examples) != 0 {
		t.Fatalf("a structure carries thumbnail fields: %+v", stored)
	}

	bad := structureShare("tpl-a")
	bad.Body = "<write>메뉴\n<blink>"
	var parseErr *market.ParseError
	if _, err := f.service.ShareListing(ctx, "alice", bad); !errors.As(err, &parseErr) || parseErr.Area != template.AreaBody {
		t.Fatalf("unparsable body: %v, want a body ParseError", err)
	}
	blank := structureShare("tpl-a")
	blank.Body = "  \n"
	var invalid *market.InvalidError
	if _, err := f.service.ShareListing(ctx, "alice", blank); !errors.As(err, &invalid) || invalid.Field != market.FieldBody {
		t.Fatalf("blank body: %v, want InvalidError body", err)
	}
}

func TestThumbnailSnapshotKeepsOnlyKeptExamplesCopiedUnderTheListing(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	sh := market.Share{Kind: market.KindThumbnail, SourceID: "th-a", Category: market.CategoryCafe, KeptExampleIDs: []string{"e3", "e1"}}
	got, err := f.service.ShareListing(ctx, "alice", sh)
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	if got.Name != "네온" || got.Request != "네온 글씨" || got.Words != "custom" || got.CustomWords != "오늘의 맛집" {
		t.Fatalf("snapshot %+v", got)
	}
	if len(got.Examples) != 2 || got.Examples[0].Words != "하나" || got.Examples[1].Words != "셋" {
		t.Fatalf("examples %+v, want e1 then e3 in the source's order", got.Examples)
	}
	for _, e := range got.Examples {
		for _, key := range []string{e.BeforeKey, e.AfterKey} {
			if !strings.HasPrefix(key, market.ListingPrefix(got.ID)) {
				t.Fatalf("key %q is not under the listing's prefix", key)
			}
			if _, ok := f.objects.objects[key]; !ok {
				t.Fatalf("key %q was not copied", key)
			}
		}
	}

	// Editing and deleting the original afterwards changes nothing in the listing (MARKET-3).
	source := f.thumbnails["alice"]["th-a"]
	source.Name, source.Request, source.Examples = "바뀐 이름", "바뀐 요청", nil
	for key := range f.objects.objects {
		if strings.HasPrefix(key, "thumbnails/") {
			_ = f.objects.Delete(ctx, key)
		}
	}
	delete(f.thumbnails["alice"], "th-a")
	stored, err := f.service.GetListing(ctx, got.ID)
	if err != nil {
		t.Fatalf("get: %v", err)
	}
	if stored.Name != "네온" || stored.Request != "네온 글씨" || len(stored.Examples) != 2 {
		t.Fatalf("listing changed with its original: %+v", stored)
	}
	for _, e := range stored.Examples {
		if f.objects.objects[e.AfterKey] == "" {
			t.Fatalf("listing image %q went with the original", e.AfterKey)
		}
	}

	unknown := sh
	unknown.KeptExampleIDs = []string{"e1", "nope"}
	var invalid *market.InvalidError
	if _, err := f.service.ShareListing(ctx, "alice", market.Share{Kind: market.KindThumbnail, SourceID: "missing", Category: market.CategoryCafe}); !errors.Is(err, market.ErrSourceNotFound) {
		t.Fatalf("deleted source: %v", err)
	}
	f.thumbnails["alice"]["th-a"] = &market.ThumbnailSource{Name: "n", Examples: []market.SourceExample{{ID: "e1"}}}
	if _, err := f.service.ShareListing(ctx, "alice", unknown); !errors.As(err, &invalid) || invalid.Field != market.FieldExamples {
		t.Fatalf("unknown kept example: %v, want InvalidError examples", err)
	}
}

func TestShareRefusesAnUnknownKindOrCategory(t *testing.T) {
	f := newFixture(t)
	var invalid *market.InvalidError
	sh := structureShare("tpl-a")
	sh.Category = ""
	if _, err := f.service.ShareListing(context.Background(), "alice", sh); !errors.As(err, &invalid) || invalid.Field != market.FieldCategory {
		t.Fatalf("no category: %v", err)
	}
	sh = structureShare("tpl-a")
	sh.Kind = "video"
	if _, err := f.service.ShareListing(context.Background(), "alice", sh); !errors.As(err, &invalid) || invalid.Field != market.FieldKind {
		t.Fatalf("video kind: %v", err)
	}
}

func TestListFiltersNewestFirstAndLeavesOutWhatTheViewerHid(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()

	empty, err := f.service.ListListings(ctx, "carol", market.Filter{})
	if err != nil || len(empty) != 0 {
		t.Fatalf("a fresh market lists %v %v, want nothing seeded", empty, err)
	}

	first, err := f.service.ShareListing(ctx, "alice", structureShare("tpl-a"))
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(2 * time.Millisecond)
	cafe := structureShare("tpl-b")
	cafe.Category = market.CategoryCafe
	second, err := f.service.ShareListing(ctx, "bob", cafe)
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(2 * time.Millisecond)
	third, err := f.service.ShareListing(ctx, "alice", market.Share{Kind: market.KindThumbnail, SourceID: "th-a", Category: market.CategoryCafe, KeptExampleIDs: []string{"e2"}})
	if err != nil {
		t.Fatal(err)
	}

	ids := func(ls []market.Listing) string {
		out := make([]string, len(ls))
		for i, l := range ls {
			out[i] = l.ID
		}
		return strings.Join(out, ",")
	}
	all, err := f.service.ListListings(ctx, "carol", market.Filter{})
	if err != nil || ids(all) != strings.Join([]string{third.ID, second.ID, first.ID}, ",") {
		t.Fatalf("all = %v %v, want newest first", ids(all), err)
	}
	if len(all[0].Examples) != 1 || all[0].Examples[0].Words != "둘" {
		t.Fatalf("thumbnail row examples %+v", all[0].Examples)
	}
	// Each account has one handle, assigned on its first share.
	if all[0].HandleNumber != all[2].HandleNumber || all[0].HandleNumber == all[1].HandleNumber || all[2].HandleNumber != 1 || all[1].HandleNumber != 2 {
		t.Fatalf("handles %d %d %d", all[0].HandleNumber, all[1].HandleNumber, all[2].HandleNumber)
	}
	if all[0].ImportCount != 0 {
		t.Fatalf("import count %d, want an honest 0", all[0].ImportCount)
	}

	for name, tc := range map[string]struct {
		filter market.Filter
		want   []string
	}{
		"kind":     {market.Filter{Kind: market.KindStructure}, []string{second.ID, first.ID}},
		"category": {market.Filter{Category: market.CategoryCafe}, []string{third.ID, second.ID}},
		"name":     {market.Filter{Query: " 카페 "}, []string{second.ID}},
		"together": {market.Filter{Kind: market.KindThumbnail, Category: market.CategoryCafe, Query: "네온"}, []string{third.ID}},
		"no match": {market.Filter{Category: market.CategoryStay}, nil},
	} {
		got, err := f.service.ListListings(ctx, "carol", tc.filter)
		if err != nil || ids(got) != strings.Join(tc.want, ",") {
			t.Errorf("%s: %v %v, want %v", name, ids(got), err, tc.want)
		}
	}

	f.service.WithViewerMarks(hiddenFor{"carol": {second.ID: true}})
	got, err := f.service.ListListings(ctx, "carol", market.Filter{})
	if err != nil || ids(got) != strings.Join([]string{third.ID, first.ID}, ",") {
		t.Fatalf("carol hid bob's listing: %v %v", ids(got), err)
	}
	others, err := f.service.ListListings(ctx, "alice", market.Filter{})
	if err != nil || len(others) != 3 {
		t.Fatalf("another viewer sees %d, want 3", len(others))
	}

	if _, err := f.service.GetListing(ctx, "missing"); !errors.Is(err, market.ErrNotFound) {
		t.Fatalf("unknown listing: %v", err)
	}
	var invalid *market.InvalidError
	if _, err := f.service.ListListings(ctx, "carol", market.Filter{Category: "toys"}); !errors.As(err, &invalid) {
		t.Fatalf("unknown category filter: %v", err)
	}
}
