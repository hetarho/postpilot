package market_test

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
	"unicode/utf8"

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

// fakeImporter holds each account's own items by name, as the owning contexts do. A thumbnail
// copy duplicates its examples' bytes under the importer's own keys.
type fakeImporter struct {
	objects *fakeObjects
	max     int
	mu      sync.Mutex
	items   map[string]map[string]string // user -> name -> id
	bodies  map[string]string            // id -> body
	copies  map[string][]market.Example  // id -> examples
	next    int
}

func (f *fakeImporter) NameMaxChars(market.Kind) int { return f.max }

func (f *fakeImporter) create(userID, name string) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.items[userID] == nil {
		f.items[userID] = map[string]string{}
	}
	if _, taken := f.items[userID][name]; taken {
		return "", market.ErrNameTaken
	}
	f.next++
	id := "copy-" + strconv.Itoa(f.next)
	f.items[userID][name] = id
	return id, nil
}

func (f *fakeImporter) ImportStructure(_ context.Context, userID string, c market.StructureCopy) (string, error) {
	id, err := f.create(userID, c.Name)
	if err != nil {
		return "", err
	}
	f.bodies[id] = c.TitleArea + "|" + c.Body
	return id, nil
}

func (f *fakeImporter) ImportThumbnail(ctx context.Context, userID string, c market.ThumbnailCopy) (string, error) {
	id, err := f.create(userID, c.Name)
	if err != nil {
		return "", err
	}
	for i, e := range c.Examples {
		own := market.Example{Position: i + 1, BeforeKey: "thumbnails/examples/" + userID + "/" + id + "/" + strconv.Itoa(i) + "/before.jpg", AfterKey: "thumbnails/examples/" + userID + "/" + id + "/" + strconv.Itoa(i) + "/after.png", Words: e.Words}
		if err := f.objects.Copy(ctx, e.BeforeKey, own.BeforeKey); err != nil {
			return "", err
		}
		if err := f.objects.Copy(ctx, e.AfterKey, own.AfterKey); err != nil {
			return "", err
		}
		f.copies[id] = append(f.copies[id], own)
	}
	return id, nil
}

type fixture struct {
	service    *market.Service
	thumbnails fakeThumbnails
	objects    *fakeObjects
	importer   *fakeImporter
	sources    fakeStructures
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
	importer := &fakeImporter{objects: objects, max: 40, items: map[string]map[string]string{}, bodies: map[string]string{}, copies: map[string][]market.Example{}}
	s := market.NewService(store.New(handle.Writer, handle.Reader), structures, thumbnails, objects, importer)
	return fixture{service: s, thumbnails: thumbnails, objects: objects, importer: importer, sources: structures}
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
	stored, err := f.service.GetListing(ctx, "carol", got.ID)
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
	stored, err := f.service.GetListing(ctx, "carol", got.ID)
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

	if err := f.service.HideListing(ctx, "carol", second.ID, true); err != nil {
		t.Fatalf("hide: %v", err)
	}
	got, err := f.service.ListListings(ctx, "carol", market.Filter{})
	if err != nil || ids(got) != strings.Join([]string{third.ID, first.ID}, ",") {
		t.Fatalf("carol hid bob's listing: %v %v", ids(got), err)
	}
	others, err := f.service.ListListings(ctx, "alice", market.Filter{})
	if err != nil || len(others) != 3 {
		t.Fatalf("another viewer sees %d, want 3", len(others))
	}

	if _, err := f.service.GetListing(ctx, "carol", "missing"); !errors.Is(err, market.ErrNotFound) {
		t.Fatalf("unknown listing: %v", err)
	}
	var invalid *market.InvalidError
	if _, err := f.service.ListListings(ctx, "carol", market.Filter{Category: "toys"}); !errors.As(err, &invalid) {
		t.Fatalf("unknown category filter: %v", err)
	}
}

