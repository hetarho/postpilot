package plan_test

import (
	"encoding/json"
	"os"
	"testing"

	"github.com/postpilot/backend/internal/plan"
)

// TestOffersMatchTheSharedFixture pins the commercial table to testdata/offers.json, the same
// file the About page test reads for its public ladder.
func TestOffersMatchTheSharedFixture(t *testing.T) {
	data, err := os.ReadFile("testdata/offers.json")
	if err != nil {
		t.Fatal(err)
	}
	var want []struct {
		Plan                 string `json:"plan"`
		MonthlyKrw           int    `json:"monthlyKrw"`
		AnnualKrw            int    `json:"annualKrw"`
		DailyCredits         int    `json:"dailyCredits"`
		MonthlyBonus         int    `json:"monthlyBonus"`
		ModelCeiling         string `json:"modelCeiling"`
		MonthlyServerExports int    `json:"monthlyServerExports"`
	}
	if err := json.Unmarshal(data, &want); err != nil {
		t.Fatal(err)
	}
	got := plan.Offers()
	if len(got) != len(want) {
		t.Fatalf("offers = %d rungs, fixture has %d", len(got), len(want))
	}
	for i, offer := range got {
		w := want[i]
		if string(offer.Plan) != w.Plan || offer.MonthlyKRW != w.MonthlyKrw || offer.AnnualKRW != w.AnnualKrw ||
			offer.DailyCredits != w.DailyCredits || offer.MonthlyBonus != w.MonthlyBonus ||
			offer.ModelCeiling != w.ModelCeiling || offer.ServerExports != w.MonthlyServerExports {
			t.Errorf("rung %d = %+v, fixture %+v", i, offer, w)
		}
	}
}
