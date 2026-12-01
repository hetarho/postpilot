package thumbnail

import (
	"context"
	"time"
)

// Store is the persistence this context needs, declared by its consumer. Every method takes
// the account and scopes its SQL by it, so a same-shaped id from another account reads as
// missing.
type Store interface {
	// Insert stores the template; a name the account already holds is ErrNameTaken.
	Insert(ctx context.Context, t Template) error
	// List returns the account's templates, most recently changed first, each with its
	// examples in the order they were made.
	List(ctx context.Context, userID string) ([]Template, error)
	Get(ctx context.Context, userID, id string) (Template, error)
	// Update applies only the present parts of the patch, one statement each, in one
	// transaction, and returns the stored template.
	Update(ctx context.Context, userID, id string, patch Patch, updatedAt time.Time) (Template, error)
	// Delete removes the template and returns the object keys its examples held.
	Delete(ctx context.Context, userID, id string) ([]string, error)
	// AddExample appends one example to a template the account owns, after the last one.
	AddExample(ctx context.Context, userID, templateID string, e Example) (Example, error)
	// RemoveExample removes one example and returns its object keys.
	RemoveExample(ctx context.Context, userID, templateID, exampleID string) ([]string, error)
}

// Objects is the object storage this context needs: a read URL for an example's image and
// the removal of one. Deleting a key that is not there is not an error.
type Objects interface {
	PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error)
	Delete(ctx context.Context, key string) error
}

// References is what other contexts answer for a stored image: whether anything beyond the
// template's own examples still holds it, such as a 대표 이미지 confirmed for a post. A
// template edit or delete never changes one already confirmed (THUMB-11), so an object they
// hold is kept. Until a holder is wired the answer is "unreferenced".
type References interface {
	Referenced(ctx context.Context, userID, key string) (bool, error)
}

type noReferences struct{}

func (noReferences) Referenced(context.Context, string, string) (bool, error) { return false, nil }
