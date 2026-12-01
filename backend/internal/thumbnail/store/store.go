// Package store persists the thumbnail context. Generated SQL types stop at this edge.
package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/postpilot/backend/internal/platform/dbtime"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/thumbnail/store/sqlc"
)

type Store struct {
	writer *sql.DB
	write  *sqlc.Queries
	read   *sqlc.Queries
}

func New(writer, reader *sql.DB) *Store {
	return &Store{writer: writer, write: sqlc.New(writer), read: sqlc.New(reader)}
}

func (s *Store) Insert(ctx context.Context, t thumbnail.Template) error {
	err := s.write.InsertThumbnailTemplate(ctx, sqlc.InsertThumbnailTemplateParams{
		ID: t.ID, UserID: t.UserID, Name: t.Name, Request: t.Request, Words: string(t.Words),
		CustomWords: t.CustomWords, CreatedAt: dbtime.Format(t.CreatedAt), UpdatedAt: dbtime.Format(t.UpdatedAt),
	})
	if isUniqueViolation(err) {
		return thumbnail.ErrNameTaken
	}
	if err != nil {
		return fmt.Errorf("insert thumbnail template: %w", err)
	}
	return nil
}

func (s *Store) List(ctx context.Context, userID string) ([]thumbnail.Template, error) {
	rows, err := s.read.ListThumbnailTemplates(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("list thumbnail templates: %w", err)
	}
	examples, err := s.read.ListThumbnailExamples(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("list thumbnail examples: %w", err)
	}
	// One whole-account read of the examples rather than one per template.
	byTemplate := make(map[string][]thumbnail.Example, len(rows))
	for _, row := range examples {
		e, err := toExample(row)
		if err != nil {
			return nil, err
		}
		byTemplate[row.TemplateID] = append(byTemplate[row.TemplateID], e)
	}
	out := make([]thumbnail.Template, 0, len(rows))
	for _, row := range rows {
		t, err := toTemplate(row)
		if err != nil {
			return nil, err
		}
		t.Examples = byTemplate[row.ID]
		out = append(out, t)
	}
	return out, nil
}

func (s *Store) Get(ctx context.Context, userID, id string) (thumbnail.Template, error) {
	return loadOne(ctx, s.read, userID, id)
}

// Update applies only the present parts of the patch, each as its own statement, in one
// transaction, so an edit that carried no request never names the request column at all.
func (s *Store) Update(ctx context.Context, userID, id string, patch thumbnail.Patch, updatedAt time.Time) (thumbnail.Template, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return thumbnail.Template{}, fmt.Errorf("begin update thumbnail template: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	stamp := dbtime.Format(updatedAt)

	// The row is read first so an unknown or foreign id is NotFound even for an empty patch.
	if _, err := q.GetThumbnailTemplate(ctx, sqlc.GetThumbnailTemplateParams{ID: id, UserID: userID}); err != nil {
		return thumbnail.Template{}, notFound(err, "select thumbnail template")
	}
	if patch.Name != nil {
		if err := applied(q.UpdateThumbnailTemplateName(ctx, sqlc.UpdateThumbnailTemplateNameParams{Name: *patch.Name, UpdatedAt: stamp, ID: id, UserID: userID})); err != nil {
			return thumbnail.Template{}, err
		}
	}
	if patch.Request != nil {
		if err := applied(q.UpdateThumbnailTemplateRequest(ctx, sqlc.UpdateThumbnailTemplateRequestParams{Request: *patch.Request, UpdatedAt: stamp, ID: id, UserID: userID})); err != nil {
			return thumbnail.Template{}, err
		}
	}
	if patch.Words != nil {
		if err := applied(q.UpdateThumbnailTemplateWords(ctx, sqlc.UpdateThumbnailTemplateWordsParams{Words: string(*patch.Words), UpdatedAt: stamp, ID: id, UserID: userID})); err != nil {
			return thumbnail.Template{}, err
		}
	}
	if patch.CustomWords != nil {
		if err := applied(q.UpdateThumbnailTemplateCustomWords(ctx, sqlc.UpdateThumbnailTemplateCustomWordsParams{CustomWords: *patch.CustomWords, UpdatedAt: stamp, ID: id, UserID: userID})); err != nil {
			return thumbnail.Template{}, err
		}
	}
	stored, err := loadOne(ctx, q, userID, id)
	if err != nil {
		return thumbnail.Template{}, err
	}
	if err := tx.Commit(); err != nil {
		return thumbnail.Template{}, fmt.Errorf("commit update thumbnail template: %w", err)
	}
	return stored, nil
}

// Delete reads the example keys and removes the template in one transaction; the examples
// go with it through the composite foreign key.
func (s *Store) Delete(ctx context.Context, userID, id string) ([]string, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin delete thumbnail template: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	rows, err := q.ListThumbnailExamplesOf(ctx, sqlc.ListThumbnailExamplesOfParams{TemplateID: id, UserID: userID})
	if err != nil {
		return nil, fmt.Errorf("list thumbnail examples: %w", err)
	}
	removed, err := q.DeleteThumbnailTemplate(ctx, sqlc.DeleteThumbnailTemplateParams{ID: id, UserID: userID})
	if err != nil {
		return nil, fmt.Errorf("delete thumbnail template: %w", err)
	}
	if removed == 0 {
		return nil, thumbnail.ErrNotFound
	}
	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit delete thumbnail template: %w", err)
	}
	return keysOf(rows), nil
}

