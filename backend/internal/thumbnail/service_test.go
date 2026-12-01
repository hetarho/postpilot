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

type fakeObjects struct {
	mu      sync.Mutex
	deleted []string
}

func (f *fakeObjects) PresignGet(_ context.Context, key string, _ time.Duration) (string, error) {
	return "https://view.test/" + key, nil
}

func (f *fakeObjects) Delete(_ context.Context, key string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.deleted = append(f.deleted, key)
	return nil
}

// heldKeys answers 'referenced' for the keys it names, as a confirmed post's 대표 이미지 would.
type heldKeys map[string]bool

func (h heldKeys) Referenced(_ context.Context, _, key string) (bool, error) { return h[key], nil }

func newService(t *testing.T) (*thumbnail.Service, *fakeObjects) {
	t.Helper()
	handle := dbtest.Open(t)
	users := authstore.New(handle.Writer, handle.Reader)
	for _, id := range []string{"alice", "bob"} {
		if err := users.CreateUser(context.Background(), auth.User{ID: id, PasswordHash: "hash", Plan: plan.Free, CreatedAt: time.Now()}); err != nil {
			t.Fatalf("seed user %s: %v", id, err)
		}
	}
	objects := &fakeObjects{}
	return thumbnail.NewService(store.New(handle.Writer, handle.Reader), objects, thumbnail.DefaultLimits()), objects
}

func draft(name string) thumbnail.Draft {
	return thumbnail.Draft{Name: name, Request: "  네온 글씨를 얹어 줘  ", Words: thumbnail.WordsTitle}
}

// addExample hands the service one finished example the way a run would.
func addExample(t *testing.T, s *thumbnail.Service, userID, templateID, id string) thumbnail.Example {
	t.Helper()
	before, after := thumbnail.ExampleKeys(userID, id, ".JPG")
	e, err := s.AddExample(context.Background(), userID, templateID, thumbnail.Example{ID: id, BeforeKey: before, AfterKey: after, Words: "맛집"})
	if err != nil {
		t.Fatalf("add example: %v", err)
	}
	return e
}

func TestCreateTrimsAndValidatesEveryField(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	got, err := s.Create(ctx, "alice", thumbnail.Draft{Name: "  네온  ", Request: "  글씨  ", Words: thumbnail.WordsCustom, CustomWords: "  오늘의 맛집 "})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if got.Name != "네온" || got.Request != "글씨" || got.CustomWords != "오늘의 맛집" {
		t.Fatalf("stored %+v, want trimmed fields", got)
	}
	limits := thumbnail.DefaultLimits()
	var tooLong *thumbnail.FieldTooLongError
	for name, tc := range map[string]struct {
		in   thumbnail.Draft
		want error
	}{
		"blank name":    {thumbnail.Draft{Name: "   ", Request: "r", Words: thumbnail.WordsNone}, thumbnail.ErrNameRequired},
		"blank request": {thumbnail.Draft{Name: "n", Request: "\n", Words: thumbnail.WordsNone}, thumbnail.ErrRequestRequired},
		"no words":      {thumbnail.Draft{Name: "n", Request: "r"}, thumbnail.ErrWordsInvalid},
		"unknown words": {thumbnail.Draft{Name: "n", Request: "r", Words: "poem"}, thumbnail.ErrWordsInvalid},
		"duplicate":     {thumbnail.Draft{Name: " 네온 ", Request: "r", Words: thumbnail.WordsNone}, thumbnail.ErrNameTaken},
	} {
		if _, err := s.Create(ctx, "alice", tc.in); !errors.Is(err, tc.want) {
			t.Errorf("%s: err = %v, want %v", name, err, tc.want)
		}
	}
	// The ceilings count Unicode scalar values and accept exactly the limit.
	if _, err := s.Create(ctx, "alice", thumbnail.Draft{Name: strings.Repeat("가", limits.NameMaxChars), Request: strings.Repeat("나", limits.RequestMaxChars), Words: thumbnail.WordsNone}); err != nil {
		t.Fatalf("at the limits: %v", err)
	}
	for field, in := range map[string]thumbnail.Draft{
		thumbnail.FieldName:        {Name: strings.Repeat("가", limits.NameMaxChars+1), Request: "r", Words: thumbnail.WordsNone},
		thumbnail.FieldRequest:     {Name: "x1", Request: strings.Repeat("나", limits.RequestMaxChars+1), Words: thumbnail.WordsNone},
		thumbnail.FieldCustomWords: {Name: "x2", Request: "r", Words: thumbnail.WordsCustom, CustomWords: strings.Repeat("다", limits.CustomWordsMaxChars+1)},
	} {
		if _, err := s.Create(ctx, "alice", in); !errors.As(err, &tooLong) || tooLong.Field != field {
			t.Errorf("%s too long: err = %v", field, err)
		}
	}
}

