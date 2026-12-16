# REVIEW naver-marker-emoji-fold-261217
> st:converted@261217 | scope:frontend/src/features/export-naver/model/convert.ts | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217p3 (third track of the ym1217k4 invocation), candidate 3 (quality). A read-only scout evaluated the caption fold of the Naver photo marker on emoji captions.
- One finding, one task. EXPORT-5 is unchanged: an emoji is a symbol, and the invisible code points that ride with it are folded with it.

## findings
- F1 [o] P3 `frontend/src/features/export-naver/model/convert.ts:75-80`: bug: `foldCaption` folds runs of whitespace, punctuation and symbols, but the code points that only exist as parts of an emoji sequence, the variation selectors U+FE0E and U+FE0F, the zero-width joiner U+200D and the keycap mark U+20E3, are in none of those classes and survive, so a caption of `❤️` leaves the marker `사진_1_` + U+FE0F + `_사진` where EXPORT-5 and the function's own comment give the bare `사진_1_사진`, and `맛있다 ❤️` leaves `사진_1_맛있다_` + U+FE0F + `_사진` ← evaluated 261217 with the function's expression in Node: `❤️` → U+FE0F alone; `👨‍👩‍👧 가족` → U+200D `_` U+200D `_가족`; `✨` and `🙂` fold to nothing as intended; the marker is what the owner pastes into Naver and replaces by a double-click, and an invisible character inside it travels with it →T1001

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded bug fix in one expression with no decision, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the expression `/[\s\p{P}\p{S}]+/gu`, EXPORT-5's sub-line (every run of whitespace, punctuation and symbols becomes one `_`; a caption that folds to nothing is the bare marker), the existing test table (only `🙂`, a single code point), and the evaluated outputs above.
- Reach, not measured: captions are mostly AI-written; the sequences appear when a caption carries an emoji typed on a phone (❤️ ☀️ ☕️ ⭐️) or a joined family or profession emoji.
- Wording, for the owner: EXPORT-5 names whitespace, punctuation and symbols. The four code points are format characters and a mark that have no use in a caption except inside an emoji sequence, so the fix is read as within the decision; `1️⃣` folds to `1`. If the owner reads the wording strictly, the decision wants one more clause.
- Not verified: whether the stray character breaks the one-double-click selection in Chrome (needs a browser).
