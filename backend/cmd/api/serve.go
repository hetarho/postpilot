package main

import (
	"context"
	"log/slog"
	"net/http"
	"strconv"
	"sync"
	"time"

	"connectrpc.com/connect"
	"github.com/postpilot/backend/internal/auth"
	authrpc "github.com/postpilot/backend/internal/auth/rpc"
	authoringrpc "github.com/postpilot/backend/internal/authoring/rpc"
	"github.com/postpilot/backend/internal/billing"
	billingrpc "github.com/postpilot/backend/internal/billing/rpc"
	"github.com/postpilot/backend/internal/clip"
	clipapp "github.com/postpilot/backend/internal/clip/app"
	cliprpc "github.com/postpilot/backend/internal/clip/rpc"
	"github.com/postpilot/backend/internal/experiment"
	experimentrpc "github.com/postpilot/backend/internal/experiment/rpc"
	"github.com/postpilot/backend/internal/gen/postpilot/v1/postpilotv1connect"
	generationrpc "github.com/postpilot/backend/internal/generation/rpc"
	guidelinerpc "github.com/postpilot/backend/internal/guideline/rpc"
	marketrpc "github.com/postpilot/backend/internal/market/rpc"
	memoryrpc "github.com/postpilot/backend/internal/memory/rpc"
	modelcatalogrpc "github.com/postpilot/backend/internal/modelcatalog/rpc"
	planrpc "github.com/postpilot/backend/internal/plan/rpc"
	"github.com/postpilot/backend/internal/platform/config"
	"github.com/postpilot/backend/internal/platform/health"
	"github.com/postpilot/backend/internal/platform/rpcserver"
	"github.com/postpilot/backend/internal/post"
	postrpc "github.com/postpilot/backend/internal/post/rpc"
	poststore "github.com/postpilot/backend/internal/post/store"
	providerrpc "github.com/postpilot/backend/internal/provider/rpc"
	qualityrpc "github.com/postpilot/backend/internal/quality/rpc"
	templaterpc "github.com/postpilot/backend/internal/template/rpc"
	"github.com/postpilot/backend/internal/thumbnail"
	thumbnailrpc "github.com/postpilot/backend/internal/thumbnail/rpc"
	"github.com/postpilot/backend/internal/voice"
	voicerpc "github.com/postpilot/backend/internal/voice/rpc"
	spokenrpc "github.com/postpilot/backend/internal/voice/spoken/rpc"
	voicestore "github.com/postpilot/backend/internal/voice/store"
	voucherrpc "github.com/postpilot/backend/internal/voucher/rpc"
)

