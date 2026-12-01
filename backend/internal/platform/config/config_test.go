package config

import (
	"strings"
	"testing"
	"time"
)

func TestBillingTickIntervalIsTenMinutes(t *testing.T) {
	if BillingTickInterval != 10*time.Minute {
		t.Fatalf("billing tick interval = %s", BillingTickInterval)
	}
}

// TestValidateOrigin guards the one config mistake that cannot be caught later: the
// credentialed CORS layer must never be handed an origin the browser will refuse.
func TestValidateOrigin(t *testing.T) {
	valid := []string{
		"http://localhost:2564",
		"https://postpilot.haeram.me",
		"https://postpilot.example.com:8443",
	}
	for _, origin := range valid {
		if err := validateOrigin(origin); err != nil {
			t.Errorf("validateOrigin(%q) = %v, want nil", origin, err)
		}
	}

	invalid := map[string]string{
		"empty":    "",
		"wildcard": "*",
		// rs/cors reads an embedded * as a pattern and reflects any matching origin,
		// so a sibling project on the same registered domain could make authenticated
		// calls with the user's session.
		"wildcard subdomain": "https://*.example.com",
		"wildcard scheme":    "*://postpilot.example.com",
		"wildcard suffix":    "https://postpilot.example.*",
		"no scheme":          "postpilot.example.com",
		"scheme only":        "https://",
		"with path":          "https://postpilot.example.com/app",
		"with query":         "https://postpilot.example.com?x=1",
		"with fragment":      "https://postpilot.example.com#top",
	}
	for name, origin := range invalid {
		t.Run(name, func(t *testing.T) {
			if err := validateOrigin(origin); err == nil {
				t.Errorf("validateOrigin(%q) = nil, want an error", origin)
			}
		})
	}
}

func TestLoadRejectsWildcardOrigin(t *testing.T) {
	for _, origin := range []string{"*", "https://*.example.com"} {
		t.Run(origin, func(t *testing.T) {
			t.Setenv("CORS_ORIGIN", origin)
			if _, err := Load(); err == nil {
				t.Fatalf("Load accepted CORS_ORIGIN=%q", origin)
			}
		})
	}
}

func TestLoadClientIPHeader(t *testing.T) {
	t.Setenv("CLIENT_IP_HEADER", "")
	cfg, err := Load()
	if err != nil || cfg.ClientIPHeader != "" {
		t.Fatalf("empty CLIENT_IP_HEADER = %q, %v", cfg.ClientIPHeader, err)
	}

	t.Setenv("CLIENT_IP_HEADER", "X-Forwarded-For")
	cfg, err = Load()
	if err != nil || cfg.ClientIPHeader != "X-Forwarded-For" {
		t.Fatalf("trusted CLIENT_IP_HEADER = %q, %v", cfg.ClientIPHeader, err)
	}

	for _, invalid := range []string{"X-Real-IP", "x-forwarded-for", " X-Forwarded-For"} {
		t.Setenv("CLIENT_IP_HEADER", invalid)
		if _, err := Load(); err == nil || !strings.Contains(err.Error(), "CLIENT_IP_HEADER") {
			t.Errorf("CLIENT_IP_HEADER=%q error = %v", invalid, err)
		}
	}
}

func TestLoadGoogleCredentialsArePaired(t *testing.T) {
	for name, values := range map[string][2]string{
		"id only":     {"client-id", ""},
		"secret only": {"", "client-secret"},
	} {
		t.Run(name, func(t *testing.T) {
			t.Setenv("GOOGLE_CLIENT_ID", values[0])
			t.Setenv("GOOGLE_CLIENT_SECRET", values[1])
			if _, err := Load(); err == nil || !strings.Contains(err.Error(), "GOOGLE_CLIENT_ID") {
				t.Fatalf("Load error = %v", err)
			}
		})
	}
	t.Run("both", func(t *testing.T) {
		t.Setenv("GOOGLE_CLIENT_ID", "client-id")
		t.Setenv("GOOGLE_CLIENT_SECRET", "client-secret")
		cfg, err := Load()
		if err != nil || cfg.GoogleClientID != "client-id" || cfg.GoogleClientSecret != "client-secret" {
			t.Fatalf("Load = (%+v, %v)", cfg, err)
		}
	})
}