// The name is unique per account, not globally.
func TestNameIsUniquePerAccount(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	if _, err := s.Create(ctx, "alice", draft("같은 이름")); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Create(ctx, "bob", draft("같은 이름")); err != nil {
		t.Fatalf("another account may reuse a name: %v", err)
	}
	other, err := s.Create(ctx, "alice", draft("다른 이름"))
	if err != nil {
		t.Fatal(err)
	}
	renamed := "같은 이름"
	if _, err := s.Update(ctx, "alice", other.ID, thumbnail.Patch{Name: &renamed}); !errors.Is(err, thumbnail.ErrNameTaken) {
		t.Fatalf("rename onto a held name: err = %v", err)
	}
}

// TMPL-3: a foreign id is NotFound exactly like an unknown one, on every operation.
func TestForeignTemplateIsNotFoundOnEveryOperation(t *testing.T) {
	s, objects := newService(t)
	ctx := context.Background()
	mine, err := s.Create(ctx, "alice", draft("내 것"))
	if err != nil {
		t.Fatal(err)
	}
	example := addExample(t, s, "alice", mine.ID, "ex1")
	name := "탈취"
	for label, id := range map[string]string{"foreign": mine.ID, "unknown": "no-such-id"} {
		if _, err := s.Get(ctx, "bob", id); !errors.Is(err, thumbnail.ErrNotFound) {
			t.Errorf("%s get: %v", label, err)
		}
		if _, err := s.Update(ctx, "bob", id, thumbnail.Patch{Name: &name}); !errors.Is(err, thumbnail.ErrNotFound) {
			t.Errorf("%s update: %v", label, err)
		}
		if _, err := s.RemoveExample(ctx, "bob", id, example.ID); !errors.Is(err, thumbnail.ErrNotFound) {
			t.Errorf("%s remove example: %v", label, err)
		}
		if err := s.Delete(ctx, "bob", id); !errors.Is(err, thumbnail.ErrNotFound) {
			t.Errorf("%s delete: %v", label, err)
		}
		before, after := thumbnail.ExampleKeys("bob", "bx", "jpg")
		if _, err := s.AddExample(ctx, "bob", id, thumbnail.Example{ID: "bx", BeforeKey: before, AfterKey: after}); !errors.Is(err, thumbnail.ErrNotFound) {
			t.Errorf("%s add example: %v", label, err)
		}
	}
	if list, err := s.List(ctx, "bob"); err != nil || len(list) != 0 {
		t.Fatalf("bob lists %d templates, err %v; want none", len(list), err)
	}
	if still, err := s.Get(ctx, "alice", mine.ID); err != nil || len(still.Examples) != 1 || still.Name != "내 것" {
		t.Fatalf("alice's template was touched: %+v, %v", still, err)
	}
	if len(objects.deleted) != 0 {
		t.Fatalf("a refused request deleted objects: %v", objects.deleted)
	}
}

func TestUpdateWritesOnlyThePresentFields(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	made, err := s.Create(ctx, "alice", thumbnail.Draft{Name: "원본", Request: "요청", Words: thumbnail.WordsTitle})
	if err != nil {
		t.Fatal(err)
	}
	custom, words := "  직접 쓴 글자  ", thumbnail.WordsCustom
	got, err := s.Update(ctx, "alice", made.ID, thumbnail.Patch{Words: &words, CustomWords: &custom})
	if err != nil {
		t.Fatal(err)
	}
	if got.Name != "원본" || got.Request != "요청" || got.Words != thumbnail.WordsCustom || got.CustomWords != "직접 쓴 글자" {
		t.Fatalf("after update %+v", got)
	}
	blank, bad := "  ", thumbnail.Words("x")
	if _, err := s.Update(ctx, "alice", made.ID, thumbnail.Patch{Name: &blank}); !errors.Is(err, thumbnail.ErrNameRequired) {
		t.Errorf("blank name: %v", err)
	}
	if _, err := s.Update(ctx, "alice", made.ID, thumbnail.Patch{Request: &blank}); !errors.Is(err, thumbnail.ErrRequestRequired) {
		t.Errorf("blank request: %v", err)
	}
	if _, err := s.Update(ctx, "alice", made.ID, thumbnail.Patch{Words: &bad}); !errors.Is(err, thumbnail.ErrWordsInvalid) {
		t.Errorf("bad words: %v", err)
	}
}

