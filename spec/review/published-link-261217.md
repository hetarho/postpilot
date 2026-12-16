# REVIEW published-link-261217
> st:converted@261217 | scope:frontend/src/features/record-published-url frontend/src/pages/posts/ui/PostsPage.tsx spec/ssot/POST.md | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217b2 (second track of the ym1217k4 invocation), candidate 4 (product: one small capability). A read-only scout walked the end of the writing journey: after the owner pastes the post's Naver address at ⑤'s foot, the screen offers no way to open it.
- One finding. It adds a decision, so the candidate carries POST r60 (POST-130) and the task that implements it; nothing is published as planning until the owner selects the candidate.

## findings
- F1 [o] P3 `frontend/src/features/record-published-url/ui/PublishedUrlField.tsx:120-141`: once the address is saved the form's only visible change is a 지우기 button; the stored address can be opened from the 글 list row (`frontend/src/pages/posts/ui/PostsPage.tsx:266-275`, 발행한 글) but not from the screen where it was just pasted, and `parseNaverBlogUrl` checks only the address's form ← POST-75 itself names a mistyped address as a case; today the owner finds one by leaving for the list →POST-130 →T995

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h) as a candidate only: it adds POST-130, so it stays the owner's choice. No billing, storage, contract or data change; the address is already stored and already shown on the list.
- Evidence checked by the coordinator at 4215f1b: the form's action row (저장, and 지우기 while published) and the list row's anchor (`target="_blank"`, `rel="noreferrer"`, ghost button, `ExternalLink` icon, label `list.history.published`).
- Scope kept to the link. The scout also proposed a 발행됨 badge beside the section heading; it is left out: the editor keeps status words off the screen (POST-45) and a standing state is not presented as an event (POST-49).
- UI reuse: the list row's anchor and the field's link do one job, so the candidate extracts one component into `entities/post` and binds both callers to it.
- To compare: open a published post's ⑤ 완성. Before: 저장 and 지우기 under the address. After: 발행한 글 ↗ beside them, opening the post on Naver in a new tab; the 글 list row looks and behaves as before.
- Implementation: T995 at 38e73c994, integrated as a27bd84a9. A Claude Sonnet worker wrote the code; its session damaged the task file's record (it overwrote a note line and dropped the result heading, and had not run the type check), so the runner refused the submission; a second Claude Sonnet session restored the record, ran both acceptance commands, changed no code and submitted. `PublishedPostLink` in `entities/post` is the one 발행한 글 anchor: the 글 list row renders it with its previous markup and classes, and `PublishedUrlForm` renders it in the action row after 지우기 only while the post is published, opening the stored address. The label moved to `entities/post`'s catalog and `list.history.published` left with its last use.
- Tests added in `PublishedUrlField.test.tsx`: a published post's link has the stored address, `target="_blank"` and `rel="noreferrer"`, sits in the row with 저장 and 지우기, keeps the stored address while different text is typed, and is gone after 지우기; a finalized post and a draft have none.
- Checks run by the coordinator at fb33dac0e: `pnpm check:task` against the Yammy base (changed-file ESLint and Prettier, related Vitest 264 files / 2,365 tests, `pnpm lint:fsd`, `pnpm lint:style`) and `pnpm --filter ./frontend exec tsc -b` all pass. The finishing session's acceptance runs: 1 file / 12 tests, then 44 files / 478 tests, `tsc -b`, `lint:fsd`, `lint:style`.
- Spec lint note: the task names six non-test paths where the guideline is five (one component, two callers, two catalogs and the barrel); it was kept as one task because the UI reuse rule binds every caller in the same change.
- Independent review: the runner's review session approved 38e73c994 with no finding; the Codex review of the final head is in the Yammy save record.
- Not run here: a browser. The link's look in the row was not seen: on a phone 저장 is a full-width button while 지우기 and the link are ghost buttons of their own width, so how the row wraps there is the first thing to look at.
