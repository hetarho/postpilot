# REVIEW pending-comparison-head-261217
> st:converted@261217 | scope:backend/internal/experiment/store/store.go | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217q4 (fourth track of the ym1217k4 invocation), candidate 2 (performance; every current caller gets the same answer on a successful read). A read-only scout traced what the "does this post have an undecided comparison" lookup reads against what its callers keep.
- One finding, one task. No query, RPC or decision changes; the port's signature is unchanged and its documented result narrows to the head row.

## findings
- F1 [o] P3 `backend/internal/experiment/store/store.go:138-148`: `PendingForPost` finds the pending comparison's head row and then loads every candidate with its full output and the verdict badges (`withCandidates`, `store.go:589-611`), and both production callers keep only ids: `postExperiments.PendingForPost` returns `found.ID` (`backend/cmd/api/adapters_experiment.go:188-194`), read by `GetPost` and by every 글 list row (`backend/internal/post/service.go:716`, `backend/internal/post/list.go:128`), and `experiment.Service` reads `pending.ID` and `pending.JobID` (`backend/internal/experiment/service.go:115-116`) ← counted by reading the path: for a post that has an undecided comparison each call is 3 statements and up to five candidate outputs (a write candidate's output is a whole generated post) copied and dropped, where the head row alone gives the same answer; a post without one already costs 1 statement →T1000

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded change in one store method with no query, RPC, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the method, `withCandidates`, and every non-test caller of `PendingForPost` (`grep -rn 'PendingForPost(' backend --include='*.go'`): the two above and the pass-through `experiment.Service.PendingForPost`.
- Not measured: bytes or time per call; they depend on the stored outputs. The statement count (3 to 1 for a post with a pending comparison) is exact.
- Stated plainly: after the change the returned `Experiment` carries no `Candidates`. Nothing reads them from this method today; `Get` remains the read that loads them.
- Implementation: T1000 at edeab0fda (Claude Sonnet worker), integrated as 372aec2e9. `Store.PendingForPost` returns the head row through `toExperiment`; the method and the `RunLedger` port say so in a doc comment. No query changed; `withCandidates` and `Get` are untouched.
- Checked by the coordinator 261217: the new `TestPendingForPostReturnsTheHeadWithoutCandidates` compiled against 4215f1b's `store.go` (`go test -overlay`) fails with two candidates returned, and passes at 22251542a, where `Get` on the same id still returns both candidates with their output. Statements per call for a post with a pending comparison, by reading the method: 3 (head, candidates, badges) before, 1 after; a post without one was and is 1.
- Checks run by the coordinator at 22251542a: both acceptance commands as written pass with `-count=1`; ARCH-26 on the whole module (`gofmt -l .` empty, `go vet ./...`, `go build ./...`, `go test -timeout 30m ./...`) passes.
- Independent review: the runner's review session approved edeab0fda; the Codex review of the final head is in the Yammy save record.
- Not run here: the Docker-only media smokes, the frontend batch (no such file touched), a byte or time measurement on stored comparisons.
- Limits, from the independent review: what is unchanged is each current caller's outcome on a successful read. Two things do change: the port now promises no candidates, and a failure while reading or decoding candidates or badges no longer fails this lookup (those rows are not read); a head row that fails to decode now returns a nil pointer with the error, where it returned a pointer to an empty value with the error.
- Follow-up left out of this candidate (P3 from the same review): the in-memory `RunLedger` used by `backend/internal/experiment/service_test.go` still returns candidates from `PendingForPost`, so a future service test could pass against the fake and fail against the store; aligning the fake is a separate small task.
