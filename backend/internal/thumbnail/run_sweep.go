package thumbnail

import (
	"context"
	"log/slog"
	"strings"
	"time"
)

// runPrefix is every run result this context writes; the sweep never looks outside it.
const runPrefix = "thumbnails/runs/"

// StoredRun is one run result as a listing reports it.
type StoredRun struct {
	Key          string
	LastModified time.Time
}

// RunListing is the bucket as the run sweep needs it.
type RunListing interface {
	ListRuns(ctx context.Context, prefix string) ([]StoredRun, error)
	Delete(ctx context.Context, key string) error
}

// RunSweeper removes results older than RunTTL that nothing holds. An example keeps its own
// copy (AddExample), so only a post's 대표 이미지 or a listing can hold a run's result, asked
// through the template service's References.
type RunSweeper struct {
	listing   RunListing
	templates *Service
	ttl       time.Duration
	now       func() time.Time
}

func NewRunSweeper(listing RunListing, templates *Service, ttl time.Duration) *RunSweeper {
	return &RunSweeper{listing: listing, templates: templates, ttl: ttl, now: time.Now}
}

// Run sweeps every interval, never at start, like the post sweep.
func (s *RunSweeper) Run(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.SweepOnce(ctx)
		}
	}
}

// SweepOnce deletes the expired, unreferenced results. A failed listing deletes nothing, and a
// result whose holders cannot be asked is kept.
func (s *RunSweeper) SweepOnce(ctx context.Context) int {
	runs, err := s.listing.ListRuns(ctx, runPrefix)
	if err != nil {
		slog.Warn("thumbnail run sweep: listing failed", "err", err)
		return 0
	}
	cutoff, removed := s.now().Add(-s.ttl), 0
	for _, run := range runs {
		user, _, ok := strings.Cut(strings.TrimPrefix(run.Key, runPrefix), "/")
		if !strings.HasPrefix(run.Key, runPrefix) || !ok || user == "" || !run.LastModified.Before(cutoff) {
			continue
		}
		held, err := s.templates.references.Referenced(ctx, user, run.Key)
		if err != nil || held {
			continue
		}
		if err := s.listing.Delete(ctx, run.Key); err != nil {
			slog.Warn("thumbnail run sweep: delete failed", "key", run.Key, "err", err)
			continue
		}
		removed++
	}
	return removed
}
