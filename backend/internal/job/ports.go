package job

import (
	"context"
	"time"
)

// Admitter authorizes one job start and records it. Declared here because Enqueue is the
// single seam every LLM-consuming kind passes through — gating it anywhere else would
// mean seven gates that must be kept in step.
//
// The queue stays plan-ignorant: it hands over the refs the job will run as strings and
// lets the implementation (internal/usage, wired in cmd/api) decide. Admit must write
// nothing when it refuses, and Release undoes an admission whose job row then failed to
// insert.
type Admitter interface {
	Hold(ctx context.Context, start Start) error
	Release(ctx context.Context, jobID string)
	// Settle receives the persisted terminal status, never a handler's tentative outcome.
	// It reconciles a finished job's hold against what it actually spent. It takes no
	// error: a hold that cannot be settled must not turn a finished job into a failed one,
	// so the adapter logs and the boot sweep retries.
	Settle(ctx context.Context, jobID, terminalStatus string)
	// OpenHolds lists jobs whose hold has not been reconciled yet. The queue matches them
	// against its own rows, so the ledger never has to read the job table.
	OpenHolds(ctx context.Context) ([]string, error)
}

// Start is what the gate needs to know about a job about to be created.
type Start struct {
	UserID string
	Kind   string
	JobID  string
	Calls  []PlannedCall
}

// PlannedCall is one model the job will run, how many times, and the completion budget each
// call will actually be sent. A zero budget is the deliberate compatibility fallback for a
// caller whose stage still uses the registry default.
//
// PromptTokens is the prompt size a caller that knows it declares (a voice analysis, whose
// prompt is every 학습 글); zero leaves the ledger's default prompt allowance, and a size
// below that allowance is priced at the allowance (QUOTA-14).
type PlannedCall struct {
	Ref              string
	Stage            string
	Count            int
	CompletionTokens int
	PromptTokens     int
	// ImageCall declares an image-generation call, and InputImages the images it may send
	// (QUOTA-14). The owning context declares it; a model's image output never implies it.
	ImageCall   bool
	InputImages int
}

// Store is the persistence behavior the queue needs. SQL rows stop in store/.
type Store interface {
	Insert(ctx context.Context, found Job) error
	PickNextQueued(ctx context.Context, now time.Time) (Job, error)
	UpdateProgress(ctx context.Context, id, stage string, done, total int, now time.Time) error
	Finish(ctx context.Context, id, status string, failure *Failure, now time.Time) error
	FailQueued(ctx context.Context, id, userID string, failure Failure, now time.Time) (bool, error)
	SweepRunning(ctx context.Context, failure Failure, now time.Time) (int64, error)
	// ActiveFor and LatestFor address a job by the subject it belongs to; the store maps
	// the dimension to its column and refuses one it does not know.
	ActiveFor(ctx context.Context, subject Subject, filter Filter) (*Job, error)
	LatestFor(ctx context.Context, subject Subject, filter Filter) (*Job, error)
	// ActiveUnattached guards work that belongs to no subject: one per user and kind.
	ActiveUnattached(ctx context.Context, userID, kind string) (*Job, error)
	// Activate releases a deferred-dispatch job; SweepUnactivated fails the ones boot finds
	// still waiting. Which kinds defer is the store's construction-time answer.
	Activate(ctx context.Context, userID, id string) (bool, error)
	SweepUnactivated(ctx context.Context, failure Failure) (int64, error)
	GetByID(ctx context.Context, id string) (Job, error)
	// SavePayload replaces a RUNNING job's payload with what its handler produced. Only a
	// kind whose result lives on the row uses it (see Queue.SaveResult).
	SavePayload(ctx context.Context, id string, payload []byte, at time.Time) (bool, error)
	ClearFinishedPayload(ctx context.Context, userID, id, kind string, at time.Time) (bool, error)
}

// EnqueueIdentityStore commits a caller-stable identity and its job together.
// The fingerprint survives private payload deletion; a receipt without a job is
// a conflict, never permission to reserve or dispatch the work again.
type EnqueueIdentityStore interface {
	ClaimEnqueueIdentity(context.Context, EnqueueIdentity, time.Time) error
	InsertWithIdentity(context.Context, Job, EnqueueIdentity) error
	GetEnqueueIdentity(context.Context, string) (EnqueueIdentity, error)
	AbandonEnqueueIdentity(context.Context, string) (bool, error)
}

type EnqueueIdentity struct {
	JobID, UserID, Fingerprint string
	Committed                  bool
	Abandoned                  bool
}
