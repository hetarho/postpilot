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