func (s *Store) AddExample(ctx context.Context, userID, templateID string, e thumbnail.Example) (thumbnail.Example, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return thumbnail.Example{}, fmt.Errorf("begin add thumbnail example: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	if _, err := q.GetThumbnailTemplate(ctx, sqlc.GetThumbnailTemplateParams{ID: templateID, UserID: userID}); err != nil {
		return thumbnail.Example{}, notFound(err, "select thumbnail template")
	}
	next, err := q.NextThumbnailExamplePosition(ctx, sqlc.NextThumbnailExamplePositionParams{TemplateID: templateID, UserID: userID})
	if err != nil {
		return thumbnail.Example{}, fmt.Errorf("next thumbnail example position: %w", err)
	}
	e.Position = int(next)
	if err := q.InsertThumbnailExample(ctx, sqlc.InsertThumbnailExampleParams{
		ID: e.ID, TemplateID: templateID, UserID: userID, BeforeKey: e.BeforeKey, AfterKey: e.AfterKey,
		Words: e.Words, Position: next, CreatedAt: dbtime.Format(e.CreatedAt),
	}); err != nil {
		return thumbnail.Example{}, fmt.Errorf("insert thumbnail example: %w", err)
	}
	if err := applied(q.TouchThumbnailTemplate(ctx, sqlc.TouchThumbnailTemplateParams{UpdatedAt: dbtime.Format(e.CreatedAt), ID: templateID, UserID: userID})); err != nil {
		return thumbnail.Example{}, err
	}
	if err := tx.Commit(); err != nil {
		return thumbnail.Example{}, fmt.Errorf("commit add thumbnail example: %w", err)
	}
	return e, nil
}

func (s *Store) RemoveExample(ctx context.Context, userID, templateID, exampleID string) ([]string, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return nil, fmt.Errorf("begin remove thumbnail example: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	row, err := q.GetThumbnailExample(ctx, sqlc.GetThumbnailExampleParams{ID: exampleID, TemplateID: templateID, UserID: userID})
	if err != nil {
		return nil, notFound(err, "select thumbnail example")
	}
	if err := applied(q.DeleteThumbnailExample(ctx, sqlc.DeleteThumbnailExampleParams{ID: exampleID, TemplateID: templateID, UserID: userID})); err != nil {
		return nil, err
	}
	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit remove thumbnail example: %w", err)
	}
	return keysOf([]sqlc.ThumbnailExample{row}), nil
}

func loadOne(ctx context.Context, q *sqlc.Queries, userID, id string) (thumbnail.Template, error) {
	row, err := q.GetThumbnailTemplate(ctx, sqlc.GetThumbnailTemplateParams{ID: id, UserID: userID})
	if err != nil {
		return thumbnail.Template{}, notFound(err, "select thumbnail template")
	}
	t, err := toTemplate(row)
	if err != nil {
		return thumbnail.Template{}, err
	}
	examples, err := q.ListThumbnailExamplesOf(ctx, sqlc.ListThumbnailExamplesOfParams{TemplateID: id, UserID: userID})
	if err != nil {
		return thumbnail.Template{}, fmt.Errorf("list thumbnail examples: %w", err)
	}
	for _, row := range examples {
		e, err := toExample(row)
		if err != nil {
			return thumbnail.Template{}, err
		}
		t.Examples = append(t.Examples, e)
	}
	return t, nil
}

func toTemplate(row sqlc.ThumbnailTemplate) (thumbnail.Template, error) {
	created, err := dbtime.Parse(row.CreatedAt)
	if err != nil {
		return thumbnail.Template{}, fmt.Errorf("thumbnail template %s created_at: %w", row.ID, err)
	}
	updated, err := dbtime.Parse(row.UpdatedAt)
	if err != nil {
		return thumbnail.Template{}, fmt.Errorf("thumbnail template %s updated_at: %w", row.ID, err)
	}
	return thumbnail.Template{
		ID: row.ID, UserID: row.UserID, Name: row.Name, Request: row.Request,
		Words: thumbnail.Words(row.Words), CustomWords: row.CustomWords, CreatedAt: created, UpdatedAt: updated,
	}, nil
}

func toExample(row sqlc.ThumbnailExample) (thumbnail.Example, error) {
	created, err := dbtime.Parse(row.CreatedAt)
	if err != nil {
		return thumbnail.Example{}, fmt.Errorf("thumbnail example %s created_at: %w", row.ID, err)
	}
	return thumbnail.Example{
		ID: row.ID, TemplateID: row.TemplateID, UserID: row.UserID, BeforeKey: row.BeforeKey,
		AfterKey: row.AfterKey, Words: row.Words, Position: int(row.Position), CreatedAt: created,
	}, nil
}

func keysOf(rows []sqlc.ThumbnailExample) []string {
	keys := make([]string, 0, 2*len(rows))
	for _, row := range rows {
		keys = append(keys, row.BeforeKey, row.AfterKey)
	}
	return keys
}

// applied turns a statement that touched no row into NotFound.
func applied(rows int64, err error) error {
	if err != nil {
		if isUniqueViolation(err) {
			return thumbnail.ErrNameTaken
		}
		return fmt.Errorf("update thumbnail: %w", err)
	}
	if rows == 0 {
		return thumbnail.ErrNotFound
	}
	return nil
}

func notFound(err error, op string) error {
	if errors.Is(err, sql.ErrNoRows) {
		return thumbnail.ErrNotFound
	}
	return fmt.Errorf("%s: %w", op, err)
}

func isUniqueViolation(err error) bool {
	return err != nil && strings.Contains(strings.ToUpper(err.Error()), "UNIQUE CONSTRAINT FAILED")
}
