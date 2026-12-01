package main

import (
	"context"
	"errors"
	"testing"

	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/usage"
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

func TestThumbnailSettlementReportsUsageForUnlimitedAndRefundsForPaid(t *testing.T) {
	zero, maxCredits, used, refund := 0, 19, 5, 14
	for _, tc := range []struct {
		name  string
		entry usage.ReservationAccounting
		want  thumbnail.RunSettlement
	}{
		{"unlimited", usage.ReservationAccounting{Exempt: true, Reserved: &zero, FinalCharge: &zero, Refund: &zero, NominalReservation: &maxCredits, ShadowCharge: &used}, thumbnail.RunSettlement{MaxCredits: 19, UsedCredits: 5}},
		{"paid", usage.ReservationAccounting{Reserved: &maxCredits, FinalCharge: &used, Refund: &refund}, thumbnail.RunSettlement{MaxCredits: 19, UsedCredits: 5, ReturnedCredits: 14}},
		{"free", usage.ReservationAccounting{Reserved: &zero, FinalCharge: &zero, Refund: &zero}, thumbnail.RunSettlement{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got, err := thumbnailSettlement(&tc.entry)
			if err != nil || *got != tc.want {
				t.Fatalf("settlement = %+v, error = %v, want %+v", got, err, tc.want)
			}
		})
	}
}

func TestThumbnailMaximumMatchesOneImageReservation(t *testing.T) {
	info := llm.ModelInfo{InputUSDPerMillion: "2", OutputUSDPerMillion: "4"}
	rate := plan.RateSnapshot{Source: "korea-eximbank", PublicationDate: "2026-09-29", ReferenceE4: 13_600_000, AppliedE4: 13_600_000}
	estimate := thumbnailRunEstimate{rates: stubRates{rate: rate}}
	got, ok := estimate.MaxCredits(context.Background(), info)
	want, err := plan.ChargeAt(usage.HoldPromptTokenBound(0)*2+thumbnail.RunCompletionTokens*4, rate)
	if err != nil || !ok || got != want {
		t.Fatalf("maximum = %d (%v), reservation = %d, err = %v", got, ok, want, err)
	}
	imageInfo := llm.ModelInfo{InputUSDPerMillion: "0.5", OutputUSDPerMillion: "3", ImageOutputUSDPerMillion: "60", ImageInputUSD: "0.001"}
	imageGot, ok := estimate.MaxCredits(context.Background(), imageInfo)
	micro, priced := usage.ImageCallMicrousd(imageInfo, 0, thumbnail.RunCompletionTokens, thumbnail.RunInputImages)
	imageWant, err := plan.ChargeAt(micro, rate)
	if err != nil || !ok || !priced || imageGot != imageWant {
		t.Fatalf("image maximum = %d (%v), hold = %d, err = %v", imageGot, ok, imageWant, err)
	}
	textOnly := llm.ModelInfo{InputUSDPerMillion: "0.5", OutputUSDPerMillion: "3"}
	textGot, _ := estimate.MaxCredits(context.Background(), textOnly)
	if imageGot <= textGot {
		t.Fatalf("image maximum %d is not above the text-priced %d", imageGot, textGot)
	}
	if _, ok := estimate.MaxCredits(context.Background(), llm.ModelInfo{}); ok {
		t.Fatal("a model without prices produced a quote")
	}
}

func TestThumbnailRunPlansOneImageCallWithBothInputImages(t *testing.T) {
	got := thumbnailRunNewJob(thumbnail.RunJob{UserID: "alice", Model: "openrouter/img/edit", CompletionTokens: thumbnail.RunCompletionTokens, InputImages: thumbnail.RunInputImages})
	if len(got.PricingCalls) != 1 {
		t.Fatalf("planned calls = %+v", got.PricingCalls)
	}
	call := got.PricingCalls[0]
	if call.Stage != llm.StageNameThumbnail || call.Count != 1 || !call.ImageCall ||
		call.InputImages != thumbnail.RunInputImages || call.CompletionTokens != thumbnail.RunCompletionTokens {
		t.Fatalf("planned call = %+v", call)
	}
}
