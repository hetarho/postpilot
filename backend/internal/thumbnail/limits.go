package thumbnail

import "time"

// The thumbnail settings (ARCH-21): product limits named in the owning context. Both are
// counted in Unicode scalar values and mirrored by the frontend only when it needs them.
const (
	// NameMaxChars is THUMB_NAME_MAX_CHARS.
	NameMaxChars = 40
	// RequestMaxChars is THUMB_REQUEST_MAX_CHARS.
	RequestMaxChars = 500
	// CustomWordsMaxChars bounds the words an owner types for 직접 쓰기; the model draws
	// them verbatim (THUMB-3), so an unbounded field would be an unbounded prompt.
	CustomWordsMaxChars = 100
	// ViewURLTTL is how long the view URLs of an example's two images stay valid.
	ViewURLTTL = 10 * time.Minute
)

// Limits are the field ceilings a Service enforces.
type Limits struct {
	NameMaxChars        int
	RequestMaxChars     int
	CustomWordsMaxChars int
}

// DefaultLimits is the shipped configuration.
func DefaultLimits() Limits {
	return Limits{NameMaxChars: NameMaxChars, RequestMaxChars: RequestMaxChars, CustomWordsMaxChars: CustomWordsMaxChars}
}
