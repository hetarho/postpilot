package app

import (
	"context"
	"testing"
	"time"

	"github.com/postpilot/backend/internal/job"
	jobstore "github.com/postpilot/backend/internal/job/store"
	"github.com/postpilot/backend/internal/platform/db/dbtest"
	"github.com/postpilot/backend/internal/post"
)

// countingJobStore counts the reads the post-job port makes of the real store.
type countingJobStore struct {
	job.Store
	activeFor int
}

func (s *countingJobStore) ActiveFor(ctx context.Context, subject job.Subject, filter job.Filter) (*job.Job, error) {
	s.activeFor++
	return s.Store.ActiveFor(ctx, subject, filter)
}

func TestActiveOrdinaryForPost(t *testing.T) {
	ordinary := []string{job.KindGenerate, job.KindRevise, job.KindStoryline, job.KindReviseStoryline, job.KindObserve}
	content := []string{job.KindGenerate, job.KindRevise, job.KindModelExperiment}
	cases := []struct {
		name  string
		kind  string // the active job's kind; empty inserts none
		user  string
		want  string // expected job id; empty means nil
		calls int
	}{
		{"no job", "", "alice", "", 1},
		{"active generate", job.KindGenerate, "alice", "active", 2},
		{"only a non-ordinary job", job.KindExtractMemory, "alice", "", 1 + len(ordinary)},
		{"another user's post", job.KindGenerate, "bob", "", 1},
		{"empty user", job.KindGenerate, "", "active", 2},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			h := dbtest.Open(t)
			at := time.Now().UTC()
			stamp := at.Format(time.RFC3339Nano)
			if _, err := h.Writer.Exec("INSERT INTO users(id,password_hash,created_at) VALUES('alice','hash',?)", stamp); err != nil {
				t.Fatal(err)
			}
			if _, err := h.Writer.Exec("INSERT INTO users(id,password_hash,created_at) VALUES('bob','hash',?)", stamp); err != nil {
				t.Fatal(err)
			}
			if _, err := h.Writer.Exec("INSERT INTO posts(slug,user_id,created_at,updated_at) VALUES('source','alice',?,?)", stamp, stamp); err != nil {
				t.Fatal(err)
			}
			real := jobstore.New(h.Writer, h.Reader, jobstore.Kinds{})
			if tc.kind != "" {
				if err := real.Insert(t.Context(), job.Job{ID: "active", UserID: "alice", Kind: tc.kind, Subjects: []job.Subject{{Dimension: post.JobSubject, ID: "source"}}, TargetLanguage: "ko", CreatedAt: at, UpdatedAt: at}); err != nil {
					t.Fatal(err)
				}
			}
			counting := &countingJobStore{Store: real}
			jobs := NewPostJobs(job.New(counting, time.Second, nil), ordinary, content)
			got, err := jobs.ActiveOrdinaryForPost(t.Context(), tc.user, "source")
			if err != nil {
				t.Fatal(err)
			}
			if (tc.want == "") != (got == nil) || (got != nil && got.ID != tc.want) {
				t.Fatal("answer", tc.want, got)
			}
			if counting.activeFor != tc.calls {
				t.Fatalf("ActiveFor calls = %d, want %d", counting.activeFor, tc.calls)
			}
		})
	}
}
