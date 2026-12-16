# REVIEW post-active-job-read-261217
> st:converted@261217 | scope:backend/internal/experiment/app/post_jobs.go | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217q4 (fourth track of the ym1217k4 invocation), candidate 1 (performance, behaviour-preserving). A read-only scout counted the statements one 글 list load sends for "is a job running on this post".
- One finding, one task. No query, port, RPC or decision changes; the answer for every post is the same.

## findings
- F1 [o] P3 `backend/internal/experiment/app/post_jobs.go:25-36`: `ActiveOrdinaryForPost` asks the job store once per ordinary kind (generate, revise, storyline, revise_storyline, observe: `backend/cmd/api/job_subjects.go:141-143`) until one answers, so a post with no running job, the usual state of a list row, costs five statements that all return nothing; `decorateSummaries` calls it for every listed row (`backend/internal/post/list.go:115-125`) and `GetPost` and the write guards call it once each ← counted by reading the path: a 글 list page of 20 rows (`POSTS_PAGE_SIZE`) sends 100 of these statements per load, and while any listed row has a running job the page reloads every 2 s (`POLL_INTERVAL_MS`); one statement for "any active job of this post for this user" (`ActiveForPostUser`) answers the idle case exactly, because its rows are a superset of every per-kind read →T998

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded behaviour-preserving change in one function with no query, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the per-kind loop, the five kinds wired at `backend/cmd/api/contexts.go:245`, the per-row call in `decorateSummaries`, and the three statements in `backend/internal/job/store/queries/jobs.sql:73-90` (`ActiveForPost`, `ActiveForPostUser`, `ActiveForPostKind`): with a user the per-kind read requires the same `post_slug`, `user_id` and status as `ActiveForPostUser` plus a kind, and with an empty user it requires the same `post_slug` and status as `ActiveForPost` plus a kind.
- Not measured: time per list load. The saving is a statement count; each statement is an indexed read on the reader pool.
- Left out on purpose: returning the first read's job directly when its kind is ordinary (it would lean on the one-active-job-per-post index), and one batched read for the whole page (a new query and regenerated code).
