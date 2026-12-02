package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/postpilot/backend/internal/platform/dbtime"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/thumbnail/store/sqlc"
)

func (s *Store) InsertPhoto(ctx context.Context, p thumbnail.Photo) error {
	err := s.write.InsertThumbnailPhoto(ctx, sqlc.InsertThumbnailPhotoParams{
		ID: p.ID, UserID: p.UserID, Filename: p.Filename, ObjectKey: p.Key, ContentType: p.ContentType,
		PutExpiresAt: dbtime.Format(p.PutExpires), CreatedAt: dbtime.Format(p.CreatedAt),
	})
	if err != nil {
		return fmt.Errorf("insert thumbnail photo: %w", err)
	}
	return nil
}

func (s *Store) GetPhoto(ctx context.Context, userID, id string) (thumbnail.Photo, error) {
	row, err := s.read.GetThumbnailPhoto(ctx, sqlc.GetThumbnailPhotoParams{ID: id, UserID: userID})
	return photoOrNotFound(row, err)
}

// ConfirmPhoto turns a pending row ready and, in the same transaction, deletes the account's
// other ready rows (THUMB-15), returning their object keys. The others go first because the
// one-ready-photo index refuses a second ready row. A row that is already ready is returned
// unchanged and removes nothing, so a repeated confirm is idempotent.
func (s *Store) ConfirmPhoto(ctx context.Context, userID, id string, bytes, width, height int64, at time.Time) (thumbnail.Photo, []string, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return thumbnail.Photo{}, nil, fmt.Errorf("begin confirm thumbnail photo: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	current, err := q.GetThumbnailPhoto(ctx, sqlc.GetThumbnailPhotoParams{ID: id, UserID: userID})
	if err != nil {
		_, err = photoOrNotFound(current, err)
		return thumbnail.Photo{}, nil, err
	}
	var replaced []string
	if current.Status == thumbnail.PhotoPending {
		replaced, err = q.DeleteOtherReadyThumbnailPhotos(ctx, sqlc.DeleteOtherReadyThumbnailPhotosParams{UserID: userID, ID: id})
		if err != nil {
			return thumbnail.Photo{}, nil, fmt.Errorf("delete replaced thumbnail photos: %w", err)
		}
		if _, err := q.ConfirmThumbnailPhoto(ctx, sqlc.ConfirmThumbnailPhotoParams{
			Bytes: bytes, Width: width, Height: height, ConfirmedAt: sql.NullString{String: dbtime.Format(at), Valid: true},
			ID: id, UserID: userID,
		}); err != nil {
			return thumbnail.Photo{}, nil, fmt.Errorf("confirm thumbnail photo: %w", err)
		}
	}
	row, err := q.GetThumbnailPhoto(ctx, sqlc.GetThumbnailPhotoParams{ID: id, UserID: userID})
	photo, err := photoOrNotFound(row, err)
	if err != nil {
		return thumbnail.Photo{}, nil, err
	}
	if err := tx.Commit(); err != nil {
		return thumbnail.Photo{}, nil, fmt.Errorf("commit confirm thumbnail photo: %w", err)
	}
	return photo, replaced, nil
}

// DeletePhoto removes one of the account's photo rows and answers its object key. An unknown id
// or another account's is ErrPhotoNotFound.
func (s *Store) DeletePhoto(ctx context.Context, userID, id string) (string, error) {
	keys, err := s.write.DeleteThumbnailPhoto(ctx, sqlc.DeleteThumbnailPhotoParams{ID: id, UserID: userID})
	if err != nil {
		return "", fmt.Errorf("delete thumbnail photo: %w", err)
	}
	if len(keys) == 0 {
		return "", thumbnail.ErrPhotoNotFound
	}
	return keys[0], nil
}

func (s *Store) ListReadyPhotos(ctx context.Context, userID string) ([]thumbnail.Photo, error) {
	rows, err := s.read.ListReadyThumbnailPhotos(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("list thumbnail photos: %w", err)
	}
	out := make([]thumbnail.Photo, 0, len(rows))
	for _, row := range rows {
		photo, err := toPhoto(row)
		if err != nil {
			return nil, err
		}
		out = append(out, photo)
	}
	return out, nil
}

func photoOrNotFound(row sqlc.ThumbnailPhoto, err error) (thumbnail.Photo, error) {
	if errors.Is(err, sql.ErrNoRows) {
		return thumbnail.Photo{}, thumbnail.ErrPhotoNotFound
	}
	if err != nil {
		return thumbnail.Photo{}, fmt.Errorf("read thumbnail photo: %w", err)
	}
	return toPhoto(row)
}

func toPhoto(row sqlc.ThumbnailPhoto) (thumbnail.Photo, error) {
	expires, err := dbtime.Parse(row.PutExpiresAt)
	if err != nil {
		return thumbnail.Photo{}, fmt.Errorf("thumbnail photo put expiry: %w", err)
	}
	created, err := dbtime.Parse(row.CreatedAt)
	if err != nil {
		return thumbnail.Photo{}, fmt.Errorf("thumbnail photo created_at: %w", err)
	}
	return thumbnail.Photo{
		ID: row.ID, UserID: row.UserID, Filename: row.Filename, Key: row.ObjectKey, ContentType: row.ContentType,
		Bytes: row.Bytes, Width: row.Width, Height: row.Height, Status: row.Status, PutExpires: expires, CreatedAt: created,
	}, nil
}