func shareBlankStructure(t *testing.T, f fixture) market.Listing {
	t.Helper()
	sh := structureShare("tpl-a")
	sh.TitleArea = "<write>가게 이름</write>"
	sh.Body = market.BlankText + "\n<slot kind=\"photo\"/>\n" + market.BlankText + "\n<write>메뉴 소개</write>"
	l, err := f.service.ShareListing(context.Background(), "alice", sh)
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	return l
}

func TestImportFillsBlankPlacesInOrderAndDropsEmptyOnesWithoutTouchingTheListing(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	l := shareBlankStructure(t, f)

	got, err := f.service.ImportListing(ctx, "bob", l.ID, []string{"어서 오세요", " "})
	if err != nil {
		t.Fatalf("import: %v", err)
	}
	if got.Kind != market.KindStructure || got.Name != "맛집 기본" {
		t.Fatalf("imported %+v", got)
	}
	want := "<write>가게 이름</write>|어서 오세요\n<slot kind=\"photo\"/>\n<write>메뉴 소개</write>"
	if f.importer.bodies[got.ID] != want {
		t.Fatalf("copy %q, want %q", f.importer.bodies[got.ID], want)
	}
	if f.importer.items["bob"]["맛집 기본"] != got.ID || len(f.importer.items["alice"]) != 0 {
		t.Fatalf("copy is not the importer's alone: %v", f.importer.items)
	}
	stored, err := f.service.GetListing(ctx, "bob", l.ID)
	if err != nil || strings.Count(stored.Body, market.BlankText) != 2 || stored.ImportCount != 1 {
		t.Fatalf("listing after import: %+v %v, want its public copy unchanged and one import", stored, err)
	}
	if _, err := f.service.ImportListing(ctx, "bob", "missing", nil); !errors.Is(err, market.ErrNotFound) {
		t.Fatalf("unknown listing: %v", err)
	}
}

func TestImportCountRisesOncePerImporterAndTheNextCopyTakesTheNextFreeName(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	l := shareBlankStructure(t, f)
	names := []string{}
	for _, user := range []string{"bob", "bob", "bob", "carol"} {
		got, err := f.service.ImportListing(ctx, user, l.ID, nil)
		if err != nil {
			t.Fatalf("import by %s: %v", user, err)
		}
		names = append(names, user+":"+got.Name)
	}
	if strings.Join(names, ",") != "bob:맛집 기본,bob:맛집 기본 2,bob:맛집 기본 3,carol:맛집 기본" {
		t.Fatalf("names %v", names)
	}
	stored, err := f.service.GetListing(ctx, "alice", l.ID)
	if err != nil || stored.ImportCount != 2 {
		t.Fatalf("import count %d %v, want 2 importers", stored.ImportCount, err)
	}
}

func TestImportNameSuffixStaysWithinTheNameLimit(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	f.importer.max = 6
	f.sources["alice"]["tpl-long"] = "가나다라마바"
	sh := structureShare("tpl-long")
	l, err := f.service.ShareListing(ctx, "alice", sh)
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	for _, want := range []string{"가나다라마바", "가나다라 2", "가나다라 3"} {
		got, err := f.service.ImportListing(ctx, "bob", l.ID, nil)
		if err != nil || got.Name != want || utf8.RuneCountInString(got.Name) > 6 {
			t.Fatalf("import = %q %v, want %q within 6 characters", got.Name, err, want)
		}
	}
}

