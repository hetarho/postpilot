package main

import (
	"github.com/postpilot/backend/internal/authoring"
	"github.com/postpilot/backend/internal/clip"
	experimentapp "github.com/postpilot/backend/internal/experiment/app"
	"github.com/postpilot/backend/internal/job"
	jobstore "github.com/postpilot/backend/internal/job/store"
	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/post"
	"github.com/postpilot/backend/internal/template"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/voice"
	"github.com/postpilot/backend/internal/voice/spoken"
)

// jobKinds is what the queue's store is told about the work it holds. Clip work exists as
// a row while its owner is still deciding whether to pay for it, so nothing may pick it
// up until they approve (Deferred); an owner may stop any of it and a template request
// (Cancellable — no schema CHECK repeats it, so this is the only such list); and the
// charged kinds authorize every model call against that stop (Authorized). FirstStages is
// the stage each kind's handler reports first, which the dispatcher writes as it picks the
// job up: charged clip work prepares its sources before its hold (clip/app's Reserve accepts
// only a job in `prepare`), voice learning analyzes, and a 검증 or a revision writes; every
// other kind starts in `observe`. The store is given the lists, so its SQL names no product.
func jobKinds() jobstore.Kinds {
	return jobstore.Kinds{
		Deferred:    []string{experimentapp.WritingTestJobKind, clip.JobKindSpeech, clip.JobKindGenerate, clip.JobKindRender, clip.JobKindSampleBrowserRender, clip.JobKindRevise, clip.JobKindStoryline, clip.JobKindReviseStoryline, clip.JobKindAnalyze, clip.JobKindUploadText},
		Cancellable: []string{experimentapp.WritingTestJobKind, clip.JobKindSpeech, clip.JobKindGenerate, clip.JobKindRender, clip.JobKindSampleBrowserRender, clip.JobKindRevise, clip.JobKindStoryline, clip.JobKindReviseStoryline, clip.JobKindAnalyze, clip.JobKindUploadText, job.KindTemplateRequest, template.HeadingSuggestionJobKind, thumbnail.RunJobKind, job.KindWritingVoiceCandidates, authoring.JobKind, spoken.JobKindDesign, spoken.JobKindConfirm, spoken.JobKindProbe},
		Authorized:  []string{experimentapp.WritingTestJobKind, template.HeadingSuggestionJobKind, thumbnail.RunJobKind, clip.JobKindSpeech, clip.JobKindGenerate, clip.JobKindRevise, clip.JobKindStoryline, clip.JobKindReviseStoryline, clip.JobKindAnalyze, clip.JobKindUploadText, spoken.JobKindDesign, spoken.JobKindConfirm, spoken.JobKindProbe, job.KindWritingVoiceCandidates, authoring.JobKind},
		FirstStages: map[string]string{
			experimentapp.WritingTestJobKind: "writing_test",
			clip.JobKindSpeech:               "speech",
			spoken.JobKindDesign:             spoken.JobKindDesign, spoken.JobKindConfirm: spoken.JobKindConfirm, spoken.JobKindProbe: spoken.JobKindProbe,
			clip.JobKindUploadText: "prepare", clip.JobKindGenerate: "prepare", clip.JobKindRevise: "prepare", clip.JobKindStoryline: "prepare", clip.JobKindReviseStoryline: "prepare", clip.JobKindAnalyze: "prepare",
			template.HeadingSuggestionJobKind: "write", thumbnail.RunJobKind: llm.StageNameThumbnail, job.KindAnalyzeVoice: "analyze", job.KindCheckVoice: "write", job.KindRevise: "write", job.KindWritingVoiceCandidates: "write", authoring.JobKind: "write",
		},
	}
}

// approvedCeilingKinds is the work the ledger may not start without an approved credit
// ceiling: a clip generation and an owner's revision each quote their whole run before
// the first model call (CLIP-19, CLIP-132). A render spends nothing and never reserves.
func approvedCeilingKinds() []string {
	return []string{clip.JobKindGenerate, clip.JobKindRevise, clip.JobKindStoryline, clip.JobKindReviseStoryline, clip.JobKindAnalyze, clip.JobKindUploadText}
}

// ownerCancellableKinds is work admitted without an approved ceiling that its owner may still
// stop: the template request (TMPL-63). Its settlement charges confirmed usage only (QUOTA-49).
func ownerCancellableKinds() []string {
	return []string{experimentapp.WritingTestJobKind, job.KindTemplateRequest, template.HeadingSuggestionJobKind, thumbnail.RunJobKind, job.KindWritingVoiceCandidates, authoring.JobKind}
}

