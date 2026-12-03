# REVIEW test-audit-261203
> st:converted@261203 | scope:scripts/check-task.mjs package.json .github/workflows docs/verification.md spec/ssot/ARCH.md | at:1aac0f7 | base:ARCH@31

## summary
- The test audit gusta-update requires on every upgrade (0.17.14 → 0.18.0). It re-checks review/test-audit-261119 against what changed since: T953 (`pnpm check:task`), T958 (deploy trigger), T959 (pinned codegen images), T960 and T961 (linter-duplicate and cross-language source-text tests). Inputs: the CLI's test-policy inventory (no candidates), `vibe status` taskChecks, the recorded check timings and logs, and the ARCH-24/31 verification decisions.
- One new finding: the repo task command misses ARCH-24's under-a-minute bound whenever its related-test selection fans out. 0.18.0 changes no check, gate or CI step; it merges the planning skills and removes `vibe ab main|pick`.

## findings
- F1 [o] P2 `scripts/check-task.mjs:37`: `vitest related --run` takes every changed frontend source, and a change to an i18n, barrel or router module pulls most of the suite: 16 sources → 161 test files in 201 s, 72 → 382 in 358 s, 29 → 449 of 665 in 434 s (logged 261202); `pnpm check:task` timings 18–500 s, average 207 s over 5 runs, against ARCH-24's under a minute. In work-group workers it outran the submit timeout and ran four workers out of memory, and T961's own check took 338 s ← cap the related selection; above the cap run only the changed and colocated tests and hand the rest to the batch frontend suite, which runs the whole suite anyway →ARCH-24 →T986

## notes
- Adopted 261203 by the owner during /gusta-update (option: cap, above it colocated tests plus a printed handoff).
- review/test-audit-261119: F1, F2, F4, F5 and F8 are implemented (T958, T953, T959, T960/T961, ARCH r31); `arch-proto-symbols.test.ts` is gone and the cross-language contracts read checked-in JSON fixtures. F3, F6, F7 and F9 stay open for the owner as written there. F6 grew a little: about 283 class-name assertions in 77 test files now.
- Unchanged since 261201: `.github/workflows/ci.yml`, `media-verify.yml`, `media-nvidia-candidate.yml`, the ARCH-31 batch list and the product-support decision ARCH-71 (Chrome first; validation-baseline still unresolved). No test retries, no undeclared browser matrix.
- Not measured here: `vitest list --filesOnly` cost on this suite (T986 measures it), per-package Go times, remote `Deploy backend`/`Verify media` durations.
