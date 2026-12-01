package market

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"path"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/postpilot/backend/internal/platform/ids"
)

type Service struct {
	store      Store
	structures Structures
	thumbnails Thumbnails
	objects    Objects
	importer   Importer
	now        func() time.Time
	newID      func() string
}

// NewService takes every collaborator it needs.
func NewService(store Store, structures Structures, thumbnails Thumbnails, objects Objects, importer Importer) *Service {
	return &Service{store: store, structures: structures, thumbnails: thumbnails, objects: objects, importer: importer, now: time.Now, newID: newID}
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
// viewer hid or reported and marking those they kept (MARKET-9 →MARKET-11).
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
	marks, err := s.store.Marks(ctx, viewerID)
	if err != nil {
		return nil, fmt.Errorf("read viewer marks: %w", err)
	}
	out := listings[:0]
	for _, l := range listings {
		l.Kept = marks.Kept[l.ID]
		if marks.Hidden[l.ID] || (f.KeptOnly && !l.Kept) {
			continue
		}
		out = append(out, l)
	}
	return out, nil
}

// GetListing reads one listing, hidden or not, with the viewer's own kept mark.
func (s *Service) GetListing(ctx context.Context, viewerID, id string) (Listing, error) {
	if strings.TrimSpace(id) == "" {
		return Listing{}, ErrNotFound
	}
	l, err := s.store.Get(ctx, id)
	if err != nil {
		return Listing{}, err
	}
	marks, err := s.store.Marks(ctx, viewerID)
	if err != nil {
		return Listing{}, fmt.Errorf("read viewer marks: %w", err)
	}
	l.Kept = marks.Kept[l.ID]
	return l, nil
}

// ImportListing makes the viewer's own private copy of a listing (MARKET-7): a post template
// with each marked empty place filled in order or left out, or a thumbnail template with its
// examples' objects copied. The copy shares nothing with the listing or the sharer's item, a
// name the viewer already holds gets the next free numeric suffix, the listing's import count
// rises once per importer and no credit moves (MARKET-6).
func (s *Service) ImportListing(ctx context.Context, userID, listingID string, blankTexts []string) (Imported, error) {
	l, err := s.GetListing(ctx, userID, listingID)
	if err != nil {
		return Imported{}, err
	}
	imported := Imported{Kind: l.Kind}
	for attempt := 1; attempt <= maxNameAttempts; attempt++ {
		name := numberedName(l.Name, attempt, s.importer.NameMaxChars(l.Kind))
		if l.Kind == KindStructure {
			imported.ID, err = s.importer.ImportStructure(ctx, userID, StructureCopy{
				Name: name, TitleArea: strings.ReplaceAll(l.TitleArea, BlankText, ""), Body: FillBlanks(l.Body, blankTexts),
			})
		} else {
			imported.ID, err = s.importer.ImportThumbnail(ctx, userID, ThumbnailCopy{
				Name: name, Request: l.Request, Words: l.Words, CustomWords: l.CustomWords, Examples: l.Examples,
			})
		}
		if errors.Is(err, ErrNameTaken) {
			continue
		}
		if err != nil {
			return Imported{}, err
		}
		imported.Name = name
		// The copy exists and is the importer's; a count that cannot be raised is logged, not
		// reported as a failed import.
		if err := s.store.RecordImport(ctx, l.ID, userID, s.now().UTC()); err != nil {
			slog.Warn("market: could not record an import", "listing", l.ID, "err", err)
		}
		return imported, nil
	}
	return Imported{}, ErrNoFreeName
}

// KeepListing puts the listing in the viewer's 담아 둠 list, UnkeepListing takes it out.
func (s *Service) KeepListing(ctx context.Context, userID, listingID string, kept bool) error {
	if err := s.exists(ctx, listingID); err != nil {
		return err
	}
	return s.store.SetKept(ctx, listingID, userID, kept)
}

// HideListing leaves the listing out of the viewer's browse list, UnhideListing puts it back.
// A listing the viewer reported stays hidden.
func (s *Service) HideListing(ctx context.Context, userID, listingID string, hidden bool) error {
	if err := s.exists(ctx, listingID); err != nil {
		return err
	}
	return s.store.SetHidden(ctx, listingID, userID, hidden)
}

// ReportListing stores the reason for a later operator flow and hides the listing for the
// reporter (MARKET-11); what an operator then does stays open (MARKET-13).
func (s *Service) ReportListing(ctx context.Context, userID, listingID, reason string) error {
	reason = strings.TrimSpace(reason)
	if reason == "" || utf8.RuneCountInString(reason) > ReportReasonMaxChars {
		return &InvalidError{Field: FieldReason}
	}
	if err := s.exists(ctx, listingID); err != nil {
		return err
	}
	return s.store.Report(ctx, listingID, userID, reason, s.now().UTC())
}

func (s *Service) exists(ctx context.Context, listingID string) error {
	if strings.TrimSpace(listingID) == "" {
		return ErrNotFound
	}
	_, err := s.store.Get(ctx, listingID)
	return err
}

// numberedName is the name for the nth attempt: the name itself, then ` 2`, ` 3`, …, the name
// cut short so the suffix still fits within max characters.
func numberedName(name string, attempt, max int) string {
	if attempt == 1 {
		return name
	}
	suffix := " " + strconv.Itoa(attempt)
	runes := []rune(name)
	if room := max - utf8.RuneCountInString(suffix); len(runes) > room {
		runes = runes[:room]
	}
	return strings.TrimRight(string(runes), " ") + suffix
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