// THUMB-4: the latest kept example supplies the frame and is shown first.
func TestExamplesListWithTheLatestFrameFirst(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	made, _ := s.Create(ctx, "alice", draft("순서"))
	for _, id := range []string{"c", "a", "b"} {
		addExample(t, s, "alice", made.ID, id)
	}
	got, err := s.Get(ctx, "alice", made.ID)
	if err != nil {
		t.Fatal(err)
	}
	var order []string
	for _, e := range got.Examples {
		order = append(order, e.ID)
	}
	if !slices.Equal(order, []string{"b", "a", "c"}) {
		t.Fatalf("order = %v, want newest first", order)
	}
	listed, _ := s.List(ctx, "alice")
	if len(listed) != 1 || len(listed[0].Examples) != 3 || listed[0].Examples[0].ID != "b" {
		t.Fatalf("list examples = %+v", listed)
	}
}

// An example's objects must sit under the owner's own prefix.
func TestAddExampleRefusesKeysOutsideTheOwnersPrefix(t *testing.T) {
	s, _ := newService(t)
	ctx := context.Background()
	made, _ := s.Create(ctx, "alice", draft("키"))
	foreignBefore, foreignAfter := thumbnail.ExampleKeys("bob", "ex", "jpg")
	if _, err := s.AddExample(ctx, "alice", made.ID, thumbnail.Example{ID: "ex", BeforeKey: foreignBefore, AfterKey: foreignAfter}); !errors.Is(err, thumbnail.ErrExampleKeys) {
		t.Fatalf("err = %v, want ErrExampleKeys", err)
	}
}

// THUMB-11: removing an example or deleting a template deletes stored objects only when
// nothing else holds them.
func TestObjectsAreDeletedOnlyWhenNothingElseHoldsThem(t *testing.T) {
	ctx := context.Background()
	t.Run("unreferenced objects go", func(t *testing.T) {
		s, objects := newService(t)
		made, _ := s.Create(ctx, "alice", draft("삭제"))
		e := addExample(t, s, "alice", made.ID, "e1")
		got, err := s.RemoveExample(ctx, "alice", made.ID, e.ID)
		if err != nil || len(got.Examples) != 0 {
			t.Fatalf("remove: %+v, %v", got, err)
		}
		if !slices.Equal(objects.deleted, []string{e.BeforeKey, e.AfterKey}) {
			t.Fatalf("deleted %v, want both images", objects.deleted)
		}
		kept := addExample(t, s, "alice", made.ID, "e2")
		if err := s.Delete(ctx, "alice", made.ID); err != nil {
			t.Fatal(err)
		}
		if !slices.Contains(objects.deleted, kept.BeforeKey) || !slices.Contains(objects.deleted, kept.AfterKey) {
			t.Fatalf("deleted %v, want the template's images too", objects.deleted)
		}
		if _, err := s.Get(ctx, "alice", made.ID); !errors.Is(err, thumbnail.ErrNotFound) {
			t.Fatalf("template survived its delete: %v", err)
		}
	})
	t.Run("a referenced object stays", func(t *testing.T) {
		s, objects := newService(t)
		made, _ := s.Create(ctx, "alice", draft("보존"))
		e := addExample(t, s, "alice", made.ID, "e1")
		s = s.WithReferences(heldKeys{e.AfterKey: true})
		if _, err := s.RemoveExample(ctx, "alice", made.ID, e.ID); err != nil {
			t.Fatal(err)
		}
		if !slices.Equal(objects.deleted, []string{e.BeforeKey}) {
			t.Fatalf("deleted %v, want only the unreferenced photo", objects.deleted)
		}
		// The example row is gone either way; only the object was kept.
		if got, _ := s.Get(ctx, "alice", made.ID); len(got.Examples) != 0 {
			t.Fatalf("example row remained: %+v", got.Examples)
		}
	})
	t.Run("a deleted template keeps what a post still shows", func(t *testing.T) {
		s, objects := newService(t)
		made, _ := s.Create(ctx, "alice", draft("글에 쓰인"))
		e := addExample(t, s, "alice", made.ID, "e1")
		s = s.WithReferences(heldKeys{e.BeforeKey: true, e.AfterKey: true})
		if err := s.Delete(ctx, "alice", made.ID); err != nil {
			t.Fatal(err)
		}
		if len(objects.deleted) != 0 {
			t.Fatalf("deleted %v, want nothing", objects.deleted)
		}
	})
}

func TestViewURLSignsAKey(t *testing.T) {
	s, _ := newService(t)
	url, err := s.ViewURL(context.Background(), "thumbnails/examples/alice/e/after.png")
	if err != nil || !strings.HasSuffix(url, "after.png") {
		t.Fatalf("url = %q, err %v", url, err)
	}
}
