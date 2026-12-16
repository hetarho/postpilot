# REVIEW model-access-failure-params-261217
> st:converted@261217 | scope:frontend/src/shared/api/app-failure.ts | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217b2 (second track of the ym1217k4 invocation), candidate 5 (quality). A read-only scout compared the params each server refusal sends with the client's allowlist for that reason.
- One finding, one task. LANG-21 is unchanged: an unlisted reason or param still becomes `UNKNOWN_FAILURE`; three reasons' allowlists gain the keys the server already sends.

## findings
- F1 [o] P2 `frontend/src/shared/api/app-failure.ts:256-259`: bug: `MODEL_UNSUITABLE` allows `slot`, `model`; `MODEL_UNCLASSIFIED` adds `stage`; `MODEL_FREE_PATH_UNAVAILABLE` adds `grade`; but the server sends all of `model`, `stage`, `grade`, `required_plan` with every one of them (`backend/internal/usage/model_grades.go:46-48`, `backend/internal/provider/types.go:245-247`, merged with `slot` at `types.go:189-198`; empty values included, passed through by `rpcserver.AppErrorFrom`), so `validateParams` (`app-failure.ts:400-411`) turns each of these refusals into `UNKNOWN_FAILURE` ← the owner reads `요청을 마치지 못했어요. 다시 시도해 주세요.` in place of the reason's own line (an unclassified model, a model that cannot serve the step, no verified free path), and retrying is refused again; `MODEL_PLAN_REQUIRED` already allows all five keys →T999

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded bug fix with no decision, contract, storage or billing change (the plan check itself is untouched; only the message for its refusal is restored). The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the three specs, `validateParams`, and both Go `Params()` methods, which build a four-key map unconditionally; `ModelGradeError.Reason()` maps to the three reasons (`model_grades.go:36-45`) and `provider/service.go:596-600` raises the provider's two.
- Reach, inferred from code and not reproduced in a browser: pickers disable models already known to be unavailable, so the refusal is mostly a saved selection the operator later reclassified or removed from a step, then any AI start.
- Overlap to know when selecting: candidate 1 of run ym1217k4 (failure-params-261217) edits the same file in other lines (`AUTHORING_FEATURE_UNAVAILABLE`, `CLIP_INVALID_INPUT`). This candidate keeps its tests in a file of its own so the two merge without a conflict.
- Not in this candidate: the clip start's list of definite refusals (`features/generate-clip/api/useGenerateClip.ts:54-83`) does not name the model-access reasons; it guards against replaying a paid start, so widening it is the owner's decision.
- Implementation: T999 at 160886721 (Claude Sonnet worker), integrated as 4eb20be8e. `MODEL_UNSUITABLE`, `MODEL_UNCLASSIFIED` and `MODEL_FREE_PATH_UNAVAILABLE` take the optional keys `MODEL_PLAN_REQUIRED` already had (`slot`, `model`, `stage`, `grade`, `required_plan`); no required key, no other reason, no copy change.
- Checked by the coordinator 261217: `app-failure.model-access.test.ts` run against 4215f1b's `app-failure.ts` fails 6 of 9 (each of the three reasons, with and without `slot`, comes back as `UNKNOWN_FAILURE`) and passes 9 of 9 at 4fd6c016f; the three negative cases (an unlisted `media` key still gives `UNKNOWN_FAILURE`) pass on both.
- Checks run by the coordinator at 4fd6c016f: `pnpm check:task` against the Yammy base (changed-file ESLint and Prettier, related Vitest 513 files / 4,085 tests, `pnpm lint:fsd`, `pnpm lint:style`) and `pnpm --filter ./frontend exec tsc -b` all pass.
- Independent review: the runner's review session approved 160886721; the Codex review of the final head is in the Yammy save record.
- Not run here: a browser, a real refused start against a running server, the backend batch (no such file touched).
