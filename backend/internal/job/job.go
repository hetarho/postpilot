// Package job owns durable long-running work and the in-process worker that consumes it.
package job

import (
	"errors"
	"fmt"
	"time"

	"github.com/postpilot/backend/internal/platform/ids"
)

const (
	KindGenerate     = "generate"
	KindRevise       = "revise"
	KindAnalyzeVoice = "analyze_voice"
	// KindCheckVoice is 검증: one write call in a voice on one of its answered prompts.
	KindCheckVoice      = "check_voice"
	KindModelExperiment = "model_experiment"
	KindExtractMemory   = "extract_memory"
	// KindStoryline writes a post's storyline from its material (스토리라인 먼저, 다시 만들기);
	// KindReviseStoryline rewrites it from the owner's request. Neither writes content (GEN-68,
	// GEN-69).
	KindStoryline       = "storyline"
	KindReviseStoryline = "revise_storyline"
	// KindObserve is 관찰하기 and 다시 관찰하기: it observes a post's attachments and writes their
	// observations and nothing else (GEN-89).
	KindObserve = "observe"
	// KindTemplateRequest is the template request (TMPL-58): one draft's name, description,
	// title area and body written by the 글 작성 모델. It belongs to the account alone — the
	// draft it writes into is the browser's, not a row.
	KindTemplateRequest        = "template_request"
	KindWritingVoiceCandidates = "writing_voice_candidates"

	StatusQueued    = "queued"
	StatusRunning   = "running"
	StatusDone      = "done"
	StatusFailed    = "failed"
	StatusCancelled = "cancelled"
)

func Terminal(status string) bool {
	return status == StatusDone || status == StatusFailed || status == StatusCancelled
}

var (
	ErrNotFound       = errors.New("job not found")
	ErrForbidden      = errors.New("job belongs to another user")
	ErrActiveConflict = errors.New("an active job already exists")
	ErrInvalidTarget  = errors.New("job target does not belong to user")
	// ErrDispatchRefused is a call that lost the race with the owner's cancellation: the
	// conditional authorization wrote no row, so no provider call may follow it.
	ErrDispatchRefused = errors.New("job dispatch was refused")
	// ErrVoiceUnavailable closes the lifecycle race between a service's active-voice
	// precheck and the durable insert. The database is the final arbiter.
	ErrVoiceUnavailable = errors.New("job voice is deleted or unknown")
)

// ErrAlreadyInProgress identifies the durable job a caller should attach to.
type ErrAlreadyInProgress struct {
	ActiveID string
}

func (e *ErrAlreadyInProgress) Error() string {
	return fmt.Sprintf("job %s is already in progress", e.ActiveID)
}

func (e *ErrAlreadyInProgress) Unwrap() error { return ErrActiveConflict }

// NewJob is the immutable input recorded before the worker is woken. VoiceID is the voice
// the work was started for, frozen here so the handler can recheck it when it finally runs
// and so voice-owned kinds are guarded per voice rather than per account. The job context
// only carries the id; it never reads voice tables.
type NewJob struct {
	CancellationPolicyVersion int
	// NonMetered work declares it will make no model call at all; only a kind whose owner
	// guarantees that may set it.
	NonMetered bool
	// DeferHold states that this kind reserves its credits later — once its owner has
	// approved what the work will cost — rather than at enqueue.
	DeferHold bool
	Kind      string
	UserID    string
	// Subjects are the things this job belongs to, in the owning context's own words.
	// Voice-owned work may carry two: the voice it writes into and the post that caused it.
	Subjects       []Subject
	Guards         []Guard
	ObserveModel   string
	WriteModel     string
	TargetLanguage string
	Payload        []byte
	// ExtraModels are refs the job will run that no stage column records — the two
	// candidates of an A/B comparison. They exist for the gate and are not persisted: the
	// experiment aggregate is where they are durable.
	ExtraModels []string
	// CallCounts states how many times a ref runs across the whole job. A ref absent from
	// the map runs once per slot it fills, which is what every kind but photo observation
	// and profile validation does. ZERO is a real answer, not a missing one: a generation
	// that reuses every stored observation makes no observation call. A caller stating a
	// count for a ref that fills more than one slot states the TOTAL, since the count is per
	// model rather than per slot.
	//
	// It exists because the credit hold prices every call the work will make: a job that
	// says one call and makes nine starts on credits the account turns out not to have,
	// and never pays the difference back — and one that says one call and makes none can
	// refuse an account that could have afforded the work.
	CallCounts map[string]int
	// PricingCalls is the exact priced shape supplied by an enqueue adapter that knows its
	// stages' completion budgets. Nil keeps the compatibility derivation above for work whose
	// calls still use the registry default. Entries with the same ref, budget and prompt size
	// collapse; different ones stay separate even when one model serves both stages.
	PricingCalls []PlannedCall
}

