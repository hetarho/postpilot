package main

import (
	"context"
	"errors"
	"time"

	"github.com/postpilot/backend/internal/post"
	"github.com/postpilot/backend/internal/storage"
	"github.com/postpilot/backend/internal/thumbnail"
)

// thumbnailPhotoObjects is the private bucket as the thumbnail context's own PhotoObjects
// port (ARCH-6): the same bucket and presign rules as a post photo, with the storage types
// translated here.
type thumbnailPhotoObjects struct{ bucket *storage.Bucket }

func (a thumbnailPhotoObjects) PresignPut(ctx context.Context, key, contentType string, ttl time.Duration) (string, error) {
	return a.bucket.PresignPut(ctx, key, contentType, ttl)
}

func (a thumbnailPhotoObjects) PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error) {
	return a.bucket.PresignGet(ctx, key, ttl)
}

func (a thumbnailPhotoObjects) Head(ctx context.Context, key string) (thumbnail.PhotoHead, error) {
	head, err := a.bucket.Head(ctx, key)
	if errors.Is(err, post.ErrObjectNotFound) {
		return thumbnail.PhotoHead{}, thumbnail.ErrObjectNotFound
	}
	if err != nil {
		return thumbnail.PhotoHead{}, err
	}
	return thumbnail.PhotoHead{Size: head.Size, ContentType: head.ContentType}, nil
}

func (a thumbnailPhotoObjects) Read(ctx context.Context, key string) ([]byte, error) {
	return a.bucket.ReadObject(ctx, key)
}

func (a thumbnailPhotoObjects) Delete(ctx context.Context, key string) error {
	return a.bucket.Delete(ctx, key)
}
