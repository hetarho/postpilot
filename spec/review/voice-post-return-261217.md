# REVIEW voice-post-return-261217
> st:converted@261217 | scope:frontend/src/app/routes/AuthenticatedLayout.tsx frontend/src/app/routes/VoiceLayout.tsx frontend/src/pages/editor/ui frontend/src/widgets/voice-warning spec/ssot/THEME.md | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217k4, candidate 3 (ux: one step of the writing journey). A read-only scout walked the way out of a post to its voice and back: the post is not offered as the way back.
- One finding. It extends THEME-58's list of explicit post origins, so the candidate carries THEME r54 and the task that implements it; nothing is published as planning until the owner selects the candidate.

## findings
- F1 [o] P3 `frontend/src/app/routes/AuthenticatedLayout.tsx:151-175`: a template wizard and the guidelines page opened from a post name that post as their way back (`templatePostReturn`, `guidelinesPostReturn`), but a voice opened from the same writing screen does not: the three entries (`widgets/voice-warning/ui/UnmadeVoiceWarning.tsx:21-23`, `pages/editor/ui/DraftEditor.tsx:416-426`, `pages/editor/ui/EditorPage.tsx:72-75`) carry no post, no `post` search is read for `/voices/*`, and `VoiceLayout`'s redirect forwards no search ← after teaching the voice the owner's ← leads to the voice's 분석 tab (or, for a voice not made yet, back to the same screen), and the post is found again through 글, the list and its row →THEME-58 →T996

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h) as a candidate only: it changes THEME-58, so it stays the owner's choice. No billing, storage, contract or data change.
- Evidence checked by the coordinator at 4215f1b: the two existing post returns and their place in the `returnHref` chain; the three editor entries; `voiceLayoutRoute` has no `validateSearch` and `voiceMaterialsSearchSchema` keeps only `learn`; the redirect at `VoiceLayout.tsx:126` passes no search. Not measured: how often owners take this path.
- The return is not ownership-checked on this path, the same as the template and guidelines returns: the address is always built under `/posts/`, and a slug that is not the owner's lands on the editor's existing not-found screen.
- Overlap to know when selecting: candidate 2 of this run (voice-return-261217) also edits `VoiceLayout.tsx`, in other lines. The two compose: with a post in the address this return wins; without one, candidate 2's rule sends an unmade voice's ← to the 말투 list. Selecting both may need a small merge by hand.
- To compare: on a post whose voice is not made, press the warning's link under ①'s 말투 picker, then ←. Before: the voice's own screens. After: the post, on the screen it was left on.
