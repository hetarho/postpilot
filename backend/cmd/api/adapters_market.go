package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"log/slog"
	"mime"
	"path"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/postpilot/backend/internal/market"
	"github.com/postpilot/backend/internal/platform/ids"
	"github.com/postpilot/backend/internal/storage"
	"github.com/postpilot/backend/internal/template"
	"github.com/postpilot/backend/internal/thumbnail"
)

// marketStructures reads the sharer's own post templates for a 글 구조 share and checks the
// check's public copy with the template context's own field ceilings and grammar.
type marketStructures struct{ templates *template.Service }

func (a marketStructures) Structure(ctx context.Context, userID, id string) (market.StructureSource, error) {
	templates, err := a.templates.List(ctx, userID)
	if err != nil {
		return market.StructureSource{}, err
	}
	for _, t := range templates {
		if t.ID == id {
			return market.StructureSource{Name: t.Name}, nil
		}
	}
	return market.StructureSource{}, market.ErrSourceNotFound
}

// Validate applies TMPL-6's ceilings and TMPL-20's parse to the public copy as sent; the copy
// is stored byte for byte, so it is measured untrimmed.
func (a marketStructures) Validate(titleArea, body string) error {
	limits := a.templates.Limits()
	if chars := utf8.RuneCountInString(body); chars > limits.BodyMaxChars {
		return &market.FieldTooLongError{Field: "body", Chars: chars, Max: limits.BodyMaxChars}
	}
	if chars := utf8.RuneCountInString(titleArea); chars > limits.TitleAreaMaxChars {
		return &market.FieldTooLongError{Field: "title_area", Chars: chars, Max: limits.TitleAreaMaxChars}
	}
	title, nodes, err := template.ParseTemplate(titleArea, body, template.ParseOptions{PhotoRowMax: limits.PhotoRowMax, AskMaxPerBody: limits.AskMaxPerBody})
	var parseErr *template.ParseError
	if errors.As(err, &parseErr) {
		return &market.ParseError{Line: parseErr.Line, Reason: parseErr.Reason, Area: parseErr.Area}
	}
	if err != nil {
		return err
	}
	for _, ask := range append(template.Asks(title), template.Asks(nodes)...) {
		if chars := utf8.RuneCountInString(template.Decode(ask.Label)); chars > limits.AskLabelMaxChars {
			return &market.FieldTooLongError{Field: "ask_label", Chars: chars, Max: limits.AskLabelMaxChars}
		}
	}
	return nil
}

// marketThumbnails reads the sharer's own thumbnail templates for a 썸네일 템플릿 share.
type marketThumbnails struct{ thumbnails *thumbnail.Service }

func (a marketThumbnails) Thumbnail(ctx context.Context, userID, id string) (market.ThumbnailSource, error) {
	t, err := a.thumbnails.Get(ctx, userID, id)
	if errors.Is(err, thumbnail.ErrNotFound) {
		return market.ThumbnailSource{}, market.ErrSourceNotFound
	}
	if err != nil {
		return market.ThumbnailSource{}, err
	}
	source := market.ThumbnailSource{Name: t.Name, Request: t.Request, Words: string(t.Words), CustomWords: t.CustomWords}
	for _, e := range t.Examples {
		source.Examples = append(source.Examples, market.SourceExample{ID: e.ID, BeforeKey: e.BeforeKey, AfterKey: e.AfterKey, Words: e.Words})
	}
	return source, nil
}

// marketObjectMaxBytes bounds one copied example image; an example is a phone photo already
// reduced in the browser and a square result.
const marketObjectMaxBytes = 25 << 20

// marketObjects copies an example's images into the listing's own objects, so a listing never
// references an object of the sharer's account (MARKET-3).
type marketObjects struct{ bucket *storage.Bucket }

func (a marketObjects) Copy(ctx context.Context, srcKey, dstKey string) error {
	var buf bytes.Buffer
	n, err := a.bucket.Download(ctx, srcKey, &buf, marketObjectMaxBytes)
	if err != nil {
		return fmt.Errorf("read %s: %w", srcKey, err)
	}
	contentType := mime.TypeByExtension(strings.ToLower(path.Ext(dstKey)))
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	return a.bucket.Upload(ctx, dstKey, bytes.NewReader(buf.Bytes()), n, contentType)
}

func (a marketObjects) Delete(ctx context.Context, key string) error {
	return a.bucket.Delete(ctx, key)
}

