package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"mime"
	"path"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/postpilot/backend/internal/market"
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
