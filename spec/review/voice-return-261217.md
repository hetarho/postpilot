# REVIEW voice-return-261217
> st:converted@261217 | scope:frontend/src/app/routes/VoiceLayout.tsx frontend/src/app/routes/navigation.ts frontend/src/app/routes/AuthenticatedLayout.tsx | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217k4, candidate 2 (quality). Two read-only scouts traced the same defect independently: the ← on an unmade voice's 학습 데이터 screen points at a route that redirects straight back to that screen.
- One finding, one task. No decision changes: THEME-58 already requires the back link to name its actual destination.

## findings
- F1 [o] P2 `frontend/src/app/routes/VoiceLayout.tsx:125-126`: bug: for a voice not made yet `/voices/<id>` renders `<Navigate to="/voices/$voiceId/materials" replace />`, while that screen's ← falls back to its structural parent `/voices/<id>` (`navigation.ts:165-174`, `AuthenticatedLayout.tsx:167-175`) whenever no entry was stored: arriving from a post's 확인 (`widgets/voice-warning/ui/UnmadeVoiceWarning.tsx:22-23`, `pages/editor/ui/DraftEditor.tsx:416-426`, `pages/editor/ui/EditorPage.tsx:72-75`), a new tab or a bookmark. Pressing ← lands on the same screen and pushes a history entry ← the owner cannot leave the screen with ←; THEME-58 has the back link name its actual destination and a direct link use a named domain parent →T991

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy ym1217k4, level product, 4 h): a bounded bug fix with no decision, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the redirect in `VoiceLayout`, the `tail` branch of `routeLocation` and the `origin ?? parent?.href` fallback in `AuthenticatedLayout`. The same loop was seen in a live walk on 261118; it was not re-run in a browser here.
- Scope kept narrow on purpose: only an unmade voice's return changes. Making 말투 the structural parent of every voice tab would also move a made voice's ← from its 분석 tab to the list and change the pinned ancestors; that is the owner's call and is not in this candidate.
- Related, not in this candidate: a voice screen opened from a post has no return to that post, unlike the template wizard and the guidelines page (THEME-58, POST-123). It needs a decision clause first.
- Implementation: T991 at 11051097c and c4cfce672 (Claude Sonnet worker), integrated as a9305d448. `VoiceLayout` re-provides the shell's navigation context with `returnTo` set to the 말투 list ancestor only while the voice is loaded, not made, the screen is its 학습 데이터 route and the return in force is the structural parent `/voices/<id>`; `navigation.ts` and `AuthenticatedLayout.tsx` are untouched, so the pinned ancestors and a made voice's ← are as before.
- Review round: the runner's review session requested a change on 11051097c (P2: a list → unmade voice → ← walk might lose the list's stored scroll position). The worker reproduced the walk in a new `navigation-hierarchy.test.tsx` case (list at scrollY 360 → `/voices/<id>` → redirect → ← → list at 360): the redirect hop already stores the list as the entry, so that path never reaches the override and needed no code change; the case stays as coverage. The same session approved c4cfce672 with no finding.
- Tests added: `router.test.tsx`, an unmade voice's 학습 데이터 opened directly has a ← to `/voices` named 말투, a made voice's keeps `/voices/<id>` named 말투 설정; `navigation-hierarchy.test.tsx`, the list walk above.
- Checks run by the coordinator at 727af9b52: `pnpm check:task` against the Yammy base (changed-file ESLint and Prettier, related Vitest 113 files / 1,246 tests, `pnpm lint:fsd`, `pnpm lint:style`) and `pnpm --filter ./frontend exec tsc -b` all pass. The submit and integration gate ran the route, voice and voice-warning tests (18 files / 230 tests).
- To compare: open a post whose voice is not made, press 확인 on the warning (or open `/voices/<id>/materials` in a new tab), then press ←. Before: the same screen again, with one more history entry each press. After: the 말투 list.
- Not run here: a browser walk (this session starts no browser), the backend batch (no such file touched).
