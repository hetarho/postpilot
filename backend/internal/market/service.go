package market

import (
	"context"
	"fmt"
	"log/slog"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/postpilot/backend/internal/platform/ids"
)

type Service struct {
	store      Store
	structures Structures
	thumbnails Thumbnails
	objects    Objects
	marks      ViewerMarks
	now        func() time.Time
	newID      func() string
}

// NewService takes every collaborator it needs. ViewerMarks is the one optional behaviour:
// absent, no viewer has hidden anything (see WithViewerMarks).
func NewService(store Store, structures Structures, thumbnails Thumbnails, objects Objects) *Service {
	return &Service{store: store, structures: structures, thumbnails: thumbnails, objects: objects, marks: noMarks{}, now: time.Now, newID: newID}
}

// WithViewerMarks sets who hid or reported which listing; the marks task supplies it.
func (s *Service) WithViewerMarks(m ViewerMarks) *Service {
	if m != nil {
		s.marks = m
	}
	return s
}

// ShareListing publishes a snapshot of one of the caller's own items (MARKET-3 →MARKET-5).
// The snapshot is taken here: a 글 구조 stores the check's public copy as sent once it parses,
// a 썸네일 템플릿 its request, word choice and the kept examples with their objects copied
// under the listing's prefix. Nothing later reads the source again.
func (s *Service) ShareListing(ctx context.Context, userID string, sh Share) (Listing, error) {
	if !sh.Kind.Valid() {
		return Listing{}, &InvalidError{Field: FieldKind}
	}
	if !sh.Category.Valid() {
		return Listing{}, &InvalidError{Field: FieldCategory}
	}
	if strings.TrimSpace(sh.SourceID) == "" {
		return Listing{}, ErrSourceNotFound
	}
	l := Listing{ID: s.newID(), Kind: sh.Kind, Category: sh.Category, SharedAt: s.now().UTC()}
	switch sh.Kind {
	case KindStructure:
		source, err := s.structures.Structure(ctx, userID, sh.SourceID)
		if err != nil {
			return Listing{}, err
		}
		if strings.TrimSpace(sh.Body) == "" {
			return Listing{}, &InvalidError{Field: FieldBody}
		}
		if err := s.structures.Validate(sh.TitleArea, sh.Body); err != nil {
			return Listing{}, err
		}
		l.Name, l.Body, l.TitleArea = source.Name, sh.Body, sh.TitleArea
		return s.store.Insert(ctx, userID, l)
	default:
		source, err := s.thumbnails.Thumbnail(ctx, userID, sh.SourceID)
		if err != nil {
			return Listing{}, err
		}
		kept, err := keptExamples(source.Examples, sh.KeptExampleIDs)
		if err != nil {
			return Listing{}, err
		}
		l.Name, l.Request, l.Words, l.CustomWords = source.Name, source.Request, source.Words, source.CustomWords
		copied := make([]string, 0, 2*len(kept))
		for i, e := range kept {
			before, after := exampleKeys(l.ID, i+1, e)
			for _, pair := range [][2]string{{e.BeforeKey, before}, {e.AfterKey, after}} {
				if err := s.objects.Copy(ctx, pair[0], pair[1]); err != nil {
					s.discard(ctx, copied)
					return Listing{}, fmt.Errorf("copy listing example: %w", err)
				}
				copied = append(copied, pair[1])
			}
			l.Examples = append(l.Examples, Example{Position: i + 1, BeforeKey: before, AfterKey: after, Words: e.Words})
		}
		stored, err := s.store.Insert(ctx, userID, l)
		if err != nil {
			s.discard(ctx, copied)
			return Listing{}, err
		}
		return stored, nil
	}
}

// ListListings returns the listings the filter selects, newest first, leaving out those the
// viewer hid or reported (MARKET-9 →MARKET-11).
func (s *Service) ListListings(ctx context.Context, viewerID string, f Filter) ([]Listing, error) {
	if f.Kind != "" && !f.Kind.Valid() {
		return nil, &InvalidError{Field: FieldKind}
	}
	if f.Category != "" && !f.Category.Valid() {
		return nil, &InvalidError{Field: FieldCategory}
	}
	f.Query = strings.TrimSpace(f.Query)
	listings, err := s.store.List(ctx, f)
	if err != nil {
		return nil, err
	}
	hidden, err := s.marks.Hidden(ctx, viewerID)
	if err != nil {
		return nil, fmt.Errorf("read hidden listings: %w", err)
	}
	if len(hidden) == 0 {
		return listings, nil
	}
	out := listings[:0]
	for _, l := range listings {
		if !hidden[l.ID] {
			out = append(out, l)
		}
	}
	return out, nil
}

func (s *Service) GetListing(ctx context.Context, id string) (Listing, error) {
	if strings.TrimSpace(id) == "" {
		return Listing{}, ErrNotFound
	}
	return s.store.Get(ctx, id)
}

// ViewURL signs a short-lived read URL for one of a listing's images.
func (s *Service) ViewURL(ctx context.Context, key string) (string, error) {
	return s.objects.PresignGet(ctx, key, ViewURLTTL)
}

// keptExamples resolves the kept ids against the source's examples, in the source's order. An
// id that is not one of them is refused rather than skipped: the check showed the sharer a
// set, and publishing a different one would not be what they confirmed.
func keptExamples(examples []SourceExample, keptIDs []string) ([]SourceExample, error) {
	keep := make(map[string]bool, len(keptIDs))
	for _, id := range keptIDs {
		keep[id] = true
	}
	kept := make([]SourceExample, 0, len(keptIDs))
	for _, e := range examples {
		if keep[e.ID] {
			kept = append(kept, e)
			delete(keep, e.ID)
		}
	}
	if len(keep) > 0 {
		return nil, &InvalidError{Field: FieldExamples}
	}
	return kept, nil
}

// exampleKeys names a kept example's copies: `market/<listing>/<position>-before.<ext>` and
// `-after.<ext>`, each keeping its source's extension.
func exampleKeys(listingID string, position int, e SourceExample) (before, after string) {
	prefix := ListingPrefix(listingID) + strconv.Itoa(position)
	return prefix + "-before" + path.Ext(e.BeforeKey), prefix + "-after" + path.Ext(e.AfterKey)
}

// discard removes copies of a share that did not complete; a failure leaves an orphan object
// under the listing's prefix rather than a listing, and is logged.
func (s *Service) discard(ctx context.Context, keys []string) {
	for _, key := range keys {
		if err := s.objects.Delete(ctx, key); err != nil {
			slog.Warn("market: could not delete the copy of an unfinished share", "key", key, "err", err)
		}
	}
}

func newID() string {
	id, err := ids.NewHex128()
	if err != nil {
		panic(fmt.Sprintf("market: cannot read random bytes for an id: %v", err))
	}
	return id
}
