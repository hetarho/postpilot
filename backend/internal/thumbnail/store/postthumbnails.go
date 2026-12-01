package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/postpilot/backend/internal/platform/dbtime"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/thumbnail/store/sqlc"
)

// UpsertPostThumbnail replaces the post's record in one transaction and returns the key the
// replaced record held, so the caller can free that object once nothing names it.
func (s *Store) UpsertPostThumbnail(ctx context.Context, r thumbnail.PostThumbnailRecord) (string, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return "", fmt.Errorf("begin set post thumbnail: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	previous := ""
	switch row, err := q.GetPostThumbnail(ctx, sqlc.GetPostThumbnailParams{PostSlug: r.PostSlug, UserID: r.UserID}); {
	case err == nil:
		previous = row.ImageKey
	case !errors.Is(err, sql.ErrNoRows):
		return "", fmt.Errorf("read post thumbnail: %w", err)
	}
	if err := q.UpsertPostThumbnail(ctx, sqlc.UpsertPostThumbnailParams{
		PostSlug: r.PostSlug, UserID: r.UserID, ImageKey: r.ImageKey,
		TemplateID: sql.NullString{String: r.TemplateID, Valid: r.TemplateID != ""},
		Words:      r.Words, ConfirmedAt: dbtime.Format(r.ConfirmedAt),
	}); err != nil {
		return "", fmt.Errorf("upsert post thumbnail: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return "", fmt.Errorf("commit set post thumbnail: %w", err)
	}
	return previous, nil
}

func (s *Store) GetPostThumbnail(ctx context.Context, userID, slug string) (thumbnail.PostThumbnailRecord, error) {
	row, err := s.read.GetPostThumbnail(ctx, sqlc.GetPostThumbnailParams{PostSlug: slug, UserID: userID})
	if errors.Is(err, sql.ErrNoRows) {
		return thumbnail.PostThumbnailRecord{}, thumbnail.ErrPostThumbnailNotFound
	}
	if err != nil {
		return thumbnail.PostThumbnailRecord{}, fmt.Errorf("read post thumbnail: %w", err)
	}
	confirmed, err := dbtime.Parse(row.ConfirmedAt)
	if err != nil {
		return thumbnail.PostThumbnailRecord{}, fmt.Errorf("post thumbnail %s confirmed_at: %w", row.PostSlug, err)
	}
	return thumbnail.PostThumbnailRecord{
		PostSlug: row.PostSlug, UserID: row.UserID, ImageKey: row.ImageKey,
		TemplateID: row.TemplateID.String, Words: row.Words, ConfirmedAt: confirmed,
	}, nil
}

// DeletePostThumbnail reads the key and removes the record in one transaction.
func (s *Store) DeletePostThumbnail(ctx context.Context, userID, slug string) (string, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return "", fmt.Errorf("begin clear post thumbnail: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	row, err := q.GetPostThumbnail(ctx, sqlc.GetPostThumbnailParams{PostSlug: slug, UserID: userID})
	if errors.Is(err, sql.ErrNoRows) {
		return "", thumbnail.ErrPostThumbnailNotFound
	}
	if err != nil {
		return "", fmt.Errorf("read post thumbnail: %w", err)
	}
	if _, err := q.DeletePostThumbnail(ctx, sqlc.DeletePostThumbnailParams{PostSlug: slug, UserID: userID}); err != nil {
		return "", fmt.Errorf("delete post thumbnail: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return "", fmt.Errorf("commit clear post thumbnail: %w", err)
	}
	return row.ImageKey, nil
}

func (s *Store) PostThumbnailKeyHeld(ctx context.Context, userID, key string) (bool, error) {
	held, err := s.read.PostThumbnailKeyHeld(ctx, sqlc.PostThumbnailKeyHeldParams{UserID: userID, ImageKey: key})
	if err != nil {
		return false, fmt.Errorf("read post thumbnail holder: %w", err)
	}
	return held, nil
}
