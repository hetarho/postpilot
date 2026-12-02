# MARKET marketplace (마켓)
> r2 | A primary tab where owners share post structures and thumbnail templates for free, try them on their own post or photo, and import a private copy.

## decisions
- MARKET-1 [o] 마켓 (`/market`) is a primary tab (→THEME-38) and the one surface where an account sees another account's content; everything outside a listing stays private to its owner ← sharing forms between creators needs one cross-account place, and nothing else may leak through it
- MARKET-2 [o] two kinds are listed: 글 구조 (a post template's form, →TMPL-18) and 썸네일 템플릿 (→THUMB-4); video templates, guidelines, voices, spoken voices, memories, posts, photos and clips are never listed
- MARKET-3 [o] a listing is a snapshot taken when it is shared; editing the original afterwards never changes it
- MARKET-4 [o] what a listing carries ← an importer's posts stay in the importer's own words (→~TMPL-16)
  - 글 구조: the form — photo places, repeats, write topics, ask positions, the title area — with every literal span emptied into a marked empty place; supplied facts and example answers are dropped
  - 썸네일 템플릿: its name, request, word choice and only the examples the sharer keeps at the check (→MARKET-5)
  - never the sharer's posts, voices, guidelines, memories, plan, credits or other account data
- MARKET-5 [o] sharing passes one check screen before it is published; no model reads it
  - 원본 · 공개본 side by side, with what is removed and what is kept
  - each example of a thumbnail template kept or removed one by one
  - kept text in which the app finds an address, a phone number or a link by pattern matching is flagged with 지우기 · 두기
- MARKET-6 [o] the market is free: sharing, browsing and 가져오기 cost nothing, and no credit moves between accounts; credits are spent only where a model runs (→THUMB-8) ← keeps settlement, payout and refunds out of the product
- MARKET-7 [o] 가져오기 makes a private copy that is the importer's own owner-scoped item (→!TMPL-3 →THUMB-4), usable at once and marked with its source; later changes on either side never reach the other
- MARKET-8 [o] a listing can be tried on the viewer's own material before 가져오기, and nothing tried is saved
  - 글 구조 → 내 글로 미리보기: the viewer picks one of their posts and sees it laid out in the structure — photo places take the post's photos in order, text places its paragraphs in order, a repeat repeats while material remains, a place left without material shows empty with its label — drawn with the product's post renderer; no model, no credits
  - 썸네일 템플릿 → 내 사진으로 미리보기: the viewer picks a photo of one of their posts or adds one to that post, and the template runs once on it (→THUMB-8, charged), shown before → after
- MARKET-9 [o] the market opens on its large title and one line saying what it holds (→THEME-81): a kind segment 전체 · 글 구조 · 썸네일 템플릿, category chips 맛집 · 카페 · 숙소 · 뷰티 · 생활, name search, newest first; a thumbnail template's row leads with its square example
- MARKET-10 [o] a listing shows the sharer as an anonymous handle, how many accounts imported it and when it was shared; email, login name, blog address and plan never appear on the market
- MARKET-11 [o] a viewer can 담아 두기 a listing (kept in their 담아 둠 list), 숨기기 it for themselves, and 신고 it with a reason, which also hides it for the reporter
- MARKET-12 [o] the app never seeds listings or invents counts; an empty market says nothing is shared yet ← the product ships no finished template (→TMPL-16)
- MARKET-13 [?] a sharer's public nickname and picture, an operator's handling of a report (temporary hide, restore, removal) and withdrawing one's own listing

## flow
- share: 내 템플릿의 ⋯ 메뉴 · 썸네일 템플릿의 버튼 (→THEME-75) > 마켓에 공유하기 → 원본 · 공개본 점검(견본 두기|빼기 · 자동 표시 지우기|두기) → 공유
- browse: 마켓 → 종류 · 분류 · 검색 → 상세 → 내 글로 미리보기 | 내 사진으로 미리보기(크레딧) → 가져오기 → 내 사본 → 사용
- report: 신고(이유) → 내 목록에서 숨김 → 운영자 확인

## constraints
- a listing's stored content is the snapshot taken at the check (→MARKET-3 →MARKET-5); reads of the market never reach the sharer's live items

## chg
- r2 261202 flow share: 내 템플릿 · 썸네일 템플릿 메뉴→내 템플릿's ⋯ menu, 썸네일 템플릿's own button (THEME-75's record-screen rule)
- r1 261201 initial