// jobCancellation is the one rule the queue asks before it accepts a stop: the clip work below,
// and a template request under the cancellation policy it was enqueued with. A template request
// belongs to the account alone, so it is stopped through CancelOwned and never through a project.
type jobCancellation struct{ clip clipCancellation }

func (c jobCancellation) Kind(kind string) bool {
	return kind == experimentapp.WritingTestJobKind || kind == job.KindTemplateRequest || kind == template.HeadingSuggestionJobKind || kind == thumbnail.RunJobKind || kind == job.KindWritingVoiceCandidates || kind == authoring.JobKind || spoken.IsJobKind(kind) || c.clip.Kind(kind)
}

func (c jobCancellation) Allowed(kind string, cancellationPolicyVersion int) bool {
	if spoken.IsJobKind(kind) {
		return cancellationPolicyVersion == 1
	}
	if kind == experimentapp.WritingTestJobKind || kind == job.KindTemplateRequest || kind == template.HeadingSuggestionJobKind || kind == thumbnail.RunJobKind || kind == job.KindWritingVoiceCandidates || kind == authoring.JobKind {
		return cancellationPolicyVersion == templateRequestCancellationPolicy
	}
	return c.clip.Allowed(kind, cancellationPolicyVersion)
}

// templateRequestCancellationPolicy is the one cancellation policy version the queue honours,
// carried by every template request it holds.
const templateRequestCancellationPolicy = 1

// clipCancellation is the rule the queue asks before it accepts a stop: a render and a
// browser render's sampling may always be stopped because they spend nothing, and
// charged clip work only under the cancellation policy this build honours and the
// owner approved.
type clipCancellation struct{}

func (clipCancellation) Kind(kind string) bool { return clip.IsJobKind(kind) }

func (clipCancellation) Allowed(kind string, cancellationPolicyVersion int) bool {
	if kind == clip.JobKindRender || kind == clip.JobKindSampleBrowserRender {
		return true
	}
	return clip.ChargedJobKind(kind) && cancellationPolicyVersion == clip.CancellationPolicyVersion
}

// voiceOwnedKind identifies personalization work whose writes are serialized per voice,
// even when the job also points at the post or source that caused the work. It lives
// beside the adapters that enqueue that work: the queue is told which guards to run, it
// does not know which kind belongs to whom.
func voiceOwnedKind(kind string) bool {
	switch kind {
	case job.KindAnalyzeVoice, job.KindCheckVoice:
		return true
	default:
		return false
	}
}

// postContentWork identifies the work that writes a post's content or observations when it
// completes: generation, revision and a model comparison, whose editor-origin verdict may apply
// its winner. The post context cannot see a comparison's origin, so every comparison counts. It
// is what makes saving a published address wait (post.ErrPostBusy), while work that only learns
// from a post — voice learning, memory extraction, a rule comparison — does not.
func postContentWork(kind string) bool {
	switch kind {
	case job.KindGenerate, job.KindRevise, job.KindModelExperiment:
		return true
	default:
		return false
	}
}

// postVoiceWork states what a post/voice job is attached to and which conflicts refuse
// it, in the order the queue checks them: one job at a time per post for its owner, and
// voice-owned work additionally one per (voice, kind). A voice-owned job that also names
// the post that caused it satisfies both.
func postVoiceWork(kind, userID, postSlug, voiceID string) ([]job.Subject, []job.Guard) {
	var subjects []job.Subject
	var guards []job.Guard
	if postSlug != "" {
		subject := job.Subject{Dimension: post.JobSubject, ID: postSlug}
		subjects = append(subjects, subject)
		guards = append(guards, job.Guard{Subject: subject, Filter: job.Filter{UserID: userID}})
	}
	if voiceID != "" {
		subject := job.Subject{Dimension: voice.JobSubject, ID: voiceID}
		subjects = append(subjects, subject)
		if postSlug == "" || voiceOwnedKind(kind) {
			guards = append(guards, job.Guard{Subject: subject, Filter: job.Filter{Kind: kind}})
		}
	}
	return subjects, guards
}

func ordinaryPostWriteKinds() []string {
	return []string{job.KindGenerate, job.KindRevise, job.KindStoryline, job.KindReviseStoryline, job.KindObserve}
}
func postContentKinds() []string {
	return []string{job.KindGenerate, job.KindRevise, job.KindModelExperiment}
}
