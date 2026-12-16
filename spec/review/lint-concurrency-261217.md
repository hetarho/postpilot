# REVIEW lint-concurrency-261217
> st:converted@261217 | scope:frontend/package.json | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217b2 (second track of the ym1217k4 invocation), candidate 3 (performance, behaviour-preserving). A read-only scout timed the whole-frontend lint that every batch gate and every CI run executes.
- One finding, one task. ARCH-25 keeps naming `pnpm lint`; the rule set, the file set and the exit code are unchanged, only the number of worker threads.

## findings
- F1 [o] P3 `frontend/package.json:13`: `"lint": "eslint ."` lints the whole frontend on one thread though the installed ESLint (10.9.1) can spread files over worker threads with `--concurrency` ← measured 261217 by the scout on this host (arm64 Mac, 10 cores): `eslint .` 35.7 s against 17.0 s with `--concurrency=auto`, same result; `pnpm lint` runs in the ARCH-25 batch gate, in `vibe check --heavy` and in `.github/workflows/ci.yml` →T993

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): one flag on one script, no rule, file-set, contract or decision change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the script is `eslint .`; `frontend/eslint.config.js` uses `tseslint.configs.recommended` (no type-aware rules, so no shared TypeScript program between workers); the lint runs with no cache; ESLint is `^10.3.0`, resolved 10.9.1.
- This does not reduce required verification: the same rules run over the same files, and a violation fails the script exactly as before.
- Unknown: the gain on the CI runner, which has fewer cores than this host; `auto` lets ESLint pick the worker count from the host and the file count, so a small runner falls back toward one thread.
- Implementation: T993 at ec32607f5 (Claude Sonnet worker), integrated as bdffd1279. The one changed line is the `lint` script, now `eslint . --concurrency=auto`; no lockfile, config or gate command changed.
- Measured by the coordinator 261217 on one host (arm64 Mac, 10 cores, load average about 7 from parallel work), base script and head alternating in this workspace: `eslint .` 34.6 s and 35.5 s; `pnpm --filter ./frontend lint` at c496c17bd 20.8 s and 17.8 s. On the main checkout the same day, flag off against on: 38.2 s and 38.2 s against 20.8 s and 20.0 s. Other hosts are unmeasured; the CI runner has fewer cores, so its gain is unknown and may be small.
- Same findings: with a temporary file holding `export const a: any = 1` both forms exit 1 with the one `@typescript-eslint/no-explicit-any` error on that file and nothing else; the file was removed and the tree is clean.
- Checks run by the coordinator at c496c17bd: `pnpm --filter ./frontend lint` exits 0; `prettier --check frontend/package.json` passes (the submit and integration gate). No source file changed, so no test, type or boundary check applies.
- Independent review: the runner's review session approved ec32607f5 with no finding; the Codex review of the final head is in the Yammy save record.
- Not run here: the CI workflow itself, `vibe check --heavy`.
