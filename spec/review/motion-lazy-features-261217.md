# REVIEW motion-lazy-features-261217
> st:converted@261217 | scope:frontend/src/shared/ui/segmented-control/SegmentedControl.tsx frontend/src/shared/ui/rail/CollapsibleRail.tsx frontend/src/app/App.tsx | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217p3 (frontend performance track of the ym1217k4 invocation), candidate 2. It re-raises review/perf-quality-261109 F3, which was held until it could be measured: the animation library's feature bundle sits in the render-blocking entry for two shell primitives.
- One finding, one task. It is not strictly behaviour-preserving (see the first note), so it is offered at level design and stays the owner's choice.

## findings
- F1 [o] P3 `frontend/src/shared/ui/segmented-control/SegmentedControl.tsx:3,123`, `frontend/src/shared/ui/rail/CollapsibleRail.tsx:3,48`: the only two `motion/react` importers are shell primitives, so motion-dom, framer-motion and motion-utils ship in the entry chunk: 123,543 bytes raw of the 1,179,301-byte entry (10.5%) by sourcemap attribution ← a scout's scratch build with `m.*` components and `LazyMotion strict` loading `domMax` from an async chunk measured the entry at −124,061 raw and −40,100 gzip (−10.8%), the first load at −81,705 raw and −24,016 gzip (−4.4%), with a new async features chunk of 86.0 kB raw / 28.1 kB gzip; total bytes fetched rise by about 4 kB gzip, what shrinks is the render-blocking part →T992

## notes
- Visible difference, the reason this is the owner's choice: until the features chunk has arrived (it is requested at boot), or if it fails to load, a segmented control's thumb jumps to the new segment instead of sliding and the rail snaps to its width instead of easing. Layout, selection, widths and reduced-motion behaviour are otherwise the same.
- Adopted by the coordinator as a candidate under the direct gusta-self-improve invocation (Yammy, level product, 4 h); perf-quality-261109 F3 asked for exactly this measurement before a decision. No decision, contract, storage or billing change.
- Evidence checked by the coordinator at 4215f1b: the two importers are the only ones (`grep "from 'motion"`), both use `motion.*` with `useReducedMotion`, and `App.tsx` has no motion provider. Base first load measured 261217 without sourcemaps: 67 files, 1,747,474 raw, 548,886 gzip; entry 1,179,258 raw, 367,768 gzip.
- Success criterion, fixed before the work: the entry is at least 30,000 bytes gzip smaller than the base entry and the first load is smaller than the base first load, with the two primitives' tests unchanged and green. If the entry does not shrink by that much the hypothesis is wrong and the candidate is dropped.
- Not measured: parse and evaluation time, LCP, and how long the first-moment window is on a slow connection.
- Not proposed: replacing `layoutId` with hand-written CSS or FLIP, which would remove the dependency but change the animation itself.
