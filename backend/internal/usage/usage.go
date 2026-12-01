// Package usage is the account ledger and the credit gate: what an account has spent on
// model calls, what its balance is, and whether it may start one more piece of LLM work.
//
// It owns four tables for three different questions. credit_lots holds the balance, one
// row per grant, consumed in expiry order. usage_admissions answers "what was held for
// this job" and is written once per admitted start, with credit_hold_lots recording which
// lots that hold came from so settlement can return the remainder to the same places.
// usage_events answers "how much money" and is written once per provider call, including
// a failed call whose usage the provider reported — those tokens were bought.
package usage

import (
	"time"

	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/plan"
)

// PlannedCall is one model the work will run, and how many times.
//
// The count matters because the hold prices every call the job will make: photo
// observation batches four photos per call, an A/B comparison runs each candidate, and a
// profile validation repeats its stages per sampled post. A caller that undercounts does
// not break the balance floor — the lots refuse to go negative — but it does let work
// start on credits the account turns out not to have, which the account never pays back.
//
// PromptTokens is a prompt size the caller knows; the hold prices the larger of it and
// holdInputTokens, so zero (and anything smaller) is the default allowance (QUOTA-14).
type PlannedCall struct {
	Ref              llm.ModelRef
	Stage            string
	Count            int
	CompletionTokens int64
	PromptTokens     int64
	// Units discriminates a non-token call; it must match the approved quote.
	Units *UnitBudget
	// Image declares an image-generation call (QUOTA-14); nil is a text call priced at the
	// model's pair.
	Image *ImageBudget
}

// ImageBudget is what an image-generation call may send besides its prompt.
type ImageBudget struct{ InputImages int }

// Start is one request to begin LLM work.
type Start struct {
	UserID string
	Plan   plan.Plan
	Kind   string
	JobID  string
	Calls  []PlannedCall
	// Approval is the ceiling and priced lines this work was approved for. Work of a kind
	// the root marked as needing one may not start without it.
	Approval *Reservation
	// AccessChecked says the caller already ran CheckModelAccess for this plan and these
	// calls, outside the transaction this hold joins, so Hold does not repeat its live
	// free-path fetch inside the writer (ARCH-10).
	AccessChecked bool
}

// Admission is the durable record of an admitted start and the credits held for it.
type Admission struct {
	AdmittedPlan              plan.Plan
	AdmittedModels            []AdmittedModel
	CancellationPolicyVersion int
	UserID                    string
	Kind                      string
	JobID                     string
	HoldCredits               int
	CreatedAt                 time.Time
	ApprovedMaxCredits        *int
	CoverageID                string
	DailyWindowStart          *time.Time
	BenefitWindowStart        *time.Time
	Rate                      plan.RateSnapshot
}

// AdmittedModel freezes the right to run one model at one stage for this job.
type AdmittedModel struct {
	Ref   llm.ModelRef `json:"ref"`
	Stage string       `json:"stage"`
	Grade string       `json:"grade"`
}

// TerminalOutcome is supplied by the job owner after its terminal state is durable.
// The zero value cannot authorize settlement, particularly a failure waiver.
type TerminalOutcome string

const (
	OutcomeSucceeded TerminalOutcome = "succeeded"
	OutcomeFailed    TerminalOutcome = "failed"
	OutcomeCancelled TerminalOutcome = "cancelled"
)

// Settlement records product charges separately from provider usage. A nil
// breakdown belongs to a historical or unpriced admission, never measured zero.
type Settlement struct {
	Credits                          int
	Reason                           TerminalOutcome
	ConfirmedCharge, CancellationFee *int
	Cause                            string
	CompensationCredits              int
	CompensationLotID                string
	CompensationExpiresAt            *time.Time
}

// JobCost keeps historical total accounting separate from confirmed priced evidence.
// Unknown provider cost must not become billable merely because a row exists.
type JobCost struct {
	TotalMicrousd     int64
	ConfirmedMicrousd int64
}

// LotDebit is how much of one hold came out of one lot. Settlement refunds against these
// rather than against the consumption order: by the time a job ends a lot may have
// expired or a new one opened, and refunding into the wrong lot would move credits
// between expiry dates.
type LotDebit struct {
	LotID             string
	Credits           int
	OriginCoverageID  string
	OriginWindowStart *time.Time
}

// LotKind separates the monthly grant from a bonus, from credits that were bought and from
// credits a redeemed voucher opened. It is not an authorization distinction. Consumption
// (QUOTA-12) spends every lot with an expiry first, whatever its kind, then never-expiring
// bonus, then purchased — so the kind matters to the order only for purchased credits — and
// the kind is what tells a renewal which lot it replaces.
type LotKind string

