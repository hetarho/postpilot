package app

import (
	"encoding/json"
	"os"
	"slices"
	"testing"

	"github.com/postpilot/backend/internal/clip"
)

// TestChargedClipKindMatchesTheSharedFixture pins chargedClipKind to
// ../testdata/charged-kinds.json, the list the frontend's CHARGED_CLIP_KINDS test reads too.
func TestChargedClipKindMatchesTheSharedFixture(t *testing.T) {
	data, err := os.ReadFile("../testdata/charged-kinds.json")
	if err != nil {
		t.Fatal(err)
	}
	var charged []string
	if err := json.Unmarshal(data, &charged); err != nil {
		t.Fatal(err)
	}
	known := []string{
		clip.JobKindUploadText, clip.JobKindSpeech, clip.JobKindGenerate, clip.JobKindRender,
		clip.JobKindRevise, clip.JobKindStoryline, clip.JobKindReviseStoryline, clip.JobKindAnalyze,
		clip.JobKindSampleBrowserRender,
	}
	for _, kind := range charged {
		if !slices.Contains(known, kind) {
			t.Errorf("fixture names %q, which is not a known clip job kind", kind)
		}
	}
	for _, kind := range known {
		if got, want := chargedClipKind(kind), slices.Contains(charged, kind); got != want {
			t.Errorf("chargedClipKind(%q) = %v, fixture says %v", kind, got, want)
		}
	}
}
