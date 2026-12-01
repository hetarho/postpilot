// Package thumbnail is the 썸네일 context: the owner's thumbnail templates (THUMB-4), each a
// name, the overlay request in the owner's own words, the default word choice and its
// examples — the photo before and the result after.
//
// A template is authored and nothing else. Nothing here calls a model: the runs that make an
// example arrive in later tasks and hand this context the finished objects through
// AddExample. A template never holds a post title, a business name or another account's data.
package thumbnail

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

// Words is the default word choice (THUMB-3). It is a typed string whose zero value is
// invalid: an absent choice is a request that did not say what to draw, and defaulting it
// would decide that on the owner's behalf.
type Words string

const (
	WordsTitle  Words = "title"
	WordsCustom Words = "custom"
	WordsNone   Words = "none"
)

func (w Words) Valid() bool { return w == WordsTitle || w == WordsCustom || w == WordsNone }

// Template is one owner-scoped thumbnail template with its examples in the order they were made.
type Template struct {
	ID          string
	UserID      string
	Name        string
	Request     string
	Words       Words
	CustomWords string
	Examples    []Example
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// Example is one made sample. Both keys name objects in storage; they are written once and
// never overwritten.
type Example struct {
	ID         string
	TemplateID string
	UserID     string
	BeforeKey  string
	AfterKey   string
	// Words is what the example was drawn with; empty for 글자 없음.
	Words     string
	Position  int
	CreatedAt time.Time
}

// Draft is the input of a create.
type Draft struct {
	Name        string
	Request     string
	Words       Words
	CustomWords string
}

// Patch is a presence-based edit: a nil field is never written.
type Patch struct {
	Name        *string
	Request     *string
	Words       *Words
	CustomWords *string
}

var (
	ErrNotFound        = errors.New("thumbnail template not found")
	ErrNameRequired    = errors.New("thumbnail template name is required")
	ErrNameTaken       = errors.New("a thumbnail template with that name already exists")
	ErrRequestRequired = errors.New("thumbnail request is required")
	ErrWordsInvalid    = errors.New("thumbnail word choice is invalid")
	ErrExampleKeys     = errors.New("example objects are not under the owner's example prefix")
)

// Field names a refusal can carry.
const (
	FieldName        = "name"
	FieldRequest     = "request"
	FieldCustomWords = "custom_words"
)

// FieldTooLongError reports a field over its ceiling, counted in Unicode scalar values.
type FieldTooLongError struct {
	Field string
	Chars int
	Max   int
}

func (e *FieldTooLongError) Error() string {
	return fmt.Sprintf("thumbnail %s is %d characters, the limit is %d", e.Field, e.Chars, e.Max)
}

// ExamplePrefix is where one example's objects live: `thumbnails/examples/<user>/<id>/`.
func ExamplePrefix(userID, exampleID string) string {
	return "thumbnails/examples/" + userID + "/" + exampleID + "/"
}

// ExampleKeys names the objects of one example: the owner's photo with its own extension and
// the result as a PNG.
func ExampleKeys(userID, exampleID, beforeExt string) (before, after string) {
	prefix := ExamplePrefix(userID, exampleID)
	return prefix + "before." + strings.TrimPrefix(strings.ToLower(beforeExt), "."), prefix + "after.png"
}
