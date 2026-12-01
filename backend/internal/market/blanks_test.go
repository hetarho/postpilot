package market_test

import (
	"testing"

	"github.com/postpilot/backend/internal/market"
)

// The same cases the client's `fillBlanks` is pinned by (features/share-to-market): a written
// text becomes fixed text in order, an empty or missing one leaves its place out.
func TestFillBlanksMatchesTheClientRule(t *testing.T) {
	body := market.BlankText + "\n<slot kind=\"photo\"/>\n" + market.BlankText
	for name, tc := range map[string]struct {
		texts []string
		want  string
	}{
		"filled and empty": {[]string{"어서 오세요", ""}, "어서 오세요\n<slot kind=\"photo\"/>"},
		"none":             {nil, "<slot kind=\"photo\"/>"},
		"trimmed":          {[]string{"  첫째 ", " 둘째  "}, "첫째\n<slot kind=\"photo\"/>\n둘째"},
		"extra texts":      {[]string{"가", "나", "다"}, "가\n<slot kind=\"photo\"/>\n나"},
	} {
		if got := market.FillBlanks(body, tc.texts); got != tc.want {
			t.Errorf("%s: %q, want %q", name, got, tc.want)
		}
	}
	if got := market.FillBlanks("그대로\n<write>소개</write>", []string{"무시"}); got != "그대로\n<write>소개</write>" {
		t.Errorf("a body without blanks changed: %q", got)
	}
}
