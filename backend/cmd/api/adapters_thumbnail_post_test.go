package main

import (
	"errors"
	"testing"

	"github.com/postpilot/backend/internal/thumbnail"
)

// The guard names the post's refusals in the thumbnail context's own words, and lets every
// other failure through unchanged.
func TestPostThumbnailGuardTranslatesTheOwnershipRefusal(t *testing.T) {
	if err := postGuardError(thumbnail.ErrNotFound); !errors.Is(err, thumbnail.ErrPostNotFound) {
		t.Fatalf("ownership refusal became %v", err)
	}
	outage := errors.New("database is locked")
	if err := postGuardError(outage); !errors.Is(err, outage) {
		t.Fatalf("an outage became %v", err)
	}
	if err := postGuardError(nil); err != nil {
		t.Fatalf("no error became %v", err)
	}
}