func TestLoadBillingUsesTossPairIndependentlyOfOfficialFX(t *testing.T) {
	for _, name := range []string{"TOSS_SECRET_KEY", "TOSS_CLIENT_KEY"} {
		t.Run(name+" only", func(t *testing.T) {
			t.Setenv(name, "configured")
			if _, err := Load(); err == nil || !strings.Contains(err.Error(), "TOSS_SECRET_KEY") {
				t.Fatalf("Load error=%v", err)
			}
		})
	}
	t.Run("disabled", func(t *testing.T) {
		cfg, err := Load()
		if err != nil || cfg.BillingEnabled {
			t.Fatalf("cfg=%+v err=%v", cfg, err)
		}
	})
	t.Run("FX only still permits fixed-KRW billing to stay disabled", func(t *testing.T) {
		t.Setenv("EXIM_API_KEY", "rate")
		cfg, err := Load()
		if err != nil || cfg.BillingEnabled || cfg.EximAPIKey != "rate" {
			t.Fatalf("cfg=%+v err=%v", cfg, err)
		}
	})
	t.Run("enabled", func(t *testing.T) {
		t.Setenv("TOSS_SECRET_KEY", "secret")
		t.Setenv("TOSS_CLIENT_KEY", "client")
		cfg, err := Load()
		if err != nil || !cfg.BillingEnabled || cfg.EximAPIKey != "" {
			t.Fatalf("cfg=%+v err=%v", cfg, err)
		}
	})
}