// serve assembles the Connect server over the contexts, starts the sweepers and the
// workers, and blocks until a signal or a listen failure. A listen failure is returned so
// main exits non-zero: an orchestrator would read a clean exit as success and never
// restart us.
func serve(ctx context.Context, c *contexts) error {
	p := c.platform
	cfg, handle := p.cfg, p.db
	server := rpcserver.New(cfg, version, rpcserver.Options{
		// Auth is outermost: it puts the caller's plan on the context the redaction reads.
		Interceptors: []connect.Interceptor{authrpc.NewInterceptor(c.auth, c.throttle, cfg.ClientIPHeader), authrpc.NewSupplierRedaction()},
		Handlers:     handlers(c),
		Routes: map[string]http.Handler{
			spokenrpc.SamplePath:    spokenrpc.NewAudioHandler(c.spoken, c.auth),
			cliprpc.SpeechAudioPath: cliprpc.NewSpeechAudioHandler(c.clipSpeech, c.auth),
			// These plain routes bypass the Connect interceptors, so the throttle the
			// authenticated public writes get has to be put on this one here. Composition is
			// also the only place it can go: billing/rpc importing auth is the wrong
			// direction (ARCH-7).
			"/webhooks/toss": throttledRoute(
				c.throttle, auth.ThrottleWebhook, cfg.ClientIPHeader,
				billingrpc.NewWebhookHandler(c.payments, c.billingStore).WithService(c.billing),
			),
		},
	})

	// The sweep starts with the server and stops with it. It is deliberately not run at
	// boot: a restart loop would turn every crash into a full bucket listing, and
	// nothing it collects is urgent.
	sweeper := post.NewSweeper(
		poststore.New(handle.Writer, handle.Reader),
		p.bucket,
		cfg.OrphanMinAge,
	)
	go sweeper.Run(ctx, cfg.OrphanSweepInterval)
	go c.spoken.RunCleanup(ctx, cfg.OrphanSweepInterval, cfg.OrphanMinAge)
	go c.clipSpeech.RunCleanup(ctx, cfg.OrphanSweepInterval, cfg.OrphanMinAge)
	// A photo prompt's photos, on the post sweep's interval and rules (VOICE-60).
	go voice.NewPhotoSweeper(voicestore.New(handle.Writer, handle.Reader), voiceObjects{bucket: p.bucket}, cfg.OrphanMinAge).Run(ctx, cfg.OrphanSweepInterval)
	// The photos uploaded to photo observation tests, on the same interval and rules (MODEL-97).
	go experiment.NewTestPhotoSweeper(c.experimentStore, experimentObjects{bucket: p.bucket}, cfg.OrphanMinAge).Run(ctx, cfg.OrphanSweepInterval)
	// Thumbnail run results nothing holds, once they pass THUMB_RUN_TTL.
	go thumbnail.NewRunSweeper(thumbnailRunListing{bucket: p.bucket}, c.thumbnail, thumbnail.RunTTL).Run(ctx, cfg.OrphanSweepInterval)
	// Confirmed 대표 이미지 objects whose post was deleted, on the post sweep's rules.
	go thumbnail.NewPostImageSweeper(thumbnailRunListing{bucket: p.bucket}, c.thumbnailPosts, cfg.OrphanMinAge).Run(ctx, cfg.OrphanSweepInterval)
	go c.clipMediaRecovery.Run(ctx)
	go c.clipAnalysis.Run(ctx)
	go c.clipAnalysis.RunOrphans(ctx, cfg.OrphanSweepInterval)
	go c.clipMediaRecovery.RunOrphans(ctx, cfg.OrphanSweepInterval)
	go c.clipGeneration.RunSweep(ctx, cfg.ClipSourceSweepInterval)
	go experiment.NewSweeper(c.writingTestLifecycle).Run(ctx, cfg.ExperimentSweepInterval)
	go func() {
		ticker := time.NewTicker(config.ThrottleSweepInterval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case now := <-ticker.C:
				c.throttle.Sweep(now)
			}
		}
	}()
	if cfg.BillingEnabled {
		go runBillingWorker(ctx, c.billing)
	}
	serving, stopWorkers := startWorkers(ctx, config.WorkerConcurrency, c.jobs.Run)
	defer stopWorkers()

	servers := []*http.Server{server}
	if cfg.MediaInternalAddr != "" {
		artifacts := clipapp.NewMediaArtifacts(handle.Writer, c.clipPorts, p.bucket, clip.DefaultMediaConfig(clipEnvironment(cfg)), nil)
		private := cliprpc.NewMediaWorkerServerWithRoles(cfg.MediaInternalAddr, cfg.MediaWorkerCredentials, cfg.MediaWorkerRoles, clipapp.NewMediaWorkerRouter(clipapp.NewMediaWorker(clipapp.NewMediaControl(handle.Writer, c.clipPorts, c.clipStore, clip.DefaultRenderCapacity(clipEnvironment(cfg))), artifacts, nil), c.clipAnalysis))
		handler := private.Handler
		private.Handler = http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			if ctx.Err() != nil {
				http.Error(w, "media control is draining", http.StatusServiceUnavailable)
				return
			}
			handler.ServeHTTP(w, req)
		})
		servers = append(servers, private)
	}
	slog.Info("server starting", "port", cfg.Port, "version", version)
	return rpcserver.Serve(serving, servers...)
}

// startWorkers runs n in-process workers until ctx ends or stop is called, and returns the
// context the HTTP servers serve on: it ends only once every worker has returned. Graceful
// shutdown therefore stops the worker before HTTP shutdown (GEN-33), and a handler's one
// bounded terminal write is never raced by the listeners closing.
func startWorkers(ctx context.Context, n int, run func(context.Context)) (serving context.Context, stop context.CancelFunc) {
	workerCtx, stopWorkers := context.WithCancel(ctx)
	serving, stopServing := context.WithCancel(context.WithoutCancel(ctx))
	var workers sync.WaitGroup
	for range n {
		workers.Add(1)
		go func() {
			defer workers.Done()
			run(workerCtx)
		}()
	}
	go func() {
		<-workerCtx.Done()
		workers.Wait()
		stopServing()
	}()
	return serving, stopWorkers
}

