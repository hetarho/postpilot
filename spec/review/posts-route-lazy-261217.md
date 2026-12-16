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