func TestLoadDefaults(t *testing.T) {
	t.Setenv("PORT", "")
	t.Setenv("CORS_ORIGIN", "")
	t.Setenv("DB_PATH", "")
	t.Setenv("OBSERVE_BATCH_SIZE", "")
	t.Setenv("LLM_MAX_TOKENS_DEFAULT", "")
	t.Setenv("TEMPLATE_PHOTO_ROW_MAX", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.DBPath != "data/postpilot.db" {
		t.Errorf("DBPath = %q, want data/postpilot.db", cfg.DBPath)
	}
	// 30 days, on both ends: this value becomes sessions.expires_at AND the cookie's
	// Max-Age, so a change here silently changes the login lifetime (PRD F-1).
	if got := cfg.SessionTTL.Hours(); got != 720 {
		t.Errorf("SessionTTL = %v hours, want 720", got)
	}
	if cfg.ObserveBatchSize != 4 {
		t.Errorf("ObserveBatchSize = %d, want 4", cfg.ObserveBatchSize)
	}
	// A photo position's count suggests one group, and no group holds more than three (TMPL-38).
	if cfg.Template.PhotoRowMax != 3 {
		t.Errorf("Template.PhotoRowMax = %d, want 3", cfg.Template.PhotoRowMax)
	}
	// A8: the cap is deployment-resolvable, with 8192 as its default.
	if cfg.LLMMaxTokensDefault != 8192 {
		t.Errorf("LLMMaxTokensDefault = %d, want 8192", cfg.LLMMaxTokensDefault)
	}
	if cfg.MailDriver != "log" {
		t.Errorf("MailDriver = %q, want log", cfg.MailDriver)
	}
	// A7: the observation budget is derived from the batch size, not from the writer's.
	if got, want := cfg.LLMCompletionBudget.Observation(false), 4*observeBudgetPerPhoto; got != want {
		t.Errorf("observation budget = %d, want %d for a batch of 4", got, want)
	}
	// MODEL-100: a reasoning observer gets four batch budgets, 8,192 for a batch of 4, bounded
	// by the ceiling; the writer's budgets are untouched by it.
	if got, want := cfg.LLMCompletionBudget.Observation(true), min(4*observeBudgetPerPhoto*observeReasoningHeadroomFactor, cfg.LLMCompletionBudget.Ceiling); got != want || got != 8192 {
		t.Errorf("reasoning observation budget = %d, want %d (8192)", got, want)
	}
	if capped := (LLMCompletionBudget{Observe: 4096, Ceiling: 10000}).Observation(true); capped != 10000 {
		t.Errorf("reasoning observation budget = %d, want the 10000 ceiling", capped)
	}
	// The effective write budget was raised to 8,192 to stop write-stage truncation (GEN-22).
	// A post that requests no length must still be sent exactly that, plus the storyline's
	// allowance (GEN-67).
	if got := cfg.LLMCompletionBudget.Write(nil, false); got != 8192+StorylineCompletionAllowance {
		t.Errorf("no-target write budget = %d, want the configured fallback 8192 plus %d", got, StorylineCompletionAllowance)
	}
}

func TestLoadMailDriver(t *testing.T) {
	t.Run("log ignores provider settings", func(t *testing.T) {
		t.Setenv("MAIL_DRIVER", "log")
		t.Setenv("RESEND_API_KEY", "")
		t.Setenv("MAIL_FROM", "")
		cfg, err := Load()
		if err != nil || cfg.MailDriver != "log" {
			t.Fatalf("Load = %+v, %v", cfg, err)
		}
	})

	t.Run("resend requires key", func(t *testing.T) {
		t.Setenv("MAIL_DRIVER", "resend")
		t.Setenv("RESEND_API_KEY", "")
		t.Setenv("MAIL_FROM", "mail@example.com")
		if _, err := Load(); err == nil || !strings.Contains(err.Error(), "RESEND_API_KEY") {
			t.Fatalf("error = %v", err)
		}
	})

	t.Run("resend requires sender", func(t *testing.T) {
		t.Setenv("MAIL_DRIVER", "resend")
		t.Setenv("RESEND_API_KEY", "re_secret")
		t.Setenv("MAIL_FROM", "")
		if _, err := Load(); err == nil || !strings.Contains(err.Error(), "MAIL_FROM") {
			t.Fatalf("error = %v", err)
		}
	})

	t.Run("resend resolves", func(t *testing.T) {
		t.Setenv("MAIL_DRIVER", "resend")
		t.Setenv("RESEND_API_KEY", "re_secret")
		t.Setenv("MAIL_FROM", "PostPilot <mail@example.com>")
		cfg, err := Load()
		if err != nil || cfg.MailDriver != "resend" || cfg.ResendAPIKey != "re_secret" || cfg.MailFrom != "PostPilot <mail@example.com>" {
			t.Fatalf("Load = %+v, %v", cfg, err)
		}
	})

	t.Run("unknown", func(t *testing.T) {
		t.Setenv("MAIL_DRIVER", "smtp")
		if _, err := Load(); err == nil || !strings.Contains(err.Error(), "MAIL_DRIVER") {
			t.Fatalf("error = %v", err)
		}
	})
}

// The photo-row ceiling is env and boot-fatal when it cannot describe a row, because the
// browser mirrors it and a body the builder writes must not be refused on save.
func TestLoadTemplatePhotoRowMax(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	t.Setenv("TEMPLATE_PHOTO_ROW_MAX", "6")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Template.PhotoRowMax != 6 {
		t.Fatalf("Template.PhotoRowMax = %d, want 6", cfg.Template.PhotoRowMax)
	}
	for _, bad := range []string{"nope", "0", "-1", "2.5"} {
		t.Setenv("TEMPLATE_PHOTO_ROW_MAX", bad)
		if _, err := Load(); err == nil {
			t.Errorf("TEMPLATE_PHOTO_ROW_MAX=%q was accepted", bad)
		}
	}
}

// The video ceilings are env, boot-fatal when they cannot describe a limit, and default to
// what VIDEO-3 decided. Their size ceiling is a typed constant beside the photo one.
func TestLoadVideoCeilings(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	t.Setenv("UPLOAD_MAX_VIDEOS_PER_POST", "")
	t.Setenv("VIDEO_MAX_SECONDS", "")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.MaxVideosPerPost != 3 || cfg.MaxVideoSeconds != 60 {
		t.Errorf("video ceilings = %d clips / %d s, want 3 / 60", cfg.MaxVideosPerPost, cfg.MaxVideoSeconds)
	}
	if cfg.MaxVideoBytes != 200<<20 {
		t.Errorf("MaxVideoBytes = %d, want 200 MiB", cfg.MaxVideoBytes)
	}

	t.Setenv("UPLOAD_MAX_VIDEOS_PER_POST", "5")
	t.Setenv("VIDEO_MAX_SECONDS", "30")
	tuned, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if tuned.MaxVideosPerPost != 5 || tuned.MaxVideoSeconds != 30 {
		t.Errorf("tuned ceilings = %d / %d", tuned.MaxVideosPerPost, tuned.MaxVideoSeconds)
	}

	for _, name := range []string{"UPLOAD_MAX_VIDEOS_PER_POST", "VIDEO_MAX_SECONDS"} {
		for _, bad := range []string{"nope", "0", "-1"} {
			t.Setenv(name, bad)
			if _, err := Load(); err == nil {
				t.Errorf("%s=%q was accepted", name, bad)
			}
		}
		t.Setenv(name, "")
	}
}

// The observation budget follows OBSERVE_BATCH_SIZE, because that is how many structured
// entries one call returns — a fixed number truncates the moment an operator raises the batch.
func TestObservationBudgetFollowsTheBatchSize(t *testing.T) {
	t.Setenv("LLM_MAX_TOKENS_DEFAULT", "")
	t.Setenv("OBSERVE_BATCH_SIZE", "12")
	big, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("OBSERVE_BATCH_SIZE", "1")
	small, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if big.LLMCompletionBudget.Observation(false) <= small.LLMCompletionBudget.Observation(false) {
		t.Errorf("a batch of 12 got %d, not more than a batch of 1's %d",
			big.LLMCompletionBudget.Observation(false), small.LLMCompletionBudget.Observation(false))
	}
	// A batch of one is still floored to a usable entry.
	if small.LLMCompletionBudget.Observation(false) != observeBudgetFloor {
		t.Errorf("a batch of 1 got %d, want the floor %d",
			small.LLMCompletionBudget.Observation(false), observeBudgetFloor)
	}
}

// A revision re-emits the WHOLE PostContent, so its budget has to fit what already exists —
// a long post with no requested length would otherwise get the floor and truncate every time.
func TestRevisionBudgetFitsTheContentItReEmits(t *testing.T) {
	t.Setenv("LLM_MAX_TOKENS_DEFAULT", "")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	budget := cfg.LLMCompletionBudget

	// A revision writes no storyline (GEN-71), so it keeps the floor without the allowance.
	if got := budget.Revise(0, nil, false); got != budget.WriteFloor {
		t.Errorf("an empty revision = %d, want the writer's floor %d", got, budget.WriteFloor)
	}
	long := budget.Revise(6000, nil, false)
	if long <= budget.WriteFloor {
		t.Errorf("a 6,000-character post to re-emit got %d, no more than the floor %d", long, budget.WriteFloor)
	}
	// The larger of the two wins, in both directions.
	if got := budget.Revise(6000, intPointer(500), false); got != long {
		t.Errorf("a short target shrank a long revision to %d, want %d", got, long)
	}
	if got := budget.Revise(100, intPointer(6000), false); got != long {
		t.Errorf("a long target on short content gave %d, want %d", got, long)
	}
	if got := budget.Revise(10_000_000, nil, false); got != budget.Ceiling {
		t.Errorf("an enormous post = %d, want the ceiling %d", got, budget.Ceiling)
	}
}

// A short structured answer (a storyline, a template request) gets the writer's floor with no
// per-character scaling, and only a native-effort model gets the reasoning headroom (GEN-22) —
// bounded by the ceiling either way.
func TestShortBudgetDoublesOnlyForNativeEffort(t *testing.T) {
	t.Setenv("LLM_MAX_TOKENS_DEFAULT", "")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	budget := cfg.LLMCompletionBudget
	if got := budget.Short(false); got != 8192 {
		t.Errorf("an ordinary short answer = %d, want the floor 8192", got)
	}
	if got := budget.Short(true); got != 16384 {
		t.Errorf("a native-effort short answer = %d, want twice the floor", got)
	}
	tight := LLMCompletionBudget{WriteFloor: 8192, Ceiling: 12000}
	if got := tight.Short(true); got != tight.Ceiling {
		t.Errorf("native-effort headroom escaped the ceiling: %d, want %d", got, tight.Ceiling)
	}
	below := LLMCompletionBudget{WriteFloor: 8192, Ceiling: 4096}
	if got := below.Short(false); got != below.Ceiling {
		t.Errorf("a floor above the ceiling = %d, want the ceiling %d", got, below.Ceiling)
	}
}

// A6: the writing budget follows the post's requested length, floored so a post with no
// target is never squeezed and capped so a mistyped target cannot ask for an unbounded
// completion. A unit test over the derivation, not a provider call.
func TestWritingBudgetFollowsTheRequestedLength(t *testing.T) {
	t.Setenv("LLM_MAX_TOKENS_DEFAULT", "")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	budget := cfg.LLMCompletionBudget

	// GEN-67: every write carries the storyline's allowance on top of what the length derives.
	if got := budget.Write(nil, false); got != 8192+StorylineCompletionAllowance {
		t.Errorf("no target = %d, want the configured fallback 8192 plus the storyline allowance", got)
	}
	if got := budget.Write(intPointer(500), false); got != 8192+StorylineCompletionAllowance {
		t.Errorf("a short target = %d, want the fallback floor 8192 plus the storyline allowance", got)
	}
	if got, derived := budget.Write(intPointer(6000), false), 6000*budget.WritePerChar; derived < budget.Ceiling && got != derived+StorylineCompletionAllowance {
		t.Errorf("a 6,000-character target = %d, want the derived %d plus the storyline allowance", got, derived)
	}
	// A6: a longer requested draft is sent a larger budget. The comparison is made where the
	// derivation is above the floor, which is what "a longer draft raises the ceiling instead
	// of meeting the same wall" means.
	short, long := budget.Write(intPointer(3000), false), budget.Write(intPointer(6000), false)
	if long <= short {
		t.Errorf("a longer requested draft got %d, not more than the shorter one's %d", long, short)
	}
	if short <= budget.Write(nil, false) {
		t.Errorf("a 3,000-character target got %d, no more than the no-target floor", short)
	}
	if got := budget.Write(intPointer(1_000_000), false); got != budget.Ceiling {
		t.Errorf("an absurd target = %d, want the ceiling %d", got, budget.Ceiling)
	}
	// The observation stage is independent of the writer's, which is the whole point of the
	// split: a stage given headroom it does not need hands a reasoning model room to fill.
	if budget.Observation(false) >= budget.Write(nil, false) {
		t.Errorf("observation %d is not smaller than the writer's floor %d", budget.Observation(false), budget.Write(nil, false))
	}
	if got := budget.Write(nil, true); got != 2*(8192+StorylineCompletionAllowance) {
		t.Errorf("a native-effort writer got %d, want twice the floor and allowance", got)
	}
	if visible := budget.Write(nil, true) - 8116; visible <= 0 {
		t.Errorf("the reproduced 8,116-token reasoning pass left %d visible tokens", visible)
	}
	if got := budget.Write(intPointer(1_000_000), true); got != budget.Ceiling {
		t.Errorf("native-effort headroom escaped the ceiling: %d", got)
	}
}

// A8: an invalid cap is refused at boot, the way OBSERVE_BATCH_SIZE is.
func TestInvalidCompletionCapIsRefused(t *testing.T) {
	for _, value := range []string{"0", "-1", "lots"} {
		t.Setenv("LLM_MAX_TOKENS_DEFAULT", value)
		if _, err := Load(); err == nil {
			t.Errorf("LLM_MAX_TOKENS_DEFAULT=%q was accepted", value)
		}
	}
	t.Setenv("LLM_MAX_TOKENS_DEFAULT", "16384")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	// The resolved value is the registry's fallback AND the writer's floor, and the ceiling is
	// a bounded multiple of it — so one env value moves the whole policy.
	if cfg.LLMMaxTokensDefault != 16384 || cfg.LLMCompletionBudget.Write(nil, false) != 16384+StorylineCompletionAllowance {
		t.Errorf("a resolved cap did not reach the budget: %d / %d", cfg.LLMMaxTokensDefault, cfg.LLMCompletionBudget.Write(nil, false))
	}
	if cfg.LLMCompletionBudget.Ceiling != 16384*writeBudgetCeilingFactor {
		t.Errorf("ceiling = %d, want %d", cfg.LLMCompletionBudget.Ceiling, 16384*writeBudgetCeilingFactor)
	}
}

func intPointer(value int) *int { return &value }

func TestLoadObserveBatchSize(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	t.Setenv("OBSERVE_BATCH_SIZE", "7")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ObserveBatchSize != 7 {
		t.Fatalf("ObserveBatchSize = %d, want 7", cfg.ObserveBatchSize)
	}
	for _, bad := range []string{"nope", "0", "-1"} {
		t.Setenv("OBSERVE_BATCH_SIZE", bad)
		if _, err := Load(); err == nil {
			t.Errorf("OBSERVE_BATCH_SIZE=%q was accepted", bad)
		}
	}
}

// TestRequireObjectStorage: the server must refuse to start without a
// bucket, naming what is missing.
func TestRequireObjectStorage(t *testing.T) {
	full := func() *Config {
		return &Config{
			R2Endpoint:        "http://localhost:9000",
			R2PublicEndpoint:  "http://localhost:9000",
			R2AccessKeyID:     "key",
			R2SecretAccessKey: "secret",
			R2Bucket:          "postpilot",
		}
	}

	if err := full().RequireObjectStorage(); err != nil {
		t.Fatalf("a complete config was rejected: %v", err)
	}

	missing := map[string]func(*Config){
		"R2_ENDPOINT":          func(c *Config) { c.R2Endpoint = "" },
		"R2_ACCESS_KEY_ID":     func(c *Config) { c.R2AccessKeyID = "" },
		"R2_SECRET_ACCESS_KEY": func(c *Config) { c.R2SecretAccessKey = "" },
		"R2_BUCKET":            func(c *Config) { c.R2Bucket = "" },
	}
	for name, clear := range missing {
		t.Run(name, func(t *testing.T) {
			cfg := full()
			clear(cfg)
			err := cfg.RequireObjectStorage()
			if err == nil {
				t.Fatalf("a config missing %s was accepted", name)
			}
			// The message has to name the variable, or an operator is left guessing.
			if !strings.Contains(err.Error(), name) {
				t.Errorf("message = %q, want it to name %s", err, name)
			}
		})
	}

	for _, bad := range []string{"localhost:9000", "ftp://x", "not a url", ""} {
		cfg := full()
		cfg.R2Endpoint = bad
		if err := cfg.RequireObjectStorage(); err == nil {
			t.Errorf("R2_ENDPOINT=%q was accepted", bad)
		}
	}
}

// Creating an account must not need object storage: on a fresh box that happens before
// the operator has made a bucket.
func TestLoadDoesNotRequireObjectStorage(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	t.Setenv("R2_ENDPOINT", "")
	t.Setenv("R2_ACCESS_KEY_ID", "")
	t.Setenv("R2_SECRET_ACCESS_KEY", "")
	t.Setenv("R2_BUCKET", "")

	if _, err := Load(); err != nil {
		t.Fatalf("Load: %v", err)
	}
}

func TestLoadOrphanSweepInterval(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")

	t.Setenv("ORPHAN_SWEEP_INTERVAL", "")
	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.OrphanSweepInterval != 24*time.Hour {
		t.Errorf("default = %v, want 24h", cfg.OrphanSweepInterval)
	}

	// A zero or negative interval would make time.NewTicker panic at boot.
	for _, bad := range []string{"nonsense", "0s", "-1h"} {
		t.Setenv("ORPHAN_SWEEP_INTERVAL", bad)
		if _, err := Load(); err == nil {
			t.Errorf("ORPHAN_SWEEP_INTERVAL=%q was accepted", bad)
		}
	}
}

func TestLoadExperimentRetentionAndSweepIntervals(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	t.Setenv("EXPERIMENT_CONTENT_RETENTION", "48h")
	t.Setenv("EXPERIMENT_SWEEP_INTERVAL", "30m")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ExperimentContentRetention != 48*time.Hour || cfg.ExperimentSweepInterval != 30*time.Minute {
		t.Fatalf("experiment durations = %v / %v", cfg.ExperimentContentRetention, cfg.ExperimentSweepInterval)
	}
	for _, name := range []string{"EXPERIMENT_CONTENT_RETENTION", "EXPERIMENT_SWEEP_INTERVAL"} {
		for _, bad := range []string{"invalid", "0s", "-1h"} {
			t.Run(name+"="+bad, func(t *testing.T) {
				t.Setenv("EXPERIMENT_CONTENT_RETENTION", "48h")
				t.Setenv("EXPERIMENT_SWEEP_INTERVAL", "30m")
				t.Setenv(name, bad)
				if _, err := Load(); err == nil {
					t.Fatalf("%s=%q was accepted", name, bad)
				}
			})
		}
	}
}

func TestLoadWritingTestPhotoTTLIsAnOptionalPositiveDuration(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	t.Setenv("WRITING_TEST_PHOTO_TTL", "")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.WritingTestPhotoTTL != 0 {
		t.Fatalf("unset ttl = %v, want 0 so the experiment context's own default applies", cfg.WritingTestPhotoTTL)
	}
	t.Setenv("WRITING_TEST_PHOTO_TTL", "6h")
	if cfg, err = Load(); err != nil || cfg.WritingTestPhotoTTL != 6*time.Hour {
		t.Fatalf("ttl = %v, %v", cfg.WritingTestPhotoTTL, err)
	}
	for _, bad := range []string{"invalid", "0s", "-1h"} {
		t.Setenv("WRITING_TEST_PHOTO_TTL", bad)
		if _, err := Load(); err == nil {
			t.Errorf("WRITING_TEST_PHOTO_TTL=%q was accepted", bad)
		}
	}
}

func TestLoadTemplateLimitDefaultsAndValidation(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	names := []string{
		"TEMPLATE_NAME_MAX_CHARS", "TEMPLATE_DESCRIPTION_MAX_CHARS", "TEMPLATE_BODY_MAX_CHARS",
		"TEMPLATE_MAX_PER_ACCOUNT", "TEMPLATE_TITLE_AREA_MAX_CHARS",
	}
	for _, name := range names {
		t.Setenv(name, "")
	}
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Template.NameMaxChars != 40 || cfg.Template.DescriptionMaxChars != 200 || cfg.Template.BodyMaxChars != 4000 ||
		cfg.Template.MaxPerAccount != 50 || cfg.Template.TitleAreaMaxChars != 200 {
		t.Fatalf("template limit defaults = %+v", cfg)
	}

	for _, name := range names {
		for _, bad := range []string{"invalid", "0", "-1"} {
			t.Run(name+"="+bad, func(t *testing.T) {
				t.Setenv(name, bad)
				if _, err := Load(); err == nil || !strings.Contains(err.Error(), name) {
					t.Fatalf("%s=%q error = %v", name, bad, err)
				}
			})
		}
	}
}

func TestLoadGuidelineLimitDefaultsAndValidation(t *testing.T) {
	t.Setenv("CORS_ORIGIN", "http://localhost:2564")
	names := []string{"GUIDELINE_TEXT_MAX_CHARS", "GUIDELINE_TITLE_MAX_CHARS", "GUIDELINE_MAX_PER_ACCOUNT", "GUIDELINE_CANDIDATE_MAX_PENDING"}
	for _, name := range names {
		t.Setenv(name, "")
	}
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.GuidelineTextMaxChars != 300 || cfg.GuidelineTitleMaxChars != 40 || cfg.GuidelineMaxPerAccount != 100 || cfg.GuidelineCandidateMaxPending != 50 {
		t.Fatalf("guideline limit defaults = %+v", cfg)
	}

	for _, name := range names {
		for _, bad := range []string{"invalid", "0", "-1"} {
			t.Run(name+"="+bad, func(t *testing.T) {
				t.Setenv(name, bad)
				if _, err := Load(); err == nil || !strings.Contains(err.Error(), name) {
					t.Fatalf("%s=%q error = %v", name, bad, err)
				}
			})
		}
	}
}

func TestThumbnailTemplateLimitOverrides(t *testing.T) {
	t.Setenv("THUMB_NAME_MAX_CHARS", "23")
	t.Setenv("THUMB_REQUEST_MAX_CHARS", "301")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.ThumbnailNameMaxChars != 23 || cfg.ThumbnailRequestMaxChars != 301 {
		t.Fatal("thumbnail overrides were not applied")
	}
	for _, key := range []string{"THUMB_NAME_MAX_CHARS", "THUMB_REQUEST_MAX_CHARS"} {
		t.Run(key, func(t *testing.T) {
			t.Setenv(key, "0")
			if _, err := Load(); err == nil || !strings.Contains(err.Error(), key) {
				t.Fatalf("invalid %s accepted: %v", key, err)
			}
		})
	}
}
