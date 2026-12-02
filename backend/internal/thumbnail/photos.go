package thumbnail

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"
)

// The owner's own sample photos (THUMB-5): a photo added on the template screen goes straight
// to storage, is kept as the owner's and belongs to no post. The handshake has the shape of a
// post photo upload (POST-34): presign, PUT by the browser, confirm after a HEAD. Nothing here
// decodes an image or sends one through an RPC.

// PhotoContentType is what the presigned PUT is signed for: the browser re-encodes every
// photo as a JPEG before it uploads (POST-33).
const PhotoContentType = "image/jpeg"

// PhotoMaxDimension bounds the width and height a client may report, the post photo ceiling
// (POST-36).
const PhotoMaxDimension = 20000

// The photo statuses a row holds. A pending row is never listed.
const (
	PhotoPending = "pending"
	PhotoReady   = "ready"
)

// Photo is one sample photo of an owner. Key names the stored object and never crosses the wire.
type Photo struct {
	ID          string
	UserID      string
	Filename    string
	Key         string
	ContentType string
	Bytes       int64
	Width       int64
	Height      int64
	Status      string
	PutExpires  time.Time
	CreatedAt   time.Time
}

var (
	// ErrPhotoNotFound is an unknown upload id or one of another account, which read the same.
	ErrPhotoNotFound = errors.New("thumbnail photo not found")
	// ErrPhotoInvalid is a filename, dimensions, size or content type the rules refuse.
	ErrPhotoInvalid = errors.New("thumbnail photo is invalid")
	// ErrPhotoNotLanded is a confirm for an upload whose object is not in storage yet. The row
	// stays pending so the PUT can be retried with the same id.
	ErrPhotoNotLanded = errors.New("thumbnail photo object has not landed")
	// ErrObjectNotFound is what PhotoObjects.Head answers for a key storage does not hold.
	ErrObjectNotFound = errors.New("thumbnail photo object not found")
)

// PhotoHead is what storage knows about a stored object.
type PhotoHead struct {
	Size        int64
	ContentType string
}

// PhotoStore is the photo rows as the handshake reads and writes them, declared by this
// context. Every method scopes its SQL by the account.
type PhotoStore interface {
	InsertPhoto(ctx context.Context, p Photo) error
	// GetPhoto answers ErrPhotoNotFound for an unknown id and for another account's.
	GetPhoto(ctx context.Context, userID, id string) (Photo, error)
	// ConfirmPhoto turns a pending row ready with its measurement and returns it, together with
	// the object keys of the account's other ready photos, which it deleted in the same
	// transaction (THUMB-15). A row that is already ready is returned unchanged with no keys.
	ConfirmPhoto(ctx context.Context, userID, id string, bytes, width, height int64, at time.Time) (Photo, []string, error)
	// ListReadyPhotos returns the account's ready photos, newest first.
	ListReadyPhotos(ctx context.Context, userID string) ([]Photo, error)
	// DeletePhoto removes one photo row and answers its object key; an unknown id or another
	// account's is ErrPhotoNotFound.
	DeletePhoto(ctx context.Context, userID, id string) (string, error)
}

// PhotoObjects is the private bucket as the photo handshake needs it. The browser talks to
// storage with the URL PresignPut signs; the API reads bytes only through Read, for a run.
type PhotoObjects interface {
	PresignPut(ctx context.Context, key, contentType string, ttl time.Duration) (string, error)
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	// Head answers ErrObjectNotFound for a key storage does not hold.
	Head(ctx context.Context, key string) (PhotoHead, error)
	Read(ctx context.Context, key string) ([]byte, error)
	Delete(ctx context.Context, key string) error
}

// PhotoLimits are the post upload limits read by name: how long a PUT URL and a view URL
// live and the largest object a confirm accepts (POST-36).
type PhotoLimits struct {
	PutTTL, GetTTL time.Duration
	MaxBytes       int64
}

// PhotoUpload is one issued handshake: the pending row and the URL to PUT to.
type PhotoUpload struct {
	Photo       Photo
	PutURL      string
	ContentType string
	PutExpires  time.Time
}

// Photos issues, confirms, lists and reads the owner's sample photos. Every call derives the
// owner from its caller, and another account's id reads as an unknown one.
type Photos struct {
	store   PhotoStore
	objects PhotoObjects
	limits  PhotoLimits
	now     func() time.Time
	newID   func() string
}

func NewPhotos(store PhotoStore, objects PhotoObjects, limits PhotoLimits) *Photos {
	if store == nil || objects == nil {
		panic("thumbnail: photos need a store and an object store")
	}
	return &Photos{store: store, objects: objects, limits: limits, now: time.Now, newID: newID}
}

// PhotoKey is `thumbnails/photos/<user>/<id>.jpg`, written once: not guessable and revealing
// no count (POST-38).
func PhotoKey(userID, id string) string {
	return "thumbnails/photos/" + userID + "/" + id + ".jpg"
}

