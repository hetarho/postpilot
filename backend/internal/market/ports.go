package market

import (
	"context"
	"time"
)

// Store is the persistence this context needs, declared by its consumer.
type Store interface {
	// Insert stores the listing and its examples for the sharer, assigning the sharer's handle
	// number on their first share, and returns the listing as stored.
	Insert(ctx context.Context, userID string, l Listing) (Listing, error)
	// List returns the listings the filter selects, newest first, each with its examples.
	List(ctx context.Context, f Filter) ([]Listing, error)
	Get(ctx context.Context, id string) (Listing, error)
}

// Structures reads the sharer's own post templates and checks a public copy under the
// template grammar. A template of another account is ErrSourceNotFound.
type Structures interface {
	Structure(ctx context.Context, userID, id string) (StructureSource, error)
	// Validate refuses a title area and body that do not parse (*ParseError) or exceed the
	// template field ceilings (*FieldTooLongError).
	Validate(titleArea, body string) error
}

// Thumbnails reads the sharer's own thumbnail templates. A template of another account is
// ErrSourceNotFound.
type Thumbnails interface {
	Thumbnail(ctx context.Context, userID, id string) (ThumbnailSource, error)
}

// Objects copies an example's images under the listing's own prefix, so no listing references
// an object the sharer can later delete, and signs read URLs.
type Objects interface {
	Copy(ctx context.Context, srcKey, dstKey string) error
	Delete(ctx context.Context, key string) error
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
}

// ViewerMarks answers which listings a viewer hid or reported (MARKET-11); they are left out
// of that viewer's browse list. Until the marks are wired nothing is hidden.
type ViewerMarks interface {
	Hidden(ctx context.Context, viewerID string) (map[string]bool, error)
}

type noMarks struct{}

func (noMarks) Hidden(context.Context, string) (map[string]bool, error) { return nil, nil }