// plannedCalls are the refs this job will actually run, with how many times each, for the
// credit hold. Both stage choices are explicit inputs ([I3]); an empty one means the kind
// does not use that stage.
func (n NewJob) plannedCalls() []PlannedCall {
	if n.PricingCalls != nil {
		return normalizePlannedCalls(n.PricingCalls)
	}
	calls := make([]PlannedCall, 0, 2+len(n.ExtraModels))
	seen := make(map[string]int, 2+len(n.ExtraModels))
	for index, ref := range append([]string{n.ObserveModel, n.WriteModel}, n.ExtraModels...) {
		if ref == "" {
			continue
		}
		stated, given := n.CallCounts[ref]
		count := 1
		if given {
			count = max(stated, 0)
		}
		// Zero is a real answer, not a missing one: a generation that reuses every stored
		// observation makes no observation call, and holding for one would refuse a user who
		// can afford the work the job will actually do. A caller that states zero for a ref
		// filling more than one slot must state the TOTAL, for the reason below.
		if count == 0 {
			continue
		}
		// One ref chosen for two stages is one entry, not two: a stated count is how many
		// times that MODEL runs across the whole job, so applying it per slot would price
		// the same calls twice. An unstated ref still adds a call per slot it fills.
		if index, ok := seen[ref]; ok {
			if !given {
				calls[index].Count++
			}
			continue
		}
		seen[ref] = len(calls)
		stage := ""
		if index == 0 {
			stage = "observe"
		} else if index == 1 {
			stage = "write"
			if n.Kind == KindAnalyzeVoice || n.Kind == KindExtractMemory {
				stage = "analyze"
			}
		} else if n.Kind == KindModelExperiment {
			// Experiments supply their stage explicitly in PricingCalls. This
			// fallback is retained for older non-production queue fixtures.
			stage = ""
		}
		calls = append(calls, PlannedCall{Ref: ref, Stage: stage, Count: count})
	}
	return calls
}

func normalizePlannedCalls(input []PlannedCall) []PlannedCall {
	calls := make([]PlannedCall, 0, len(input))
	seen := make(map[struct {
		ref    string
		stage  string
		budget int
		prompt int
		image  bool
		images int
	}]int, len(input))
	for _, call := range input {
		if call.Ref == "" || call.Count <= 0 {
			continue
		}
		key := struct {
			ref    string
			stage  string
			budget int
			prompt int
			image  bool
			images int
		}{ref: call.Ref, stage: call.Stage, budget: call.CompletionTokens, prompt: call.PromptTokens, image: call.ImageCall, images: call.InputImages}
		if index, ok := seen[key]; ok {
			calls[index].Count += call.Count
			continue
		}
		seen[key] = len(calls)
		calls = append(calls, call)
	}
	return calls
}

// Job is the worker-facing record, including the kind-specific payload.
type Job struct {
	WaitExpiresAt *time.Time
	// Resume is attached only to an atomically claimed durable continuation.
	// It is internal execution context, not a new public status or payload.
	Resume                    *Continuation
	CancelRequestedAt         *time.Time
	CancellationPolicyVersion int
	DispatchReady             bool
	ID                        string
	Kind                      string
	UserID                    string
	Subjects                  []Subject
	Status                    string
	Stage                     string
	ProgressDone              int
	ProgressTotal             int
	Failure                   *Failure
	ObserveModel              string
	WriteModel                string
	TargetLanguage            string
	Payload                   []byte
	CreatedAt                 time.Time
	UpdatedAt                 time.Time
	StartedAt                 *time.Time
	FinishedAt                *time.Time
}

// JobSummary is the public view returned to other contexts and the RPC edge.
type JobSummary struct {
	WaitExpiresAt *time.Time
	// CanCancel is the queue's own answer, not the client's to infer: the cancellation
	// rule lives at the composition root and the summary is where it becomes visible.
	CanCancel                 bool
	CancelRequestedAt         *time.Time
	CancellationPolicyVersion int
	FinishedAt                *time.Time
	ID                        string
	Kind                      string
	UserID                    string
	Subjects                  []Subject
	Status                    string
	Stage                     string
	ProgressDone              int
	ProgressTotal             int
	Failure                   *Failure
	ObserveModel              string
	WriteModel                string
	TargetLanguage            string
	CreatedAt                 time.Time
	UpdatedAt                 time.Time
}

func (q *Queue) summarize(found Job) *JobSummary {
	out := &JobSummary{
		WaitExpiresAt:     found.WaitExpiresAt,
		CanCancel:         q.canCancel(found),
		CancelRequestedAt: found.CancelRequestedAt, CancellationPolicyVersion: found.CancellationPolicyVersion,
		ID: found.ID, Kind: found.Kind, UserID: found.UserID, Subjects: cloneSubjects(found.Subjects),
		Status: found.Status, Stage: found.Stage, ProgressDone: found.ProgressDone,
		ProgressTotal: found.ProgressTotal, Failure: cloneFailure(found.Failure),
		ObserveModel: found.ObserveModel, WriteModel: found.WriteModel, TargetLanguage: found.TargetLanguage,
		CreatedAt: found.CreatedAt, UpdatedAt: found.UpdatedAt, FinishedAt: found.FinishedAt,
	}
	if q.detailsProtected(found.Kind) {
		out.ObserveModel, out.WriteModel = "", ""
		if out.Failure != nil {
			out.Failure.Params, out.Failure.TechnicalDetail = nil, ""
		}
	}
	return out
}

// canCancel reports whether the owner may still stop this job right now.
func (q *Queue) canCancel(found Job) bool {
	if q == nil || q.cancellation == nil || Terminal(found.Status) || found.CancelRequestedAt != nil {
		return false
	}
	return q.cancellation.Kind(found.Kind) && q.cancellation.Allowed(found.Kind, found.CancellationPolicyVersion)
}

func newID() string {
	id, err := ids.NewHex128()
	if err != nil {
		panic("job: cannot read random bytes for a job id: " + err.Error())
	}
	return id
}
