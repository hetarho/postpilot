package usage

import (
	"testing"

	"github.com/postpilot/backend/internal/llm"
)

var imageRef = llm.ModelRef{ProviderID: "openrouter", ModelID: "image"}

func imageInfo(imageOutput, imageInput string) llm.ModelInfo {
	return llm.ModelInfo{
		Ref: imageRef, InputUSDPerMillion: "0.5", OutputUSDPerMillion: "3",
		ImageOutputUSDPerMillion: imageOutput, ImageInputUSD: imageInput,
	}
}

// QUOTA-14: an image call holds its completion at the larger of the two output prices plus its
// input images at the per-image price.
func TestImageCallMicrousd(t *testing.T) {
	for _, tc := range []struct {
		name   string
		info   llm.ModelInfo
		images int
		want   int64
		ok     bool
	}{
		{"full", imageInfo("60", "0.001"), 2, 15_000 + 360_000 + 2_000, true},
		{"no image prices is the text figure", imageInfo("", ""), 2, 15_000 + 18_000, true},
		{"image output below completion keeps completion", imageInfo("1", ""), 0, 33_000, true},
		{"empty pair", llm.ModelInfo{ImageOutputUSDPerMillion: "60"}, 0, 0, false},
		{"invalid pair", llm.ModelInfo{InputUSDPerMillion: "x", OutputUSDPerMillion: "3"}, 0, 0, false},
		{"invalid image price", imageInfo("-1", ""), 0, 0, false},
	} {
		got, ok := ImageCallMicrousd(tc.info, 0, 6_000, tc.images)
		if ok != tc.ok || (ok && got != tc.want) {
			t.Errorf("%s: got %d, %v; want %d, %v", tc.name, got, ok, tc.want, tc.ok)
		}
	}
	text := llm.ResolveCost(llm.CostInput{PromptTokens: 30_000, CompletionTokens: 6_000, InputUSDPerMillion: "0.5", OutputUSDPerMillion: "3"})
	if got, _ := ImageCallMicrousd(imageInfo("", ""), 0, 6_000, 0); got != text.Microusd || got != 33_000 {
		t.Errorf("no image prices = %d, llm.ResolveCost = %d", got, text.Microusd)
	}
}

// A declared image call is priced by ImageCallMicrousd and the same model without the
// declaration keeps the text pair.
func TestWorstCasePricesDeclaredImageCalls(t *testing.T) {
	svc, _ := newTestService(t, seoulNoon)
	svc.models = fakeModels{imageRef: imageInfo("60", "0.001")}
	image, err := svc.worstCaseMicrousd([]PlannedCall{{Ref: imageRef, Count: 2, CompletionTokens: 6_000, Image: &ImageBudget{InputImages: 2}}})
	if err != nil || image != 2*377_000 {
		t.Fatalf("image call = %d, %v; want %d", image, err, 2*377_000)
	}
	text, err := svc.worstCaseMicrousd([]PlannedCall{{Ref: imageRef, Count: 1, CompletionTokens: 6_000}})
	if err != nil || text != 33_000 {
		t.Fatalf("text call on the same model = %d, %v; want 33000", text, err)
	}
	if svc.CreditsFor([]PlannedCall{{Ref: imageRef, Count: 1, CompletionTokens: 6_000, Image: &ImageBudget{InputImages: 2}}}) <= svc.CreditsFor([]PlannedCall{{Ref: imageRef, Count: 1, CompletionTokens: 6_000}}) {
		t.Error("an image call must hold more than the text call")
	}
}
