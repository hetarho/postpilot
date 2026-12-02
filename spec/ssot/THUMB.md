# THUMB thumbnails (대표 이미지)
> r7 | A post's 대표 이미지 is one square image that an image-generation model draws onto one of the owner's own photos, following a reusable thumbnail template (an overlay request); words on it are optional.

## decisions
- THUMB-1 [o] a 대표 이미지 is one square (1:1) image per post — the tile Naver Blog's grid view (앨범형) shows — and every thumbnail template example, preview and result is shown square ← the grid tile is what lists and search show
- THUMB-2 [o] it is made from one of that post's own photos: an image-generation model receives the photo and the request and draws an overlay onto it — words, decoration or a photographic finish — and the app draws nothing on the image itself ← an app-drawn frame reads as a template, not as the owner's post; measured 261201: 13 of 13 example runs drew the given Hangul exactly
  - the request tells the model to keep the photo itself unchanged (scene, objects, colours, composition), crop it to a centred square and add only what the template asks for
  - it also tells the model the result is a reusable overlay drawn on top of the photo: no person, face, body, character, mascot, animal, food, product or other object is added to the scene, nothing in it is removed, replaced or moved, and mood words (cute, lively, cozy, luxurious) describe the overlay's colours, shapes, stickers and lettering, never content to put into the photo ← a mood word read as content drew a stranger into the owner's photo
  - a style request shapes the overlay, including its frame, stickers and layout. The latest kept example is the template cover and visual reference. A market preview or import uses the listing’s own cover. Reuse its foreground design and placement on the newly selected photo with the current words. Without an example, design the overlay from the request
  - a model that takes only one input image gets the photo alone, so its overlay follows the request without the example (→MODEL-103)
  - the photo is never replaced by a generated scene ← a sponsored review must show what the owner actually experienced (→~GEN-16)
- THUMB-3 [o] words are optional, one of three, and the chosen words reach the model verbatim to be drawn exactly
  - 제목: the post's current title, prefilled and editable before making
  - 직접 쓰기: any words the owner types
  - 글자 없음: the image alone
- THUMB-4 [o] a thumbnail template (썸네일 템플릿) is an owner-scoped reusable item of the writing kit beside post templates (→THEME-79 →~TMPL-3): a name, the overlay request in the owner's own words, the default word choice (→THUMB-3) and its examples (the photo before → the result after); it never holds a post title, a business name or another account's data
- THUMB-5 [o] a template's examples are made by the owner with 견본 만들기 on one of their own photos, or with none on a plain canvas (→THUMB-14) (a model run, →THUMB-8); each can be removed, and a template may have none
  - the photo may be one the owner adds on the template screen (→THUMB-15): it is the owner's own, belongs to no post and is never shown to another account
- THUMB-6 [o] ⑤ 완성 carries a 대표 이미지 area (→POST-57): 대표 이미지 만들기 opens `/posts/<slug>/thumbnail`; a confirmed image shows square with 이미지 저장 · 이미지 복사 · 다시 만들기
  - a post with no photo shows that a photo is needed and opens nothing
  - the area is optional: an empty one never blocks 확정, 발행 or export
