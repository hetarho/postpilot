# REVIEW post-active-job-read-261217
> st:converted@261217 | scope:backend/internal/experiment/app/post_jobs.go | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217q4 (fourth track of the ym1217k4 invocation), candidate 1 (performance, behaviour-preserving). A read-only scout counted the statements one 글 list load sends for "is a job running on this post".
- One finding, one task. No query, port, RPC or decision changes; for successful reads of an unchanging database the answer for every post is the same.

## findings
- F1 [o] P3 `backend/internal/experiment/app/post_jobs.go:25-36`: `ActiveOrdinaryForPost` asks the job store once per ordinary kind (generate, revise, storyline, revise_storyline, observe: `backend/cmd/api/job_subjects.go:141-143`) until one answers, so a post with no running job, the usual state of a list row, costs five statements that all return nothing; `decorateSummaries` calls it for every listed row (`backend/internal/post/list.go:115-125`) and `GetPost` and the write guards call it once each ← counted by reading the path: a 글 list page of 20 rows (`POSTS_PAGE_SIZE`) sends 100 of these statements per load, and while any listed row has a running job the page reloads every 2 s (`POLL_INTERVAL_MS`); one statement for "any active job of this post for this user" (`ActiveForPostUser`) answers the idle case exactly, because its rows are a superset of every per-kind read →T998

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded behaviour-preserving change in one function with no query, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the per-kind loop, the five kinds wired at `backend/cmd/api/contexts.go:245`, the per-row call in `decorateSummaries`, and the three statements in `backend/internal/job/store/queries/jobs.sql:73-90` (`ActiveForPost`, `ActiveForPostUser`, `ActiveForPostKind`): with a user the per-kind read requires the same `post_slug`, `user_id` and status as `ActiveForPostUser` plus a kind, and with an empty user it requires the same `post_slug` and status as `ActiveForPost` plus a kind.
- Not measured: time per list load. The saving is a statement count; each statement is an indexed read on the reader pool.
- Left out on purpose: returning the first read's job directly when its kind is ordinary (it would lean on the one-active-job-per-post index), and one batched read for the whole page (a new query and regenerated code).
- Implementation: T998 at b0f743b80 (Claude Sonnet worker), integrated as dec5e878f. `ActiveOrdinaryForPost` first asks the job store once for any active job of the post for that user and returns nil when there is none; otherwise the per-kind loop runs as before. No query, port or store change.
- Counted by the coordinator 261217 with the new test's counting store, on the base function (the same test compiled against 4215f1b's `post_jobs.go` through `go test -overlay`) and on head becb27cd0, as store reads per call: a post with no job 5 → 1; another user's post 5 → 1; a post with an active generate job 1 → 2; a post whose only active job is not an ordinary kind 5 → 6; an empty user with an active generate job 1 → 2. Answers are identical in every case.
- Derived, not measured: a 글 list page of 20 rows with no running job sends 20 of these statements in place of 100; each row that does have a job costs one more than before. Time per load was not measured; every statement is an indexed read on the reader pool.
- Checks run by the coordinator at becb27cd0: both acceptance commands as written pass with `-count=1`; ARCH-26 on the whole module (`gofmt -l .` empty, `go vet ./...`, `go build ./...`, `go test -timeout 30m ./...`) passes.
- Independent review: the runner's review session approved b0f743b80; the Codex review of the final head is in the Yammy save record.
- Not run here: the Docker-only media smokes, the frontend batch (no such file touched), a timing on production data.

- Limits of the equivalence, from the independent review: the reads are not one transaction, before or after, so a job that starts or ends between them can be seen by one read and not the other (the post edit guards use this read as a preliminary check; test publication re-checks inside its writer transaction); and the new first read decodes any active job of the post, so a row of a non-ordinary kind that failed to decode would now surface as an error where the per-kind reads never loaded it.
