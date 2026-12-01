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

	// SetKept and SetHidden write one viewer's own mark on an existing listing (MARKET-11).
	SetKept(ctx context.Context, listingID, userID string, kept bool) error
	SetHidden(ctx context.Context, listingID, userID string, hidden bool) error
	// Report stores the reason for a later operator flow and hides the listing for the
	// reporter for good (MARKET-11, MARKET-13).
	Report(ctx context.Context, listingID, userID, reason string, at time.Time) error
	// Marks returns what the viewer kept, and what they hid or reported.
	Marks(ctx context.Context, userID string) (Marks, error)
	// RecordImport marks the user as an importer of the listing and raises its import count,
	// once per user however many copies they make (MARKET-7).
	RecordImport(ctx context.Context, listingID, userID string, at time.Time) error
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

// Importer makes the importer's own private copy as an owner-scoped item of the context that
// owns the kind (MARKET-7 →TMPL-3 →THUMB-4). A name the importer already holds is
// ErrNameTaken and a full account ErrLimitReached; any other refusal of the owning context
// (a body that no longer parses, a field over its ceiling) is returned as that context's
// error mapped onto *ParseError or *FieldTooLongError.
type Importer interface {
	// NameMaxChars is the ceiling of the kind's item name, which a numeric suffix stays within.
	NameMaxChars(kind Kind) int
	ImportStructure(ctx context.Context, userID string, c StructureCopy) (id string, err error)
	// ImportThumbnail creates the template and copies each example's objects into the
	// importer's own, leaving nothing behind when it fails.
	ImportThumbnail(ctx context.Context, userID string, c ThumbnailCopy) (id string, err error)
}
