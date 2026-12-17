# REVIEW posts-route-lazy-261217
> st:converted@261217 | scope:frontend/src/app/routes/channels.ts | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217p3 (frontend performance track of the ym1217k4 invocation), candidate 1 (performance, behaviour-preserving). A read-only scout built the frontend with and without the change and attributed the first-load bytes.
- One finding, one task. No decision pins the 글 list as an eager route.

## findings
- F1 [o] P3 `frontend/src/app/routes/channels.ts:3,11`: `PostsPage` is imported statically while its sibling `/clips` (`:17`) and every other page route are lazy; the signed-in landing is `/` since the home redesign (`shared/lib/navigation/redirect.ts:24`), so the 글 list ships in every first load, `/login` and `/about` included ← first load (entry plus every modulepreload and stylesheet in `index.html`) measured at 4215f1b on 261217: 67 files, 1,747,474 bytes raw, 548,886 gzip, 455,274 brotli; the scout's scratch build of the two-line change: 55 files, −33,427 raw, −14,973 gzip (−2.7%), −11,229 brotli, with `PostsPage`, the work-list widget, `WorkRow`, `usePostList`, `Listbox` and `ActionMenu` leaving the first load →T989

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded behaviour-preserving change with no decision, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the static import and the lazy sibling in `channels.ts`; `/posts` is in `TAB_DESTINATIONS` (`app/routes/navigation.ts:6`), which `preloadWhenIdle` (`AuthenticatedLayout.tsx:203`) fetches while idle, and the router preloads on intent.
- Measurement recipe (no browser): `vite build --outDir <scratch> --emptyOutDir` from `frontend/`, then the raw, gzip and brotli sum of every `assets/*.js|css` that `<scratch>/index.html` references. Base and head are built on the same host back to back; the figure is bytes, so one build each is exact.
- Not measured: parse and evaluation time, LCP, and the wait a cold deep link to `/posts` now pays for one extra chunk (12.2 kB in the scout's build).
- perf-quality-261109 F2 (T734) made the editor routes lazy and left "the channel landing" eager because it was the landing page then.
- Implementation: T989 at 8db9e4851 (Claude Sonnet worker), integrated as f4da5caaf. The change is the import line and the `component` line of `postsListRoute`; no test needed a changed wait.
- Measured by the coordinator on one host, back to back, with the recipe above (261217): base 4215f1b first load 67 files, 1,747,474 bytes raw, 548,886 gzip, 455,274 brotli, entry 1,179,258 raw; head b0bdf3174 first load 55 files, 1,714,652 raw, 534,391 gzip, 444,359 brotli, entry 1,162,731 raw. Difference: −12 files, −32,822 raw (−1.9%), −14,495 gzip (−2.6%), −10,915 brotli (−2.4%). The worker measured the same head figures at 8db9e4851. The page is now `posts-*.js`, loaded on demand; no first-load file contains `useHistoryScrollReturn`, a symbol only the 글 list uses. Integration rewrote the task result's `- verified:` line with the gate commands, so the measurement is recorded here.
- Checks run by the coordinator at b0bdf3174: `pnpm check:task` against base 4215f1b (changed-file ESLint and Prettier, `vitest related --run` 112 test files and 1,241 tests passed in 88 s, `pnpm lint:fsd`, `pnpm lint:style`) and `pnpm --filter ./frontend exec tsc -b`, all green. The submit and integration gate ran changed-file ESLint and Prettier, `vitest run src/app/routes src/pages/posts src/pages/home` (16 files, 216 tests), `lint:fsd` and `lint:style`.
- Independent review: a separate Claude Sonnet session approved 8db9e4851; a read-only Codex session (gpt-6.1-terra, high) found the code correct at b0bdf3174 and asked for the build measurement to be recorded, which the line above does. The review of the final head is in the Yammy save record.
- Not run here: the frontend files outside the related selection, `pnpm build:web` as such (the measurement build is the same `vite build`), any browser timing.