func TestImportThumbnailCopiesTheExamplesObjectsForTheImporterAlone(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	l, err := f.service.ShareListing(ctx, "alice", market.Share{Kind: market.KindThumbnail, SourceID: "th-a", Category: market.CategoryCafe, KeptExampleIDs: []string{"e1", "e2"}})
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	got, err := f.service.ImportListing(ctx, "bob", l.ID, []string{"ignored"})
	if err != nil || got.Kind != market.KindThumbnail {
		t.Fatalf("import: %+v %v", got, err)
	}
	copies := f.importer.copies[got.ID]
	if len(copies) != 2 || copies[0].Words != "하나" || copies[1].Words != "둘" {
		t.Fatalf("copied examples %+v", copies)
	}
	// Later changes on either side never reach the other: the listing's objects and the
	// sharer's own can go while the importer's copy stays readable.
	for _, e := range l.Examples {
		f.objects.Delete(ctx, e.BeforeKey)
		f.objects.Delete(ctx, e.AfterKey)
	}
	for _, e := range copies {
		if f.objects.objects[e.BeforeKey] == "" || f.objects.objects[e.AfterKey] == "" {
			t.Fatalf("the importer's copy lost %s", e.BeforeKey)
		}
	}
}

func TestMarksArePerViewerAndAReportHidesForItsReporter(t *testing.T) {
	f := newFixture(t)
	ctx := context.Background()
	l := shareBlankStructure(t, f)
	other, err := f.service.ShareListing(ctx, "bob", market.Share{Kind: market.KindStructure, SourceID: "tpl-b", Category: market.CategoryCafe, Body: "<write>소개</write>"})
	if err != nil {
		t.Fatalf("share: %v", err)
	}
	count := func(viewer string, f2 market.Filter) int {
		t.Helper()
		got, err := f.service.ListListings(ctx, viewer, f2)
		if err != nil {
			t.Fatalf("list: %v", err)
		}
		return len(got)
	}

	if err := f.service.KeepListing(ctx, "carol", l.ID, true); err != nil {
		t.Fatalf("keep: %v", err)
	}
	if count("carol", market.Filter{KeptOnly: true}) != 1 || count("alice", market.Filter{KeptOnly: true}) != 0 || count("carol", market.Filter{}) != 2 {
		t.Fatal("a kept mark is the viewer's own")
	}
	if got, _ := f.service.GetListing(ctx, "carol", l.ID); !got.Kept {
		t.Fatal("the listing does not read as kept for its keeper")
	}
	if err := f.service.KeepListing(ctx, "carol", l.ID, false); err != nil || count("carol", market.Filter{KeptOnly: true}) != 0 {
		t.Fatalf("unkeep: %v", err)
	}

	if err := f.service.HideListing(ctx, "carol", l.ID, true); err != nil || count("carol", market.Filter{}) != 1 || count("alice", market.Filter{}) != 2 {
		t.Fatalf("hide: %v", err)
	}
	if err := f.service.HideListing(ctx, "carol", l.ID, false); err != nil || count("carol", market.Filter{}) != 2 {
		t.Fatalf("unhide: %v", err)
	}

	var invalid *market.InvalidError
	for _, reason := range []string{"", "  ", strings.Repeat("가", market.ReportReasonMaxChars+1)} {
		if err := f.service.ReportListing(ctx, "carol", l.ID, reason); !errors.As(err, &invalid) || invalid.Field != market.FieldReason {
			t.Fatalf("reason %q: %v, want InvalidError reason", reason, err)
		}
	}
	if err := f.service.ReportListing(ctx, "carol", other.ID, "광고입니다"); err != nil {
		t.Fatalf("report: %v", err)
	}
	if count("carol", market.Filter{}) != 1 || count("alice", market.Filter{}) != 2 {
		t.Fatal("a report hides the listing for its reporter only")
	}
	// Unhiding does not undo a report.
	if err := f.service.HideListing(ctx, "carol", other.ID, false); err != nil || count("carol", market.Filter{}) != 1 {
		t.Fatalf("unhide after report: %v", err)
	}

	for _, run := range []func() error{
		func() error { return f.service.KeepListing(ctx, "carol", "missing", true) },
		func() error { return f.service.HideListing(ctx, "carol", "missing", true) },
		func() error { return f.service.ReportListing(ctx, "carol", "missing", "이유") },
	} {
		if err := run(); !errors.Is(err, market.ErrNotFound) {
			t.Fatalf("mark on an unknown listing: %v", err)
		}
	}
}