// Create presigns one PUT and records it pending. The row is written after the presign
// succeeds, so a failed presign leaves no reservation nothing can fill (POST-35).
func (p *Photos) Create(ctx context.Context, userID, filename string) (PhotoUpload, error) {
	filename = strings.TrimSpace(filename)
	if filename == "" {
		return PhotoUpload{}, ErrPhotoInvalid
	}
	id, now := p.newID(), p.now().UTC()
	photo := Photo{
		ID: id, UserID: userID, Filename: filename, Key: PhotoKey(userID, id), ContentType: PhotoContentType,
		Status: PhotoPending, PutExpires: now.Add(p.limits.PutTTL), CreatedAt: now,
	}
	url, err := p.objects.PresignPut(ctx, photo.Key, photo.ContentType, p.limits.PutTTL)
	if err != nil {
		return PhotoUpload{}, fmt.Errorf("presign thumbnail photo: %w", err)
	}
	if err := p.store.InsertPhoto(ctx, photo); err != nil {
		return PhotoUpload{}, fmt.Errorf("record thumbnail photo: %w", err)
	}
	return PhotoUpload{Photo: photo, PutURL: url, ContentType: photo.ContentType, PutExpires: photo.PutExpires}, nil
}

// Confirm turns the landed object into a ready photo. The size and content type come from
// storage, never from the client; the browser reports only the dimensions because only it
// decoded the file (POST-34). Repeating a confirm that already succeeded returns the same
// photo, so a client that never saw the answer can retry. Confirming a photo replaces the
// account's earlier one (THUMB-15).
func (p *Photos) Confirm(ctx context.Context, userID, id string, width, height int64) (Photo, error) {
	photo, err := p.store.GetPhoto(ctx, userID, id)
	if err != nil {
		return Photo{}, err
	}
	if photo.Status == PhotoReady {
		return photo, nil
	}
	if width <= 0 || height <= 0 || width > PhotoMaxDimension || height > PhotoMaxDimension {
		return Photo{}, ErrPhotoInvalid
	}
	head, err := p.objects.Head(ctx, photo.Key)
	if errors.Is(err, ErrObjectNotFound) {
		return Photo{}, ErrPhotoNotLanded
	}
	if err != nil {
		return Photo{}, fmt.Errorf("head thumbnail photo: %w", err)
	}
	// A presigned PUT is a URL the client may use however it likes, so the ceiling and the
	// type are enforced where they can be trusted, and a rejected object is dropped at once
	// (POST-36). The row stays pending: nothing ever lists it.
	if head.Size <= 0 || head.Size > p.limits.MaxBytes || head.ContentType != photo.ContentType {
		p.dropObject(ctx, photo.Key)
		return Photo{}, ErrPhotoInvalid
	}
	confirmed, replaced, err := p.store.ConfirmPhoto(ctx, userID, id, head.Size, width, height, p.now().UTC())
	if err != nil {
		return Photo{}, err
	}
	// The account keeps one photo (THUMB-15): the earlier rows are already gone, so a failed
	// object delete leaves only an unreferenced object and never fails the confirm. Examples
	// made from an earlier photo hold their own copies under thumbnails/examples/ (THUMB-11).
	for _, key := range replaced {
		p.dropObject(ctx, key)
	}
	return confirmed, nil
}

// List returns the caller's ready photos, newest first. A pending upload, whether or not its
// PUT window has passed, is never listed.
func (p *Photos) List(ctx context.Context, userID string) ([]Photo, error) {
	return p.store.ListReadyPhotos(ctx, userID)
}

// Delete takes the caller's kept photo away (THUMB-15): the row first, then the object, so a
// failed object delete leaves only an unreferenced object. Examples made from it hold their own
// copies under thumbnails/examples/ (THUMB-11).
func (p *Photos) Delete(ctx context.Context, userID, id string) error {
	key, err := p.store.DeletePhoto(ctx, userID, id)
	if err != nil {
		return err
	}
	p.dropObject(ctx, key)
	return nil
}

// ViewURL signs a short-lived read URL for a photo the caller already proved is theirs, with
// the instant it stops working.
func (p *Photos) ViewURL(ctx context.Context, key string) (string, time.Time, error) {
	expires := p.now().Add(p.limits.GetTTL)
	url, err := p.objects.PresignGet(ctx, key, p.limits.GetTTL)
	if err != nil {
		return "", time.Time{}, fmt.Errorf("presign thumbnail photo view: %w", err)
	}
	return url, expires, nil
}

// PhotoBytes reads the stored bytes of one of the owner's ready photos, for a run that draws
// from it. A photo that is unknown, another account's or still pending is ErrPhotoNotFound.
func (p *Photos) PhotoBytes(ctx context.Context, userID, id string) ([]byte, error) {
	photo, err := p.store.GetPhoto(ctx, userID, id)
	if err != nil {
		return nil, err
	}
	if photo.Status != PhotoReady {
		return nil, ErrPhotoNotFound
	}
	data, err := p.objects.Read(ctx, photo.Key)
	if err != nil {
		return nil, fmt.Errorf("read thumbnail photo: %w", err)
	}
	return data, nil
}

// dropObject removes a rejected or replaced object. A failure leaves an object nothing
// references, so it is logged rather than returned.
func (p *Photos) dropObject(ctx context.Context, key string) {
	if err := p.objects.Delete(ctx, key); err != nil {
		slog.WarnContext(ctx, "thumbnail: photo object not removed", "key", key, "err", err)
	}
}
