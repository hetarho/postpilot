package clip_test

import (
	"encoding/json"
	"os"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/postpilot/backend/internal/clip"
	"github.com/postpilot/backend/internal/clip/design"
)

func TestBrowserAuthoritativeIdentityBindsOwnerPlanSourcesSoundAndSpeech(t *testing.T) {
	p := clip.Project{UserID: "alice", ID: "project", EditPlanRevision: 3, EditPlan: "exact stored data", Ratio: "vertical"}
	plan := clip.EditPlan{Cuts: []clip.Cut{{ID: "cut", SourceID: "source", Fingerprint: strings.Repeat("a", 64)}}}
	sources := []clip.RenderSource{{ID: "source", Fingerprint: plan.Cuts[0].Fingerprint, Info: clip.MediaInfo{DurationMS: 15000, Width: 1920, Height: 1080}}}
	identity := clip.BrowserCompositionIdentity(p, plan, sources)
	if err := (clip.BrowserCompositionContract{Version: clip.BrowserCompositionVersion, SnapshotFingerprint: identity, Components: clip.BrowserComponentVersion, Fonts: clip.BrowserFontVersion, Assets: clip.BrowserAssetVersion}).Validate(true); err != nil {
		t.Fatal(err)
	}
	for _, change := range []string{"owner", "revision", "plan", "geometry", "fingerprint", "sound", "speech"} {
		next, edited, refs := p, plan, append([]clip.RenderSource{}, sources...)
		switch change {
		case "owner":
			next.UserID = "bob"
		case "revision":
			next.EditPlanRevision++
		case "plan":
			next.EditPlan += "changed text"
		case "geometry":
			refs[0].Info.Width++
		case "fingerprint":
			refs[0].Fingerprint = strings.Repeat("b", 64)
		case "sound":
			edited.SourceAudio = &clip.SourceAudioSettings{Values: []clip.SourceAudioSetting{{SourceID: "source", Fingerprint: plan.Cuts[0].Fingerprint, RetainOriginal: false}}}
		case "speech":
			edited.Narration = &clip.NarrationPlan{Enabled: true, Segments: []clip.SpokenSegment{{ID: "speech", Speech: &clip.SpeechRef{AudioHash: "audio"}}}}
		}
		if got := clip.BrowserCompositionIdentity(next, edited, refs); got == identity {
			t.Fatal("unbound", change)
		}
	}
}

// TestBrowserKnownResourceVersionsMatchTheFrontendContract checks the Go side against
// testdata/browser-composition.json; a frontend test beside config/browser-composition.ts checks
// the TypeScript side against the same file.
func TestBrowserKnownResourceVersionsMatchTheFrontendContract(t *testing.T) {
	data, err := os.ReadFile("testdata/browser-composition.json")
	if err != nil {
		t.Fatal(err)
	}
	var want struct {
		CompositionVersion string   `json:"compositionVersion"`
		ComponentVersion   string   `json:"componentVersion"`
		FontVersion        string   `json:"fontVersion"`
		AssetVersion       string   `json:"assetVersion"`
		StaticCaptions     []string `json:"staticCaptions"`
		FontSHA256         []string `json:"fontSha256"`
	}
	if err := json.Unmarshal(data, &want); err != nil {
		t.Fatal(err)
	}
	for _, pair := range [][2]string{
		{clip.BrowserCompositionVersion, want.CompositionVersion},
		{clip.BrowserComponentVersion, want.ComponentVersion},
		{clip.BrowserFontVersion, want.FontVersion},
		{clip.BrowserAssetVersion, want.AssetVersion},
	} {
		if pair[0] != pair[1] {
			t.Fatal("frontend/backend version mismatch", pair[0], pair[1])
		}
	}
	for _, style := range design.CaptionStyles() {
		if slices.Contains(want.StaticCaptions, style.ID) != style.Static() {
			t.Fatal("static/sequence interval mismatch", style.ID)
		}
	}
	fontAuthority, err := os.ReadFile("media/copy.go")
	if err != nil {
		t.Fatal(err)
	}
	fonts := regexp.MustCompile(`SHA256: "([a-f0-9]{64})"`).FindAllSubmatch(fontAuthority, -1)
	if len(fonts) != 5 {
		t.Fatal("unrecognized font authority inventory")
	}
	var got []string
	for _, font := range fonts {
		got = append(got, string(font[1]))
	}
	if !slices.Equal(got, want.FontSHA256) {
		t.Fatal("font provenance mismatch", got, want.FontSHA256)
	}
}
