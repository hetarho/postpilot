// Package market is the 마켓 context: the one surface where an account sees another account's
// content (MARKET-1). A listing is a snapshot of a post template's form (글 구조) or of a
// thumbnail template (썸네일 템플릿), taken when it is shared (MARKET-3); reads never reach the
// sharer's live items, and a listing shows its sharer only as an anonymous handle number
// (MARKET-10). Nothing is seeded and no count is invented (MARKET-12).
package market

import (
	"errors"
	"fmt"
	"time"
)

// Kind is what a listing carries (MARKET-2). Its zero value is invalid.
type Kind string

const (
	KindStructure Kind = "structure"
	KindThumbnail Kind = "thumbnail"
)

func (k Kind) Valid() bool { return k == KindStructure || k == KindThumbnail }

// Category is the browse chip a sharer files a listing under (MARKET-9); the frontend owns
// the Korean names. Its zero value is invalid on a share and means "every category" on a list.
type Category string

const (
	CategoryFood   Category = "food"
	CategoryCafe   Category = "cafe"
	CategoryStay   Category = "stay"
	CategoryBeauty Category = "beauty"
	CategoryLife   Category = "life"
)

func (c Category) Valid() bool {
	switch c {
	case CategoryFood, CategoryCafe, CategoryStay, CategoryBeauty, CategoryLife:
		return true
	}
	return false
}

// Listing is one shared snapshot as every account reads it. It carries no sharer identity
// beyond the handle number: no user id, email, login name, blog address or plan (MARKET-10).
type Listing struct {
	ID           string
	Kind         Kind
	Name         string
	Category     Category
	HandleNumber int
	ImportCount  int
	SharedAt     time.Time
	// Kept is the reading viewer's own 담아 둠 mark (MARKET-11); it is set on reads, never stored
	// on the listing.
	Kept bool

	// 글 구조: the public copy of the form, as the check sent it (MARKET-4).
	Body      string
	TitleArea string

	// 썸네일 템플릿: the request, the word choice and the kept examples (MARKET-4).
	Request     string
	Words       string
	CustomWords string
	Examples    []Example
}

// Example is one kept thumbnail example, its objects copied under the listing's own prefix.
type Example struct {
	Position  int
	BeforeKey string
	AfterKey  string
	Words     string
}

// Share is what the check screen publishes. SourceID names the sharer's own item; Body and
// TitleArea are the public copy of a 글 구조, KeptExampleIDs the examples of a 썸네일 템플릿
// the sharer kept (MARKET-5).
type Share struct {
	Kind           Kind
	SourceID       string
	Category       Category
	Body           string
	TitleArea      string
	KeptExampleIDs []string
}

// Filter narrows the browse list; a zero field narrows nothing.
type Filter struct {
	Kind     Kind
	Category Category
	Query    string
	// KeptOnly narrows to the viewer's 담아 둠 list (MARKET-11).
	KeptOnly bool
}

// Marks is what one viewer did with listings (MARKET-11): the ids they kept, and the ids they
// hid or reported, which stay out of their browse list.
type Marks struct {
	Kept   map[string]bool
	Hidden map[string]bool
}

// Imported is the private copy a 가져오기 made: its kind, its id among the importer's own
// items of that kind, and the name it got (MARKET-7).
type Imported struct {
	Kind Kind
	ID   string
	Name string
}

// StructureCopy is a 글 구조 listing's form as the importer's own post template: blank places
// already filled or left out.
type StructureCopy struct {
	Name      string
	TitleArea string
	Body      string
}

// ThumbnailCopy is a 썸네일 템플릿 listing as the importer's own thumbnail template. Its
// examples still name the listing's objects; the importer port copies them.
type ThumbnailCopy struct {
	Name        string
	Request     string
	Words       string
	CustomWords string
	Examples    []Example
}

// StructureSource is the sharer's post template as the share reads it: its name alone. The
// form itself comes from the check's public copy, never from the live body (MARKET-4).
type StructureSource struct {
	Name string
}

// ThumbnailSource is the sharer's thumbnail template as the share reads it.
type ThumbnailSource struct {
	Name        string
	Request     string
	Words       string
	CustomWords string
	Examples    []SourceExample
}

// SourceExample is one example of the sharer's thumbnail template.
type SourceExample struct {
	ID        string
	BeforeKey string
	AfterKey  string
	Words     string
}

var (
	ErrNotFound       = errors.New("market listing not found")
	ErrSourceNotFound = errors.New("share source not found")
	// ErrNameTaken is the importer's own item already holding a name; the import then tries
	// the next numeric suffix.
	ErrNameTaken = errors.New("the importer already holds an item with that name")
	// ErrNoFreeName is no suffix within the attempt bound being free.
	ErrNoFreeName = errors.New("no free name for the imported copy")
	// ErrLimitReached is the importer's account holding as many items of the kind as it may.
	ErrLimitReached = errors.New("the importer's account holds the most items of that kind")
)

// Fields an invalid share can name.
const (
	FieldKind     = "kind"
	FieldCategory = "category"
	FieldExamples = "examples"
	FieldBody     = "body"
	FieldReason   = "reason"
)

// BlankText is what a public 글 구조 carries on its own line where the sharer's fixed text
// stood: a marked empty place the importer fills in or leaves out (MARKET-4). It mirrors the
// frontend's `BLANK_TEXT`.
const BlankText = "(빈 문구 자리)"

// InvalidError names the field of a share or a filter that holds no valid value.
type InvalidError struct{ Field string }

func (e *InvalidError) Error() string { return fmt.Sprintf("market %s is invalid", e.Field) }

// ListingPrefix is where one listing's copied objects live: `market/<listing>/`.
func ListingPrefix(listingID string) string { return "market/" + listingID + "/" }

// ParseError is a public copy the template grammar refuses, at a 1-based line of an area
// (TMPL-20), so the check can point at the line the way the template editor does.
type ParseError struct {
	Line   int
	Reason string
	Area   string
}

func (e *ParseError) Error() string {
	return fmt.Sprintf("shared structure %s line %d: %s", e.Area, e.Line, e.Reason)
}

// FieldTooLongError is a public copy over a template field ceiling (TMPL-6).
type FieldTooLongError struct {
	Field string
	Chars int
	Max   int
}

func (e *FieldTooLongError) Error() string {
	return fmt.Sprintf("shared structure %s is %d characters, the limit is %d", e.Field, e.Chars, e.Max)
}