// handlers is every Connect service the server exposes, each over its own context.
func handlers(c *contexts) []rpcserver.Registrar {
	cfg := c.platform.cfg
	catalog := c.platform.catalog
	return []rpcserver.Registrar{
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewHealthServiceHandler(health.NewHandler(version), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewAuthServiceHandler(authrpc.NewHandler(c.auth, cfg.SessionTTL), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewPlanServiceHandler(planrpc.NewHandler(planBalance{ledger: c.ledger}, estimatorCombos{catalog: catalog, ledger: c.ledger, figures: c.postFigures, models: c.platform.registry, providerID: c.platform.registry.ProviderID()}).WithExports(planExports{windows: c.clipStore}), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewBillingServiceHandler(billingrpc.NewHandler(c.billing), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewVoucherServiceHandler(voucherrpc.NewHandler(c.voucher), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewAdminServiceHandler(authrpc.NewAdminHandler(supportAccounts{auth: c.auth, billing: c.billing}, comboAssigner{catalog: catalog}, estimatorCombos{ledger: c.ledger}, c.experiment), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewPostServiceHandler(postrpc.NewHandler(c.post), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewWritingInspectionServiceHandler(writingInspectionHandler{
				InspectionHandler: postrpc.NewInspectionHandler(postRequestInspectionReader{service: c.generation}, c.post, poststore.New(c.platform.db.Writer, c.platform.db.Reader)),
				tests:             experimentrpc.NewRequestInspectionHandler(c.writingTestInspection),
				authoring:         authoringrpc.NewHandler(c.authoring),
			}, opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewProviderServiceHandler(providerrpc.NewHandler(c.provider), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewModelCatalogServiceHandler(modelcatalogrpc.NewHandler(catalog), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewSpeechProfileServiceHandler(modelcatalogrpc.NewSpeechHandler(c.platform.speechCatalog), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewSpokenVoiceServiceHandler(spokenrpc.NewHandler(c.spoken), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewSpokenVoiceGenerationServiceHandler(spokenrpc.NewGenerationHandler(c.spokenGeneration), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewTemplateServiceHandler(templaterpc.NewHandler(c.template, c.templateHeadings), opts...)
		},
		// One clip handler, five services (ARCH-41): the rpcs are grouped by family so a task
		// stream editing one family edits one proto file, while the context behind them is
		// still one — splitting the handler would only split the services it holds.
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewClipTemplateServiceHandler(clipHandler(c), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewClipSourceServiceHandler(clipHandler(c), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewClipGenerationServiceHandler(clipHandler(c), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewClipPlanServiceHandler(clipHandler(c), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewClipSpeechServiceHandler(clipHandler(c), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewClipRenderServiceHandler(clipHandler(c), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewGuidelineServiceHandler(guidelinerpc.NewHandler(c.guideline), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewMemoryServiceHandler(memoryrpc.NewHandler(c.memory), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewThumbnailServiceHandler(thumbnailrpc.NewHandler(c.thumbnail, c.thumbnailPhotos, c.thumbnailRuns, c.thumbnailPosts), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewMarketServiceHandler(marketrpc.NewHandler(c.market), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewQualityServiceHandler(qualityrpc.NewHandler(c.quality), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewGenerationServiceHandler(generationrpc.NewHandler(c.generation), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewVoiceServiceHandler(voicerpc.NewHandler(c.voice), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewWritingVoiceCandidateServiceHandler(voicerpc.NewCandidateHandler(c.voiceCandidates), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewConfigurationAuthoringServiceHandler(authoringrpc.NewHandler(c.authoring), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewModelExperimentServiceHandler(experimentrpc.NewHandler(c.experiment), opts...)
		},
		func(opts ...connect.HandlerOption) (string, http.Handler) {
			return postpilotv1connect.NewWritingTestServiceHandler(experimentrpc.NewWritingTestHandler(c.writingTests, c.writingTestPublications, c.writingTestPhotos), opts...)
		},
	}
}

func throttledRoute(throttle *auth.Throttle, class, clientIPHeader string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		retryAt, allowed := throttle.Allow(class, auth.ClientIP(r.Header, r.RemoteAddr, clientIPHeader), time.Now())
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(max(int(time.Until(retryAt).Seconds()), 1)))
			http.Error(w, "too many requests", http.StatusTooManyRequests)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func runBillingWorker(ctx context.Context, service *billing.Service) {
	runBillingPasses(ctx, config.BillingTickInterval, func(now time.Time) error {
		return service.RunDue(ctx, now)
	})
}

// runBillingPasses catches up once and then once per tick, inside the caller's goroutine.
//
// The catch-up pass is here rather than in composition on purpose: a pass charges cards,
// looks up rates and sends mail per due account on default HTTP timeouts, so a backlog after
// an outage would keep the listener — and `/health` with it — shut long enough for the
// health-gated rollout to roll the release back (ARCH-32). A pass that fails or runs long
// costs its own tick and nothing else.
func runBillingPasses(ctx context.Context, interval time.Duration, pass func(time.Time) error) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	if err := pass(time.Now()); err != nil {
		slog.Error("billing renewal pass failed", "err", err, "boot", true)
	}
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			if err := pass(now); err != nil {
				slog.Error("billing renewal pass failed", "err", err)
			}
		}
	}
}

// estimatorCombos hands the plan edge the priced combos the catalog owns, mapping the
// catalog's shape onto the edge's own so neither imports the other (ARCHITECTURE §2.2).

// clipHandler builds the clip context's Connect edge. It answers for all five clip services.
func clipHandler(c *contexts) *cliprpc.Handler {
	return cliprpc.NewHandler(c.clip).WithSources(c.clipSources).WithGeneration(c.clipGeneration, c.jobs).WithSpeech(c.clipSpeech).WithAnalysisPreparations(c.clipAnalysis)
}