func (a marketObjects) PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error) {
	return a.bucket.PresignGet(ctx, key, ttl)
}

// marketImporter makes the importer's own copy of a listing through the owning contexts' own
// creates, so every rule of an owner-scoped item (TMPL-3, THUMB-4) applies to the copy.
type marketImporter struct {
	templates  *template.Service
	thumbnails *thumbnail.Service
	objects    objectCopier
}

// objectCopier is the storage the importer copies an example's images through.
type objectCopier interface {
	Copy(ctx context.Context, srcKey, dstKey string) error
	Delete(ctx context.Context, key string) error
}

func (a marketImporter) NameMaxChars(kind market.Kind) int {
	if kind == market.KindStructure {
		return a.templates.Limits().NameMaxChars
	}
	return a.thumbnails.Limits().NameMaxChars
}

func (a marketImporter) ImportStructure(ctx context.Context, userID string, c market.StructureCopy) (string, error) {
	created, err := a.templates.Create(ctx, userID, template.Authored{Name: c.Name, Body: c.Body, TitleArea: c.TitleArea})
	if err != nil {
		return "", marketStructureError(err)
	}
	return created.ID, nil
}

// marketStructureError puts the template context's refusals of a copy onto the market's own.
func marketStructureError(err error) error {
	var parseErr *template.ParseError
	var tooLong *template.FieldTooLongError
	switch {
	case errors.Is(err, template.ErrDuplicateName):
		return market.ErrNameTaken
	case errors.Is(err, template.ErrTooMany):
		return market.ErrLimitReached
	case errors.As(err, &parseErr):
		return &market.ParseError{Line: parseErr.Line, Reason: parseErr.Reason, Area: parseErr.Area}
	case errors.As(err, &tooLong):
		return &market.FieldTooLongError{Field: tooLong.Field, Chars: tooLong.Chars, Max: tooLong.Max}
	}
	return err
}

// ImportThumbnail creates the template, then copies each example's two objects under the
// importer's own example prefix and attaches it. A failure removes the template, which
// releases the examples already attached.
func (a marketImporter) ImportThumbnail(ctx context.Context, userID string, c market.ThumbnailCopy) (string, error) {
	created, err := a.thumbnails.Create(ctx, userID, thumbnail.Draft{Name: c.Name, Request: c.Request, Words: thumbnail.Words(c.Words), CustomWords: c.CustomWords})
	if errors.Is(err, thumbnail.ErrNameTaken) {
		return "", market.ErrNameTaken
	}
	if err != nil {
		return "", err
	}
	if err := a.copyExamples(ctx, userID, created.ID, c.Examples); err != nil {
		if cleanup := a.thumbnails.Delete(ctx, userID, created.ID); cleanup != nil {
			slog.Warn("market: could not remove the unfinished copy of a thumbnail template", "template", created.ID, "err", cleanup)
		}
		return "", err
	}
	return created.ID, nil
}

func (a marketImporter) copyExamples(ctx context.Context, userID, templateID string, examples []market.Example) error {
	// Adding an example makes it the cover. Add the listing's cover last to preserve its frame.
	for _, e := range slices.Backward(examples) {
		id, err := ids.NewHex128()
		if err != nil {
			return fmt.Errorf("new example id: %w", err)
		}
		before, after := thumbnail.ExampleKeys(userID, id, path.Ext(e.BeforeKey))
		for _, pair := range [][2]string{{e.BeforeKey, before}, {e.AfterKey, after}} {
			if err := a.objects.Copy(ctx, pair[0], pair[1]); err != nil {
				discardMarketObjects(ctx, a.objects, before, after)
				return fmt.Errorf("copy listing example: %w", err)
			}
		}
		if _, err := a.thumbnails.AddExample(ctx, userID, templateID, thumbnail.Example{ID: id, BeforeKey: before, AfterKey: after, Words: e.Words}); err != nil {
			discardMarketObjects(ctx, a.objects, before, after)
			return err
		}
	}
	return nil
}

// discardMarketObjects removes copies that no example row holds; a failure leaves an orphan
// object and is logged.
func discardMarketObjects(ctx context.Context, objects objectCopier, keys ...string) {
	for _, key := range keys {
		if err := objects.Delete(ctx, key); err != nil {
			slog.Warn("market: could not delete an unattached example copy", "key", key, "err", err)
		}
	}
}
