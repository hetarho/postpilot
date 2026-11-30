# THUMB thumbnails (대표 이미지)
> r1 | Owner-scoped thumbnail templates holding one AI-drawn transparent overlay and a layout, applied without AI to a post's own photo and an app-drawn title to make that post's 대표 이미지.

## decisions
- THUMB-1 [o] a thumbnail template (썸네일 틀) is an owner-scoped reusable item of the writing kit beside post templates (→THEME-79 →~TMPL-3); a post's 대표 이미지 is a separate per-post result, and editing or deleting a template never changes a 대표 이미지 already confirmed for a post ← the confirmed image may already be on Naver
- THUMB-2 [o] a 대표 이미지 is four layers, bottom to top ← the photo stays what the owner experienced (→~GEN-16 →~MKT), and image models misdraw Hangul
  - the owner's own photo from that post, only positioned and scaled inside the frame; never retouched, recoloured, cut out, combined with another photo or generated
  - an optional dim over the photo: 없음 · 약하게 · 강하게
  - the template's overlay: one transparent-background PNG, or none
  - the title text, drawn by the app in an app-provided font (→THUMB-9); a model never draws or proposes it
- THUMB-3 [o] a model runs only when the owner presses the overlay-drawing action while making or editing a template; opening a screen, previewing, making or re-editing a post's 대표 이미지, editing its text, saving, copying, buying and importing never call a model ← once a template exists, a post's 대표 이미지 costs no credits
- THUMB-4 [o] an overlay request asks for decoration only, on a transparent background, with no text, people, products, food or places in it
  - it carries the owner's free-text request, chosen colours and kinds (테두리 · 모서리 · 띠 · 스티커), all optional
  - the owner may attach up to 3 images of their own (a stamp, a logo, a drawing) and say in the request where each goes ("좌측 하단에 넣어 줘")
  - an attachment is normalized like a post photo, size cap and metadata removal included (→!POST-33), except that it keeps its transparency
  - the model may redraw an attachment; the screen never claims an attachment is reproduced exactly, and the owner judges by the candidates (→THUMB-5)
- THUMB-5 [o] one overlay run draws 1, 2 or 3 candidates, the owner's choice; the owner picks one or runs again (다시 그리기 is a new run); candidates not picked are discarded when the owner saves or leaves the template
- THUMB-6 [o] the overlay model is the 썸네일 오버레이 stage's choice under AI 토너먼트 (→MODEL-14 →MODEL-96), changeable from the template screen through the same picker; before a run the screen shows that model, the candidate count, the run's maximum credits and the current balance, and after it the actual use and the returned difference
  - admission, reservation, settlement and failure compensation follow the AI-job rules (→!QUOTA-13 →!QUOTA-60); there is no automatic retry
  - plan access follows the purpose classification (→!MODEL-57 →!MODEL-68): a free plan draws only with a curated free image model, and a balance short of the maximum refuses the run before it starts
- THUMB-7 [o] a template without an overlay is valid — photo placement, dim and text alone ← every plan can make 대표 이미지 even when no free image model is registered
- THUMB-8 [o] a template holds:
  - name
  - ratio 1:1 (default) or 4:3
  - photo placement: 꽉 채움 (whole frame) or 띠 위쪽만 (above the overlay's band)
  - default dim
  - the overlay PNG, or none
  - text place 위 · 가운데 · 띠 위, font (→THUMB-9), size 작게 · 보통 · 크게, colour
  - it never holds a photo, a post title, a business name or another account's data
- THUMB-9 [o] title text uses only a small app-provided font set; owners never upload fonts ← an exported image embeds the font's glyphs, so every offered font must allow that use
- THUMB-10 [o] a post template may name one default thumbnail template; a post's 대표 이미지 editor preselects the default of the post's template, else the template last used on the account, else no template; the owner may switch per post
- THUMB-11 [o] the 대표 이미지 is made in ⑤ 완성 (→POST-57): a 대표 이미지 area offers 대표 이미지 만들기, or the confirmed image with 이미지 저장 · 이미지 복사 · 다시 편집
  - a post with no photo shows that a photo is needed and opens no editor
  - the area is optional: an empty one never blocks 확정, 발행 or export
- THUMB-12 [o] the 대표 이미지 editor is a focused flow (→THEME-38) with one preview and, under it: template choice (including 틀 없음), the post's photos through the writing editor's own photo strip in the owner order and with each photo's rotation (→!POST-116 →!POST-107), position ↑ ↓ ← → and size − +, dim, text prefilled with the post's current title, font; 이 글에 사용 confirms and returns to ⑤
  - every adjustment has buttons; dragging is never the only way
- THUMB-13 [o] 이미지 저장 and 이미지 복사 hand over the composed image at the template's ratio; 복사 follows the photo clipboard rules (→!EXPORT-13 →!EXPORT-14); the state after saving reads 저장함 and a line tells the owner to set it as 대표 in Naver's editor ← the app cannot see Naver, so it never claims the image is set there
- THUMB-14 [o] when the post's title changes after a 대표 이미지 was confirmed with text taken from the title, ⑤ shows 제목이 바뀌었어요 with 현재 제목으로 바꾸기, which replaces the text without a model and keeps every other setting
- THUMB-15 [o] a published post's 대표 이미지 is read-only with the post (→!POST-74): 다시 편집 and 현재 제목으로 바꾸기 are refused, 저장 and 복사 remain; clearing the URL reopens it (→POST-75)
- THUMB-16 [o] outside thumbnails: photo retouching or brightness, cut-outs, multi-photo collages, model-written or model-suggested title text, advertiser conditions or checklists, Naver Clip covers (9:16), and inserting the 대표 이미지 into the post body or its export

## flow
- template: 홈 > 썸네일 > 새 틀 만들기 → 오버레이 요청(색·종류·첨부) → 그리기(1~3장) → 후보 고르기 | 다시 그리기 | 오버레이 없이 → 사진·딤·글자 배치 → 저장
- post: ⑤ 완성 → 대표 이미지 만들기(사진 없음 → 안내) → 틀·사진·위치·크기·딤·글자 → 이 글에 사용 → 이미지 저장 | 이미지 복사 → 네이버 편집기에서 대표 지정
- title change: 제목 수정 → ⑤ 제목이 바뀌었어요 → 현재 제목으로 바꾸기

## constraints
- the overlay must reach the owner as a transparent-background PNG; a model that cannot emit transparency needs a background-removal step, decided with the task (→MODEL-15)
- an attachment requires an image-generation model that accepts image input; models without it are not offered for a request that carries attachments

## chg
- r1 261130 initial