- THUMB-7 [o] making a 대표 이미지 is one screen, in this order
  - the post's photos through the writing editor's own photo strip (→!POST-116), one chosen
  - the owner's templates as square tiles, each showing its example for the chosen photo when it has one
  - the word choice (→THUMB-3) and the post's 광고주 조건, which are added to the request
  - 만들기 → making → the square result → 다시 만들기 (a new run) | 이 글에 사용 (confirms it as the post's 대표 이미지 and returns to ⑤) | 내려받기
- THUMB-8 [o] a model runs only on an explicit action — 만들기, 다시 만들기, 견본 만들기, 수정하기 (→THUMB-16) and the market's 내 사진으로 미리보기 (→MARKET-8) — each charged in credits through the shared approval: the model, the run's maximum credits and the balance before; the actual use and the returned difference after
  - admission, reservation, settlement and failure compensation follow the AI-job rules (→!QUOTA-13 →!QUOTA-60); there is no automatic retry
  - the run's maximum credits are its reservation: one image call with both input images a run may send — the chosen photo and the template's saved example — priced as QUOTA-14's image-generation call (→!QUOTA-14)
  - opening a screen, choosing a photo or a template, editing words, saving, copying and importing never call a model
- THUMB-9 [o] the model is the 썸네일 stage's choice under AI 모델 (→MODEL-14); only image models that take an input image are offered, whether served on chat completions or the images endpoint (→MODEL-103) ← the result must be the owner's photo, edited
- THUMB-10 [o] 이미지 저장 and 이미지 복사 hand over the square image; 복사 follows the photo clipboard rules (→!EXPORT-13 →!EXPORT-14); the app never claims the image is set as 대표 in Naver ← the app cannot see Naver
- THUMB-11 [o] editing or deleting a template never changes a 대표 이미지 already confirmed for a post ← the confirmed image may already be on Naver
- THUMB-12 [o] the 썸네일 piece, the 마켓 tab and every THUMB and MARKET screen and route (`/thumbnails`, `/market`, `/posts/<slug>/thumbnail`) ship in every build, production included; no build flag hides them (→THEME-38 →THEME-79), and what they show is the account's server data, never demo data
- THUMB-13 [o] no ready-made picture is shown anywhere: every example and preview is the result of a run on an owner's own photo, or on the plain canvas a sample made without one uses (→THUMB-14), and a template, listing or screen without one shows none ← a picture the owner's request did not make misleads what the request will do
- THUMB-14 [o] making or editing a template is one guided flow of three screens (→THEME-52), in this order
  - 테스트 사진: the kept photo (→THUMB-15) through the writing editor's own photo slot in its one-photo shape (→!POST-116): shown large and square as the result will be cropped, centred, with 사진 올리기 — 사진 바꾸기 once one stands — and 촬영 over it, and ✕ in its corner to delete it after the shared confirm; nothing is chosen
  - the photo is optional: without one, 견본 만들기 draws the frame and decoration alone on a plain canvas whose window a real photo fills when the template is used ← a template may be a frame alone
  - 느낌 설명: the request in the owner's own words, the word choice (→THUMB-3) and the words to try
  - 틀: 견본 만들기 (→THUMB-8) → the result beside its photo, before → after → a name → 저장; once a sample stands, the request stands editable above it, so the next 다시 만들기 runs the reworded request while the sample on screen stays until it is replaced
  - the screens' progress jumps between them under THEME-56: 느낌 설명 is open with or without a photo, and 틀 while the request and its words are filled
  - there is no ready-made request, template or market listing to start from ← a request written for someone else's look is not the owner's
- THUMB-15 [o] an account keeps at most ONE photo added on the template screen (its 테스트 사진), with no expiry and never swept, and it is offered in the 테스트 사진 step of every template the owner makes or edits ← the owner reuses one sample photo every time instead of adding it again
  - adding another photo on the template screen replaces it: the earlier one is deleted, so one is kept at a time
  - replacing it never changes an existing template's examples, which keep their own before and after images (→~THUMB-11)
  - the owner deletes it with ✕ (→THUMB-14): its row and object go, an unknown or another account's photo is not found, and examples made from it keep their own copies
  - it stays the owner's own (→THUMB-5); deleting the account deletes it with the rest of the account's data
- THUMB-16 [o] 수정하기 changes a finished run's square slightly instead of drawing again: under the result on every screen that makes one (a template's 틀, a post's 대표 이미지, the market's preview), the owner writes the change and 수정해서 만들기 sends the square on screen back to the image model ← a small fix should not cost the look that is already right
  - the code-owned request says the image is a thumbnail template (a photo with a graphic overlay), to make only the owner's change and keep everything else — layout, frame, stickers, colours, lettering and the photo — and to add no person, face, character, animal or object to the photo (→THUMB-2)
  - the new square keeps the earlier run's photo, words and template, so it is shown and kept as a fresh run would be; its example's before is that photo
  - it is charged as 다시 만들기 (→THUMB-8) and needs the run that made the square: a square saved earlier without its run offers no 수정하기
  - only the caller's own finished run is revised; the change is the owner's words, non-empty and within the request's limit

## flow
- template: 홈 > 썸네일 > 새 템플릿 | 템플릿 편집 → ① 테스트 사진(간직한 사진 | 올리기·바꾸기 → 간직한 사진 교체 | ✕ → 삭제 | 사진 없이) → ② 느낌 설명 · 글자(제목|직접 쓰기|글자 없음) · 견본 글자 → ③ 견본 만들기(크레딧) → 전·후 결과 → (요청 고쳐) 다시 만들기 | 수정하기(바꿀 점 → 크레딧) → 이름 → 저장
- post: ⑤ 완성 → 대표 이미지 만들기(사진 없음 → 안내) → 사진 · 템플릿 · 글자 · 광고주 조건 → 만들기(크레딧) → 결과 → 다시 만들기 | 수정하기(바꿀 점 → 크레딧) | 이 글에 사용 → ⑤ → 이미지 저장 | 이미지 복사 → 네이버 편집기에서 대표 지정

## constraints
- the model must accept an input image and return a square image of at least 768 px; a model that only generates from text, or is served on neither chat completions nor the images endpoint, is never offered

## chg
- r7 261202 THUMB-2✎ +the request names the result a reusable overlay, adds no person or object to the scene and reads mood words as the overlay's style; THUMB-5✎ examples on an owner's photo→or on a plain canvas with none; THUMB-8✎ +수정하기; THUMB-9✎ under AI 토너먼트→AI 모델; THUMB-13✎ +the plain canvas; THUMB-14✎ 견본 사진 chosen from the strip→테스트 사진 shown large with 올리기·바꾸기·촬영 and ✕, optional, a reworded request for 다시 만들기 on 틀, progress jumps; THUMB-15✎ 견본 사진→테스트 사진, +the owner deletes it; THUMB-16+ 수정하기 on a finished run
- r6 261202 THUMB-9✎ input-image models→input-image models on chat completions or the images endpoint; THUMB-2✎ +a one-input-image model gets the photo alone; constraints✎ +a model on neither endpoint is never offered
- r5 261201 THUMB-8✎ maximum credits at the catalog's text completion price→the reservation itself: one image call with the photo and the saved example, priced as QUOTA-14's image-generation call
- r4 261201 THUMB-12✎ shown only in development or with `VITE_THUMBNAIL_MARKET_PREVIEW=1` (four-tab, five-piece app elsewhere)→shipped in every build, production included, no flag; THUMB-15✎ [?] retention of added photos→[o] one kept 견본 사진 per account, no expiry, replaced by the next upload, offered in every template's 견본 사진 step; THUMB-14✎ 견본 사진 step +the kept photo first
- r3 261201 THUMB-2✎ request alone → request with the saved frame on subsequent photos
- r1 261201 initial
- r2 261201 template editor: 이름 · 요청 · 글자 · 견본 on one screen → three guided screens with the owner's own description only (THUMB-14); sample photo may be added on the template screen (THUMB-5); bundled examples → no ready-made picture anywhere (THUMB-13); retention of added photos open (THUMB-15)
