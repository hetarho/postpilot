package usage

import (
	"math/big"

	"github.com/postpilot/backend/internal/llm"
)

// HoldPromptTokenBound is the conservative prompt quantity ordinary admission reserves.
// Read-only estimates can share the bound without duplicating the ledger's policy.
func HoldPromptTokenBound(promptTokens int64) int64 { return max(holdInputTokens, promptTokens) }

// ImageCallMicrousd is the worst-case micro-USD of one declared image-generation call
// (QUOTA-14): the prompt at the input price, the whole completion budget at the larger of the
// completion and image output prices, plus every input image it may send at the per-image
// price. An empty image price adds nothing, so a model without image prices gives the text
// figure. The result is exact and rounded half-up once, like llm's cost estimate. It is
// unavailable when the pair is empty or invalid, or a stated image price is invalid.
func ImageCallMicrousd(info llm.ModelInfo, promptTokens, completionTokens int64, inputImages int) (int64, bool) {
	if promptTokens < 0 || completionTokens < 0 || inputImages < 0 {
		return 0, false
	}
	if !llm.ValidUnitPrice(info.InputUSDPerMillion) || !llm.ValidUnitPrice(info.OutputUSDPerMillion) {
		return 0, false
	}
	input, _ := new(big.Rat).SetString(info.InputUSDPerMillion)
	output, _ := new(big.Rat).SetString(info.OutputUSDPerMillion)
	if info.ImageOutputUSDPerMillion != "" {
		if !llm.ValidUnitPrice(info.ImageOutputUSDPerMillion) {
			return 0, false
		}
		imageOutput, _ := new(big.Rat).SetString(info.ImageOutputUSDPerMillion)
		if imageOutput.Cmp(output) > 0 {
			output = imageOutput
		}
	}
	total := new(big.Rat).Mul(input, big.NewRat(HoldPromptTokenBound(promptTokens), 1))
	total.Add(total, new(big.Rat).Mul(output, big.NewRat(completionTokens, 1)))
	if info.ImageInputUSD != "" {
		if !llm.ValidUnitPrice(info.ImageInputUSD) {
			return 0, false
		}
		perImage, _ := new(big.Rat).SetString(info.ImageInputUSD)
		// USD per image becomes micro-USD; the per-million token rates above already are.
		perImage.Mul(perImage, big.NewRat(1_000_000, 1))
		total.Add(total, perImage.Mul(perImage, big.NewRat(int64(inputImages), 1)))
	}
	quotient, remainder := new(big.Int), new(big.Int)
	quotient.QuoRem(total.Num(), total.Denom(), remainder)
	if new(big.Int).Lsh(remainder, 1).Cmp(total.Denom()) >= 0 {
		quotient.Add(quotient, big.NewInt(1))
	}
	if !quotient.IsInt64() {
		return 0, false
	}
	return quotient.Int64(), true
}