const (
	LotDaily        LotKind = "daily"
	LotMonthly      LotKind = "monthly"
	LotBonus        LotKind = "bonus"
	LotCompensation LotKind = "compensation"
	// LotPurchased is credits the account paid for. They never expire and they are the
	// last kind spent: a paid credit must be the last to burn.
	LotPurchased LotKind = "purchased"
	// LotVoucher is credits a redeemed voucher opened (QUOTA-58). They always expire, burn
	// with the other expiring lots, and a revocation expires them early.
	LotVoucher LotKind = "voucher"
)

// Lot is one grant of credits.
type Lot struct {
	ID            string
	UserID        string
	Kind          LotKind
	CoverageID    string
	WindowStart   *time.Time
	IssuanceCause string
	CorrelationID string
	Granted       int
	Remaining     int
	// ExpiresAt is nil for a grant that does not expire. Consumption spends every expiring
	// lot before any of those, so a lot that would otherwise lapse is spent first.
	ExpiresAt *time.Time
	CreatedAt time.Time
}

// Expired reports whether this lot no longer contributes to a balance at the given
// instant. Expiry is read-time rather than a scheduled sweep, so a balance is correct
// even if nothing ran at the boundary.
func (l Lot) Expired(at time.Time) bool {
	return l.ExpiresAt != nil && !at.Before(*l.ExpiresAt)
}

// Call is one completed provider call, as the context that made it saw it. The cost is
// not here: the ledger resolves it from the registry's prices so every row is priced by
// the same rule, whatever the caller happened to know.
type Call struct {
	UserID             string
	Kind               string
	JobID              string
	Stage              string
	Model              llm.ModelRef
	Usage              llm.Usage
	ReasoningTruncated bool
}

// Event is one ledger row.
type Event struct {
	UserID           string
	Kind             string
	JobID            string
	Stage            string
	Model            string
	PromptTokens     int64
	CompletionTokens int64
	// ReasoningTokens is the part of CompletionTokens the provider attributed to reasoning,
	// or 0 when it reported none. It is recorded for DIAGNOSIS — a model spending its whole
	// budget thinking and writing nothing was previously indistinguishable from one writing
	// a long post — and is deliberately not re-priced.
	ReasoningTokens    int64
	ReasoningTruncated bool
	CostMicrousd       int64
	CostSource         llm.CostSource
	CreatedAt          time.Time
	Units              *UnitEvent
}

// ReasoningSpendWindow is how far back the reasoning-spend signal looks. Long enough that a
// model curated last week still has evidence, short enough that a fixed effort shows its
// effect rather than being averaged away by the weeks before it.
const ReasoningSpendWindow = 14 * 24 * time.Hour

// PostStageCost is one successfully settled post generation's cost at one stage, with the
// rate the job was admitted at. It is the raw material of the per-post credit figure
// (QUOTA-64) and never leaves this context as it is: supplier cost is master-only.
type PostStageCost struct {
	JobID        string
	UserID       string
	Stage        string
	Model        llm.ModelRef
	CostMicrousd int64
	Rate         plan.RateSnapshot
}

// StageModel keys the per-post figure: one model at one stage.
type StageModel struct {
	Stage string
	Model llm.ModelRef
}

// RecentPostFigure is one model's recent per-post credits at one stage and the sample it
// came from. Eligible says whether that sample clears the product's floor.
type RecentPostFigure struct {
	Credits  int
	Posts    int
	Accounts int
}

func (f RecentPostFigure) Eligible() bool {
	return f.Posts >= plan.PostFigureMinPosts && f.Accounts >= plan.PostFigureMinAccounts
}

// ReasoningSpend is one model's recent completion-budget split at one stage, over the
// window the store defines. It is the published aggregate the curation surface reads.
type ReasoningSpend struct {
	Model                string
	Stage                string
	Calls                int64
	ReasoningTokens      int64
	CompletionTokens     int64
	ReasoningTruncations int64
}

// Balance is the account's spendable position. GetMyPlan returns it verbatim, so a client
// can explain a refusal without re-deriving a total it never summed.
type Balance struct {
	// Credits is the sum of Remaining over the unexpired lots. It is zero for an
	// unlimited account, which reads Unlimited instead.
	Credits   int
	Unlimited bool
	Lots      []Lot
	// RenewsAt is when the next monthly grant opens. It is the instant every refusal
	// names, so a user is never told "later" without being told when.
	RenewsAt      time.Time
	DailyGrant    int
	MonthlyBonus  int
	DailyResetsAt time.Time
	BonusResetsAt time.Time
	CoverageID    string
	CoverageEnd   time.Time
	BenefitStart  time.Time
	BenefitEnd    time.Time
}

// Coverage is the entitlement identity and tier history supplied by its owner. A zero
// End means an open-ended support assignment, never a card-funded subscription.
type Coverage struct {
	ID        string
	Anchor    time.Time
	End       time.Time
	Tier      plan.Plan
	DailyTier plan.Plan
}

type ExportWindow struct {
	UserID, CoverageID string
	Start, End         time.Time
	Allowance          int
}
