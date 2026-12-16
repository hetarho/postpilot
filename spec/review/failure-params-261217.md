# REVIEW failure-params-261217
> st:converted@261217 | scope:frontend/src/shared/api/app-failure.ts backend/internal/clip/rpc/handler.go backend/internal/template/rpc/handler.go | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217k4, candidate 1 (quality). A read-only scout compared every `FailureReason_X, map[string]string{…}` site in the backend with the frontend allowlist `appFailureSpecs`. Three sent params are not listed, and a refusal carrying an unlisted param is read as `UNKNOWN_FAILURE` (LANG-21).
- One finding, one task. No decision changes: the fix lists what the server already sends.

## findings
- F1 [o] P2 `frontend/src/shared/api/app-failure.ts:130`: bug: `CLIP_INVALID_INPUT` allows only `cut_id` and `check`, but `backend/internal/clip/rpc/handler.go:141-143` also sends `{observation_id, field, check}` (observation edit) and `{segment_id, check}` (narration not render-ready), and `AUTHORING_FEATURE_UNAVAILABLE` (`app-failure.ts:23`) allows nothing while `backend/internal/template/rpc/handler.go:129` sends `{destination}`; all three arrive as `UNKNOWN_FAILURE` ← 영상 만들기 refused for narration is not in `DEFINITE_REFUSALS` as `UNKNOWN_FAILURE`, so `useGenerateClip` (`features/generate-clip/api/useGenerateClip.ts:222,346`) keeps the control busy and polls for an attempt that never exists, under the generic "try again" copy; the observation-edit refusal shows the same generic copy for a refusal that repeats →T987

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy ym1217k4, level product, 4 h): a bounded bug fix with no decision, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the three backend sites, `validateParams` (`app-failure.ts:400-411`, any unlisted key rejects the whole failure), `DEFINITE_REFUSALS` holding `CLIP_INVALID_INPUT` and the `uncertain` branch in `useGenerateClip`.
- Not measured: how often the narration refusal reaches a signed-in owner; the screen gates 영상 만들기 on its own readiness read, and the server check is the stricter one.
- Not in this candidate: a guard that keeps the allowlist and the backend emit sites in step (the cross-language source-text tests were retired by T961 in favour of checked-in fixtures; a fixture for failure params would be its own task).
- Implementation: T987 at ed4fb7e90 (Claude Sonnet workers), integrated as 89ae12202; 664d01002 then types the new test's cases, because the coordinator's `tsc -b` refused them (TS2322: an inferred union with `undefined` members is not a `Record<string, string>`) while vitest, which does not type-check, passed.
- Before the change: with the source edit stashed the two new test blocks fail (2 of 10 in `app-failure.test.ts`); after it 10 of 10 pass.
- Checks run by the coordinator: at b1bfb44ce `pnpm check:task` against base 4215f1b ran changed-file ESLint and Prettier, `vitest related --run` (512 test files, 4,078 tests passed, 218 s), `pnpm lint:fsd` and `pnpm lint:style`, all green; `pnpm --filter ./frontend exec tsc -b` failed there on the test's typing. At 664d01002: `tsc -b` passes, `app-failure.test.ts` 10 of 10, ESLint and Prettier on both changed files pass. 664d01002 changes five lines of that one test file.
- Independent review: a Codex session (gpt-6-luna, max) approved ed4fb7e90 with no finding and did not catch the typing error; the review of the final head is in the Yammy save record.
- Not run here: the frontend files outside the related selection (512 of about 666 ran), `pnpm build:web` beyond its `tsc -b` half, and the backend; no backend, proto or i18n file is touched.
