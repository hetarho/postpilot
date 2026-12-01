// Package config loads process configuration from the environment. It is the only
// place that reads os.Getenv — everything else takes a *Config.
package config

import (
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

// sessionTTL is how long a session stays valid after login. Fixed at 30 days by the
// PRD (F-1), so it is a constant rather than an env var — an operator who changes it
// per environment changes a product rule, not a deployment detail.
const sessionTTL = 720 * time.Hour

// Presigned URL lifetimes. Short on purpose: a leaked URL is a leaked object for as
// long as it lives, and both are re-minted on demand (PUT at upload time, GET on every
// GetPost), so nothing breaks by expiring.
const (
	presignPutTTL = 10 * time.Minute
	presignGetTTL = 10 * time.Minute
)

// orphanMinAge is the grace period before the sweep may delete an object that has no
// database row. It is not zero because an upload in flight has an object and no row
// yet — deleting it would race the user's own PUT.
const orphanMinAge = time.Hour

// maxImageBytes is the largest object accepted as a photo.
//
// The browser converts to ~200 KB before uploading, so this is not a limit anyone hits
// by accident. It exists because a presigned PUT is a URL an authenticated client can
// use however it likes, and the browser's own cap cannot be trusted on the server side.
const maxImageBytes int64 = 10 << 20 // 10 MiB

// maxVideoBytes is the largest object accepted as a video.
//
// It is the ceiling the browser gate also enforces (VIDEO-3), repeated here for the same
// reason maxImageBytes is: a presigned PUT is a URL an authenticated client can use however
// it likes. Nothing is transcoded, so this is the size of the file the user picked.
const maxVideoBytes int64 = 200 << 20 // 200 MiB

// maxPhotosPerPost caps how many photos one post may hold.
//
// It exists for the credit hold, not for storage: observation batches photos, so the
// number of model calls a generate job makes — and therefore the credits it must reserve
// before it starts — grows with the photo count. Without a ceiling the worst case a hold
// has to price is unbounded.
const maxPhotosPerPost = 30

// llmStageTimeout bounds one provider call. Generation takes 30 s – 2 min and a long
// draft can take longer on a slow model (PRD §6.6); the API is a long-lived container,
// so the bound exists to fail a hung call, not to fit a platform limit.
const llmStageTimeout = 5 * time.Minute

// catalogTTL is how long the provider's own model list is trusted in memory. The list
// changes when the provider publishes a model, so minutes are the right unit; an operator
// who cannot wait presses 새로고침, which bypasses it.
const catalogTTL = 5 * time.Minute

// catalogFetchTimeout bounds the catalog read. It is one static JSON document over the
// public internet, so a read that has not finished in this long is not going to.
const catalogFetchTimeout = 15 * time.Second

// llmMaxTokensDefaultFallback is the completion cap sent when a caller expresses no need of
// its own. Large enough for a full blog draft; a caller with a smaller output (an
// observation, a style analysis) passes its own through LLMCompletionBudget.
//
// It is only the DEFAULT: `LLM_MAX_TOKENS_DEFAULT` resolves it, so an installation that has
// measured its own models can move it without a code edit (ARCH-21).
const llmMaxTokensDefaultFallback = "8192"

// The per-stage completion budget policy. Reasoning and visible output share one budget, so
// a stage given the writer's headroom that does not need it hands a reasoning model room to
// fill (the 2026-09-03 observation failure: 647-733 tokens became 8,192, the cap).
//
// Every number lives here. The generation context receives the policy and never a literal.
const (
	// observeBudgetPerPhoto is one photo's structured entry — scene, mood, visible text and a
	// short object list — with room for the JSON envelope. The observation budget scales with
	// OBSERVE_BATCH_SIZE because that is how many entries one call returns; a fixed number
	// would truncate the moment an operator raised the batch.
	observeBudgetPerPhoto = 512
	// observeBudgetFloor keeps a batch of one from being squeezed below a usable entry.
	observeBudgetFloor = 1024
	// writeBudgetPerChar is completion tokens per requested character of Korean prose. A
	// Korean character is roughly one token in these tokenizers; the JSON envelope, headings,
	// tags and the reasoning that SHARES this budget are why the ratio is well above 1.
	writeBudgetPerChar = 4
	// Native-effort models spend reasoning tokens inside the same completion cap. Doubling
	// only their writing budget leaves a full ordinary writing budget visible after an
	// 8,116-token reasoning pass against the former 8,192 floor.
	writeReasoningHeadroomFactor = 2
	// A model that reasons spends its thinking inside the observation cap too, and the ones
	// with no effort control think freely: measured 261117, four of them used the whole
	// 2,048-token batch budget before writing an entry, while the finished entries took
	// 359-526 tokens. Four times the batch budget is the clip observer's 8,192 (MODEL-100).
	observeReasoningHeadroomFactor = 4
	// writeBudgetCeilingFactor bounds a derived budget at this multiple of the configured
	// fallback. It exists so a mistyped target length cannot ask a provider for an
	// effectively unbounded completion, and it is a multiple rather than its own number so
	// one env value still moves the whole policy.
	writeBudgetCeilingFactor = 4
)

// StorylineCompletionAllowance is what the direct write adds to its budget for the storyline it
// answers first (GEN-67): a few hundred output tokens a write already at the 8,192 floor has no
// room for. It is added to what the target length derives, so the post keeps its own budget.
const StorylineCompletionAllowance = 1024

// The queue is deliberately single-consumer at this scale: SQLite has one writer and
// parallel provider calls would only make rate limits and ordering less predictable.
const WorkerConcurrency = 1

// ExperimentCandidateConcurrency is the concurrency bound, not the pair width: one comparison
// runs two to five candidates, and at most this many call providers at once.
const ExperimentCandidateConcurrency = 2

// LLMCompletionBudget is what each stage asks the provider for, so the stages stop sharing
// one constant. It is code-owned for the same reason the reasoning policy is: a stage's
// budget is a property of the work, not of the deployment. What the deployment owns is the
// FALLBACK (LLMMaxTokensDefault), which is both the writer's floor and the base of its
// ceiling.
type LLMCompletionBudget struct {
	// Observe is one observation batch's cap, derived from the batch size.
	Observe int
	// WriteFloor is the smallest writing budget — the configured fallback, so a post that
	// requested no length is sent exactly what every call was sent before this policy
	// existed. It was raised to 8,192 to stop write-stage truncation (GEN-22), and this must
	// never quietly walk it back.
	WriteFloor int
	// WritePerChar scales the writing budget by the post's requested character count.
	WritePerChar int
	// Ceiling bounds a derived budget from above.
	Ceiling int
}

// Write is the writing stage's budget for a post's requested target length plus the storyline
// allowance. No target keeps the floor; a longer requested draft is given more room, bounded by
// the ceiling so a mistyped target cannot ask a provider for an unbounded completion.
func (b LLMCompletionBudget) Write(targetLength *int, nativeEffort bool) int {
	return b.withReasoningHeadroom(min(b.forChars(charsOf(targetLength))+StorylineCompletionAllowance, b.Ceiling), nativeEffort)
}

// Revise is a revision's budget. A revision re-emits the WHOLE PostContent, so what it must
// fit is the larger of the existing content and any requested length — a long post with no
// target would otherwise be handed the floor and truncate deterministically.
func (b LLMCompletionBudget) Revise(contentChars int, targetLength *int, nativeEffort bool) int {
	return b.withReasoningHeadroom(b.forChars(max(contentChars, charsOf(targetLength))), nativeEffort)
}

// Short is the budget of a short structured answer whose visible output fits the floor — a
// storyline's paragraphs, a template request's four fields. Neither grows with a target length,
// so there is no per-character scaling; what a native-effort model reasons with still shares the
// cap, so it gets the writer's headroom (GEN-22).
func (b LLMCompletionBudget) Short(nativeEffort bool) int {
	return b.withReasoningHeadroom(min(b.WriteFloor, b.Ceiling), nativeEffort)
}

// Observation is one observation batch's budget, independent of the writer's. An observer
// that reasons gets the observation headroom (MODEL-100), bounded by the ceiling.
func (b LLMCompletionBudget) Observation(reasons bool) int {
	if !reasons {
		return b.Observe
	}
	return min(b.Observe*observeReasoningHeadroomFactor, b.Ceiling)
}

func (b LLMCompletionBudget) forChars(chars int) int {
	budget := b.WriteFloor
	if derived := chars * b.WritePerChar; derived > budget {
		budget = derived
	}
	return min(budget, b.Ceiling)
}

func (b LLMCompletionBudget) withReasoningHeadroom(budget int, nativeEffort bool) int {
	if !nativeEffort {
		return budget
	}
	return min(budget*writeReasoningHeadroomFactor, b.Ceiling)
}

func charsOf(targetLength *int) int {
	if targetLength == nil || *targetLength <= 0 {
		return 0
	}
	return *targetLength
}

func defaultLLMCompletionBudget(fallback, observeBatchSize int) LLMCompletionBudget {
	observe := observeBatchSize * observeBudgetPerPhoto
	return LLMCompletionBudget{
		Observe:      max(observe, observeBudgetFloor),
		WriteFloor:   fallback,
		WritePerChar: writeBudgetPerChar,
		Ceiling:      fallback * writeBudgetCeilingFactor,
	}
}

// WorkerPollInterval is the fallback for a missed in-process wake signal.
const WorkerPollInterval = time.Second

// ThrottleSweepInterval bounds how long expired per-IP windows remain in memory when
// their key is never read again.
const ThrottleSweepInterval = time.Minute

// BillingTickInterval bounds how late an in-process renewal can run after its anchor.
// The durable next_grant_at column and the boot pass cover process restarts.
const BillingTickInterval = 10 * time.Minute

// TemplateCeilings are the template field ceilings, counted in Unicode scalar values like the
// voice sample minimum. They are env-owned rather than constants because a template that is too
// short to be useful is a per-account editorial judgement, not a product rule. The struct is
// field-for-field identical to template.Ceilings, so the composition root converts one into
// the other and a field added to either stops both builds.
//
// MaxPerAccount stays server-side: it is a storage guard.
type TemplateCeilings struct {
	NameMaxChars        int
	DescriptionMaxChars int
	BodyMaxChars        int
	// TitleAreaMaxChars bounds a template's title area (TMPL-50). A title is one line of a
	// post, so its source is bounded like a short field rather than like the body.
	TitleAreaMaxChars int
	MaxPerAccount     int
	// PhotoRowMax is the largest `count` a photo position may carry — how many photos the author
	// suggests standing together there as one group (TMPL-38), which defaults to the group cap (3). It is env because the browser mirrors it as
	// VITE_TEMPLATE_PHOTO_ROW_MAX and both sides have to move together.
	PhotoRowMax int
	// The data-field ceilings (TMPL-43): a field's title and how many fields one body may
	// declare. Both are mirrored in the browser — the title as a live counter, the count as the
	// refusal the builder states — so they are env on both sides like PhotoRowMax.
	AskLabelMaxChars int
	AskMaxPerBody    int
}

// TemplateRequestLimits bound a template request (TMPL-58 … TMPL-61): what the owner may type
// into the request box, how many times a rule-breaking answer goes back to the model, and how
// much of the separated 지침 material the result lists. MaxChars is mirrored in the browser as
// VITE_TEMPLATE_REQUEST_MAX_CHARS for the box's live counter; the other three are server-only.
type TemplateRequestLimits struct {
	MaxChars       int
	CorrectionsMax int
	WishesMax      int
	WishMaxChars   int
}

// Config is the fully-resolved process configuration.
type Config struct {
	MediaInternalAddr      string
	MediaStorageEndpoint   string
	MediaWorkerCredentials map[string]string
	MediaWorkerRoles       map[string]string
	// Port the HTTP server listens on.
	Port string
	// CORSOrigin is the single browser origin allowed to call the API. In production
	// this is the frontend origin for THIS environment; locally it is the Vite dev server.
	CORSOrigin string
	// ClientIPHeader names the one ingress-owned address header the auth limiter may
	// trust. Empty means the direct TCP peer and is the safe default without a proxy.
	ClientIPHeader string
	// DBPath is the SQLite file. Relative paths resolve against the process working
	// directory: `/` in the production image (volume `./data:/data`) and `/app` in the
	// dev container.
	DBPath string
	// SessionTTL is how long a session is valid after login.
	SessionTTL time.Duration
	// MailDriver selects the delivery edge. Local development logs complete messages;
	// production uses Resend's HTTPS API.
	MailDriver   string
	ResendAPIKey string
	MailFrom     string
	// Google sign-in is optional, but a half-configured OAuth client is never useful.
	GoogleClientID     string
	GoogleClientSecret string
	// Fixed-KRW billing requires the Toss key pair. The independent Eximbank key
	// remains optional for AI credit pricing and does not gate checkout.
	TossSecretKey  string
	TossClientKey  string
	EximAPIKey     string
	BillingEnabled bool

	// R2Endpoint is the S3-compatible endpoint for operations made by the API process.
	R2Endpoint string
	// R2PublicEndpoint is the endpoint presigned URLs are minted against — the one the
	// BROWSER will call. It is separate because a signature covers the Host header, so a
	// URL signed for a name only the API can resolve is rejected when the browser sends
	// it. In production both are the same R2 endpoint and this is left unset; in local
	// dev the API reaches MinIO at `minio:9000` while the browser reaches `localhost:9000`.
	R2PublicEndpoint  string
	R2AccessKeyID     string
	R2SecretAccessKey string
	R2Bucket          string

	// PresignPutTTL bounds an upload URL; it is also how long the uploads row is valid.
	PresignPutTTL time.Duration
	// PresignGetTTL bounds a view URL. The frontend never persists one.
	PresignGetTTL                                 time.Duration
	ClipSourceBatchTTL                            time.Duration
	ClipQuoteTTL                                  time.Duration
	ClipSourceSweepInterval                       time.Duration
	ClipWorkRoot, ClipFFmpegPath, ClipFFprobePath string
	ClipResvgPath                                 string
	// Every bundled font file CDS-17 names, keyed as RenderConfig.FontPaths is.
	ClipFontPaths                                                      map[string]string
	ClipOverlayDir                                                     string
	ClipWorkStaleAge, ClipMediaTimeout                                 time.Duration
	ClipMediaLeaseTTL, ClipMediaWaitTimeout, ClipMediaStageTimeout     time.Duration
	ClipAnalysisVerificationActive, ClipAnalysisVerificationPerAccount int
	ClipAnalysisVerificationWaiting                                    *int
	ClipServerRenderActive, ClipServerRenderPerAccount                 int
	ClipServerRenderWaiting                                            *int
	ClipMediaMaxAttempts                                               int
	// How many threads one ffmpeg may take. libx264 above one thread is not
	// bit-exact, so raising the encoder moves delivered bytes (CLIP-124,
	// CLIP-125) — production leaves these at 1 and 2. They are settings because a
	// dev box has cores the production box does not and no byte to reproduce;
	// docker-compose.yml raises them there.
	ClipEncodeThreads, ClipDecodeThreads int

	// OrphanSweepInterval is how often unconfirmed uploads and stray objects are cleaned
	// up. The PRD leaves the cadence undecided (§9.5); daily is the provisional default.
	OrphanSweepInterval time.Duration
	// OrphanMinAge is the grace period before an object with no row may be deleted.
	OrphanMinAge time.Duration
	// MaxImageBytes is the largest object recorded as a photo.
	MaxImageBytes int64
	// MaxPhotosPerPost caps how many photos one post may hold.
	MaxPhotosPerPost int
	// MaxVideoBytes is the largest object recorded as a video.
	MaxVideoBytes int64
	// MaxVideosPerPost and MaxVideoSeconds are the two halves of what keeps one observe
	// call inside the credit hold's prompt assumption (QUOTA-14): video tokenizes by
	// duration, so three clips of a minute is the worst case the hold prices. They are env
	// rather than constants because the browser mirrors them through VITE_* and an
	// installation that raises one has to raise both sides together.
	MaxVideosPerPost int
	MaxVideoSeconds  int

	// ProvidersConfig is the path of providers.yaml — the provider connection (PRD §6.4).
	// The file names the env var the API key is read from; it never holds a key itself, and
	// it no longer lists models (those are curated rows, MODEL-10).
	ProvidersConfig string
	// CatalogTTL is how long one read of the provider's own model list is served from
	// memory. Only the operator's curation screen reaches that list at all.
	CatalogTTL time.Duration
	// CatalogFetchTimeout bounds that read. It is much shorter than a model call: this is
	// one static JSON document, and the screen degrades to curated rows when it does not
	// arrive.
	CatalogFetchTimeout time.Duration
	// LLMStageTimeout bounds one provider call.
	LLMStageTimeout time.Duration
	// LLMMaxTokensDefault is the completion cap when a caller sets none, and the ceiling
	// every derived per-stage budget is bounded by.
	LLMMaxTokensDefault int
	// LLMCompletionBudget is the per-stage budget policy the generation context asks for.
	LLMCompletionBudget LLMCompletionBudget
	// ObserveBatchSize is the number of photos sent to one observation call.
	ObserveBatchSize int
	// ExperimentContentRetention starts after a verdict/dismissal and bounds how long
	// private inputs and candidate output remain stored.
	ExperimentContentRetention time.Duration
	// ExperimentSweepInterval is how often terminal experiment content is purged.
	ExperimentSweepInterval time.Duration
	// WritingTestPhotoTTL is how long a photo uploaded to a photo observation test may wait
	// unattached; zero (unset) means the experiment context's own default.
	WritingTestPhotoTTL time.Duration
	// Template holds the template field ceilings (TEMPLATE_*), which the composition root
	// converts into template.Ceilings.
	Template TemplateCeilings
	// Zero leaves the corresponding thumbnail context default in force.
	ThumbnailNameMaxChars    int
	ThumbnailRequestMaxChars int
	// TemplateAskValueMaxChars bounds one data-field answer's text (TMPL-43). Only post
	// reads it, so it stays beside the ceilings rather than in them; the browser mirrors it as
	// a live counter.
	TemplateAskValueMaxChars int
	// TemplateRequest bounds the in-app template request (TEMPLATE_REQUEST_*).
	TemplateRequest TemplateRequestLimits

	// Writing-guideline ceilings. GuidelineTextMaxChars bounds one authored rule;
	// GuidelineMaxPerAccount bounds how many an account may hold, because every applicable
	// guideline is injected into every prompt — the cap is a prompt-size guard, not a
	// storage one, so it stays server-side and the frontend only relays the refusal.
	GuidelineTextMaxChars  int
	GuidelineMaxPerAccount int
	// GuidelineTitleMaxChars bounds a guideline's optional title, the list's name for the rule
	// (GUIDE-46). The browser mirrors it; the title never reaches a prompt.
	GuidelineTitleMaxChars int
	// GuidelineCandidateMaxPending bounds how many pending candidates an account may hold.
	// Recording stops at the bound rather than evicting the oldest, so nothing the user
	// might still approve is discarded on their behalf. Server-side only: the frontend
	// relays the refusal instead of predicting it, as it already does for the cap above.
	GuidelineCandidateMaxPending int

	// Memory ceilings (MEM r1). MemoryTextMaxChars and MemoryTagsMax bound one authored
	// fact; MemoryMaxPerAccount is the hard cap at which nothing is saved and nothing is
	// evicted; MemoryInjectMax bounds how many the write prompt may carry, because every
	// selected memory is prompt text. All four are mirrored in the browser as VITE_* so the
	// counters and the refusals the screens state are the server's numbers, not a copy.
	MemoryTextMaxChars  int
	MemoryTagsMax       int
	MemoryMaxPerAccount int
	MemoryInjectMax     int
}

// Load reads the environment, falling back to a repo-root .env when present so a
// bare `go run ./cmd/api` behaves like the compose service. A missing .env is not an
// error (containers get real env vars); only a malformed one is.
func Load() (*Config, error) {
	// Ignore "file not found" — godotenv returns it as a plain *PathError and there is
	// nothing to load in a container.
	if _, err := os.Stat("../.env"); err == nil {
		if err := godotenv.Load("../.env"); err != nil {
			return nil, err
		}
	}

	cfg := &Config{
		Port:               getenv("PORT", "8080"),
		CORSOrigin:         getenv("CORS_ORIGIN", "http://localhost:2564"),
		ClientIPHeader:     os.Getenv("CLIENT_IP_HEADER"),
		DBPath:             getenv("DB_PATH", "data/postpilot.db"),
		SessionTTL:         sessionTTL,
		MailDriver:         strings.ToLower(strings.TrimSpace(getenv("MAIL_DRIVER", "log"))),
		ResendAPIKey:       os.Getenv("RESEND_API_KEY"),
		MailFrom:           os.Getenv("MAIL_FROM"),
		GoogleClientID:     strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		GoogleClientSecret: strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")),
		TossSecretKey:      strings.TrimSpace(os.Getenv("TOSS_SECRET_KEY")),
		TossClientKey:      strings.TrimSpace(os.Getenv("TOSS_CLIENT_KEY")),
		EximAPIKey:         strings.TrimSpace(os.Getenv("EXIM_API_KEY")),

		R2Endpoint:        os.Getenv("R2_ENDPOINT"),
		R2AccessKeyID:     os.Getenv("R2_ACCESS_KEY_ID"),
		R2SecretAccessKey: os.Getenv("R2_SECRET_ACCESS_KEY"),
		R2Bucket:          os.Getenv("R2_BUCKET"),

		PresignPutTTL:    presignPutTTL,
		PresignGetTTL:    presignGetTTL,
		OrphanMinAge:     orphanMinAge,
		MaxImageBytes:    maxImageBytes,
		MaxPhotosPerPost: maxPhotosPerPost,
		MaxVideoBytes:    maxVideoBytes,

		// Relative to the working directory, like DB_PATH: `backend/config/providers.yaml`
		// for a host run and `/app/config/providers.yaml` in the dev container. The
		// production image sets an absolute path (Dockerfile).
		ProvidersConfig:     getenv("PROVIDERS_CONFIG", "config/providers.yaml"),
		CatalogTTL:          catalogTTL,
		CatalogFetchTimeout: catalogFetchTimeout,
		LLMStageTimeout:     llmStageTimeout,
	}
	cfg.R2PublicEndpoint = getenv("R2_PUBLIC_ENDPOINT", cfg.R2Endpoint)

	switch cfg.MailDriver {
	case "log":
		// The logging adapter does not use provider credentials. Values left in a local
		// shell are deliberately ignored rather than turning development boot-fatal.
	case "resend":
		if strings.TrimSpace(cfg.ResendAPIKey) == "" {
			return nil, fmt.Errorf("RESEND_API_KEY is required when MAIL_DRIVER=resend")
		}
		if strings.TrimSpace(cfg.MailFrom) == "" {
			return nil, fmt.Errorf("MAIL_FROM is required when MAIL_DRIVER=resend")
		}
	default:
		return nil, fmt.Errorf("MAIL_DRIVER: must be log or resend, got %q", cfg.MailDriver)
	}
	if (cfg.GoogleClientID == "") != (cfg.GoogleClientSecret == "") {
		return nil, fmt.Errorf("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must both be set or both be empty")
	}
	if (cfg.TossSecretKey == "") != (cfg.TossClientKey == "") {
		return nil, fmt.Errorf("TOSS_SECRET_KEY and TOSS_CLIENT_KEY must both be set or both be empty")
	}
	cfg.BillingEnabled = cfg.TossSecretKey != ""

	if err := validateOrigin(cfg.CORSOrigin); err != nil {
		return nil, fmt.Errorf("CORS_ORIGIN: %w", err)
	}
	if cfg.ClientIPHeader != "" && cfg.ClientIPHeader != "X-Forwarded-For" {
		return nil, fmt.Errorf("CLIENT_IP_HEADER: must be empty or X-Forwarded-For, got %q", cfg.ClientIPHeader)
	}

	sweep, err := time.ParseDuration(getenv("ORPHAN_SWEEP_INTERVAL", "24h"))
	if err != nil {
		return nil, fmt.Errorf("ORPHAN_SWEEP_INTERVAL: %w", err)
	}
	if sweep <= 0 {
		return nil, fmt.Errorf("ORPHAN_SWEEP_INTERVAL: must be positive, got %s", sweep)
	}
	cfg.OrphanSweepInterval = sweep
	cfg.ClipSourceBatchTTL, err = positiveDuration("CLIP_SOURCE_BATCH_TTL", "6h")
	if err != nil {
		return nil, err
	}
	if cfg.ClipSourceBatchTTL < cfg.PresignPutTTL {
		return nil, fmt.Errorf("CLIP_SOURCE_BATCH_TTL: must not be shorter than the upload URL TTL")
	}
	cfg.ClipQuoteTTL, err = positiveDuration("CLIP_QUOTE_TTL", "5m")
	if err != nil {
		return nil, err
	}
	cfg.ClipSourceSweepInterval, err = positiveDuration("CLIP_SOURCE_SWEEP_INTERVAL", "10m")
	if err != nil {
		return nil, err
	}
	if err := loadClipMedia(cfg); err != nil {
		return nil, err
	}

	batchSize, err := strconv.Atoi(getenv("OBSERVE_BATCH_SIZE", "4"))
	if err != nil || batchSize <= 0 {
		return nil, fmt.Errorf("OBSERVE_BATCH_SIZE: must be a positive integer")
	}
	cfg.ObserveBatchSize = batchSize

	maxTokens, err := strconv.Atoi(getenv("LLM_MAX_TOKENS_DEFAULT", llmMaxTokensDefaultFallback))
	if err != nil || maxTokens <= 0 {
		return nil, fmt.Errorf("LLM_MAX_TOKENS_DEFAULT: must be a positive integer")
	}
	cfg.LLMMaxTokensDefault = maxTokens
	cfg.LLMCompletionBudget = defaultLLMCompletionBudget(maxTokens, batchSize)

	retention, err := positiveDuration("EXPERIMENT_CONTENT_RETENTION", "720h")
	if err != nil {
		return nil, err
	}
	cfg.ExperimentContentRetention = retention
	experimentSweep, err := positiveDuration("EXPERIMENT_SWEEP_INTERVAL", "24h")
	if err != nil {
		return nil, err
	}
	cfg.ExperimentSweepInterval = experimentSweep
	cfg.WritingTestPhotoTTL, err = optionalPositiveDuration("WRITING_TEST_PHOTO_TTL")
	if err != nil {
		return nil, err
	}

	for _, limit := range []struct {
		name   string
		target *int
	}{
		{"THUMB_NAME_MAX_CHARS", &cfg.ThumbnailNameMaxChars},
		{"THUMB_REQUEST_MAX_CHARS", &cfg.ThumbnailRequestMaxChars},
	} {
		if os.Getenv(limit.name) != "" {
			value, err := positiveInt(limit.name, "")
			if err != nil {
				return nil, err
			}
			*limit.target = value
		}
	}

	templateName, err := positiveInt("TEMPLATE_NAME_MAX_CHARS", "40")
	if err != nil {
		return nil, err
	}
	cfg.Template.NameMaxChars = templateName
	templateDescription, err := positiveInt("TEMPLATE_DESCRIPTION_MAX_CHARS", "200")
	if err != nil {
		return nil, err
	}
	cfg.Template.DescriptionMaxChars = templateDescription
	templateBody, err := positiveInt("TEMPLATE_BODY_MAX_CHARS", "4000")
	if err != nil {
		return nil, err
	}
	cfg.Template.BodyMaxChars = templateBody
	templateCap, err := positiveInt("TEMPLATE_MAX_PER_ACCOUNT", "50")
	if err != nil {
		return nil, err
	}
	cfg.Template.MaxPerAccount = templateCap
	templatePhotoRow, err := positiveInt("TEMPLATE_PHOTO_ROW_MAX", "3")
	if err != nil {
		return nil, err
	}
	cfg.Template.PhotoRowMax = templatePhotoRow
	templateAskLabel, err := positiveInt("TEMPLATE_ASK_LABEL_MAX_CHARS", "40")
	if err != nil {
		return nil, err
	}
	cfg.Template.AskLabelMaxChars = templateAskLabel
	templateAskValue, err := positiveInt("TEMPLATE_ASK_VALUE_MAX_CHARS", "500")
	if err != nil {
		return nil, err
	}
	cfg.TemplateAskValueMaxChars = templateAskValue
	templateAskCount, err := positiveInt("TEMPLATE_ASK_MAX_PER_BODY", "10")
	if err != nil {
		return nil, err
	}
	cfg.Template.AskMaxPerBody = templateAskCount
	templateTitleArea, err := positiveInt("TEMPLATE_TITLE_AREA_MAX_CHARS", "200")
	if err != nil {
		return nil, err
	}
	cfg.Template.TitleAreaMaxChars = templateTitleArea
	for _, limit := range []struct {
		name, fallback string
		into           *int
	}{
		{"TEMPLATE_REQUEST_MAX_CHARS", "12000", &cfg.TemplateRequest.MaxChars},
		{"TEMPLATE_REQUEST_CORRECTIONS_MAX", "3", &cfg.TemplateRequest.CorrectionsMax},
		{"TEMPLATE_REQUEST_WISHES_MAX", "5", &cfg.TemplateRequest.WishesMax},
		{"TEMPLATE_REQUEST_WISH_MAX_CHARS", "200", &cfg.TemplateRequest.WishMaxChars},
	} {
		value, err := positiveInt(limit.name, limit.fallback)
		if err != nil {
			return nil, err
		}
		*limit.into = value
	}

	guidelineText, err := positiveInt("GUIDELINE_TEXT_MAX_CHARS", "300")
	if err != nil {
		return nil, err
	}
	cfg.GuidelineTextMaxChars = guidelineText
	guidelineTitle, err := positiveInt("GUIDELINE_TITLE_MAX_CHARS", "40")
	if err != nil {
		return nil, err
	}
	cfg.GuidelineTitleMaxChars = guidelineTitle
	guidelineCap, err := positiveInt("GUIDELINE_MAX_PER_ACCOUNT", "100")
	if err != nil {
		return nil, err
	}
	cfg.GuidelineMaxPerAccount = guidelineCap
	candidateQueue, err := positiveInt("GUIDELINE_CANDIDATE_MAX_PENDING", "50")
	if err != nil {
		return nil, err
	}
	cfg.GuidelineCandidateMaxPending = candidateQueue

	memoryText, err := positiveInt("MEMORY_TEXT_MAX_CHARS", "120")
	if err != nil {
		return nil, err
	}
	cfg.MemoryTextMaxChars = memoryText
	memoryTags, err := positiveInt("MEMORY_TAGS_MAX", "5")
	if err != nil {
		return nil, err
	}
	cfg.MemoryTagsMax = memoryTags
	memoryCap, err := positiveInt("MEMORY_MAX_PER_ACCOUNT", "300")
	if err != nil {
		return nil, err
	}
	cfg.MemoryMaxPerAccount = memoryCap
	memoryInject, err := positiveInt("MEMORY_INJECT_MAX", "8")
	if err != nil {
		return nil, err
	}
	cfg.MemoryInjectMax = memoryInject

	maxVideos, err := positiveInt("UPLOAD_MAX_VIDEOS_PER_POST", "3")
	if err != nil {
		return nil, err
	}
	cfg.MaxVideosPerPost = maxVideos
	maxVideoSeconds, err := positiveInt("VIDEO_MAX_SECONDS", "60")
	if err != nil {
		return nil, err
	}
	cfg.MaxVideoSeconds = maxVideoSeconds

	if err := loadMediaListener(cfg); err != nil {
		return nil, err
	}
	cfg.MediaStorageEndpoint = getenv("MEDIA_STORAGE_ENDPOINT", cfg.R2Endpoint)
	if cfg.MediaStorageEndpoint != "" {
		if err := validateEndpoint(cfg.MediaStorageEndpoint); err != nil {
			return nil, fmt.Errorf("MEDIA_STORAGE_ENDPOINT: %w", err)
		}
	}
	return cfg, nil
}

func positiveDuration(name, fallback string) (time.Duration, error) {
	value, err := time.ParseDuration(getenv(name, fallback))
	if err != nil {
		return 0, fmt.Errorf("%s: %w", name, err)
	}
	if value <= 0 {
		return 0, fmt.Errorf("%s: must be positive, got %s", name, value)
	}
	return value, nil
}

// optionalPositiveDuration reads an override that has no default here: unset or empty is 0,
// and anything else must parse as a positive duration.
func optionalPositiveDuration(name string) (time.Duration, error) {
	raw := strings.TrimSpace(os.Getenv(name))
	if raw == "" {
		return 0, nil
	}
	value, err := time.ParseDuration(raw)
	if err != nil {
		return 0, fmt.Errorf("%s: %w", name, err)
	}
	if value <= 0 {
		return 0, fmt.Errorf("%s: must be positive, got %s", name, value)
	}
	return value, nil
}

func positiveInt(name, fallback string) (int, error) {
	value, err := strconv.Atoi(getenv(name, fallback))
	if err != nil || value <= 0 {
		return 0, fmt.Errorf("%s: must be a positive integer", name)
	}
	return value, nil
}

// RequireObjectStorage validates the R2 block.
//
// It is a separate step rather than part of Load because not every entry point needs
// object storage: `api adduser` creates an account, and on a fresh VPS that happens
// before the operator has set up a bucket. The server checks before its listener
// starts; the storage CORS command checks before its probe. Missing values therefore
// fail deployment instead of surfacing on the first user upload.
func (c *Config) RequireObjectStorage() error {
	for name, value := range map[string]string{
		"R2_ENDPOINT":          c.R2Endpoint,
		"R2_ACCESS_KEY_ID":     c.R2AccessKeyID,
		"R2_SECRET_ACCESS_KEY": c.R2SecretAccessKey,
		"R2_BUCKET":            c.R2Bucket,
	} {
		if strings.TrimSpace(value) == "" {
			return fmt.Errorf("%s is required (object storage for photos)", name)
		}
	}
	for name, value := range map[string]string{
		"R2_ENDPOINT":        c.R2Endpoint,
		"R2_PUBLIC_ENDPOINT": c.R2PublicEndpoint,
	} {
		if err := validateEndpoint(value); err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
	}
	return nil
}

// validateOrigin rejects anything the credentialed CORS layer cannot safely serve.
//
// Two different failures are caught here, and both are invisible until a browser tries
// them in production:
//   - A bare `*` is refused by the browser when combined with `Allow-Credentials`.
//   - Any embedded `*` (`https://*.example.com`) is a PATTERN to rs/cors, which then
//     reflects whatever subdomain asks — handing a sibling project on the same
//     registered domain the ability to make authenticated calls with the user's
//     session. That is the same leak the cookie avoids by carrying no Domain
//     attribute, so the two must agree.
func validateOrigin(origin string) error {
	if origin == "" {
		return fmt.Errorf("required (the exact browser origin, e.g. https://postpilot.example.com)")
	}
	if strings.Contains(origin, "*") {
		return fmt.Errorf("must be one exact origin; a wildcard cannot be combined with credentialed CORS, got %q", origin)
	}

	u, err := url.Parse(origin)
	if err != nil {
		return fmt.Errorf("not a valid URL: %w", err)
	}
	if u.Scheme == "" || u.Host == "" {
		return fmt.Errorf("must be an absolute origin with scheme and host, got %q", origin)
	}
	if u.Path != "" || u.RawQuery != "" || u.Fragment != "" {
		return fmt.Errorf("must be scheme://host[:port] only, got %q", origin)
	}

	return nil
}

// validateEndpoint catches an object-storage URL that would only fail later, inside a
// presigned URL the browser cannot use and cannot explain.
func validateEndpoint(endpoint string) error {
	u, err := url.Parse(endpoint)
	if err != nil {
		return fmt.Errorf("not a valid URL: %w", err)
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return fmt.Errorf("must be an http(s) URL, got %q", endpoint)
	}
	if u.Host == "" {
		return fmt.Errorf("must include a host, got %q", endpoint)
	}
	return nil
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
