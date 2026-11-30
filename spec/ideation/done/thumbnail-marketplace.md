# IDEATION thumbnail-marketplace
> st:converted@261130 | AI-made post thumbnails (대표 이미지) kept as a reusable kit item beside templates, and a marketplace tab where owners share thumbnail and post templates.

## vision
- problem: a Naver Blog post's 대표 이미지 is what lists and search show, so it decides clicks, yet the owner makes it outside the app; a template lives only in the account that made it, so a good form cannot travel between creators
- target: the 체험단 creators POST serves, working on a phone
- core value: a thumbnail that stays true to the owner's own experience (GEN's no-invention rules, MKT's own-experience positioning), and forms shared between creators without making their posts read alike

## explored
- [o] thumbnail material: the owner's photo, untouched, under an optional dim, a template's AI-drawn transparent overlay and app-drawn text; editing photos and fully generated images are not v1
- [o] the app draws the title text in an app-provided font; an image model never draws it
- [o] a post's 대표 이미지 is made in ⑤ 완성; a thumbnail template is made on its own kit screen
- [o] a thumbnail template holds one overlay PNG (or none) and a layout; a post template may name a default thumbnail template
- [o] marketplace character: anyone lists for credits, each listing sells to one buyer, sellers show a nickname and picture, no social layer
- [o] importing gives the buyer a private copy usable at once (keeps TMPL-3)
- [o] sameness is avoided by selling each listing once and blanking a post template's literal text
- [o] money: paid listings only, 70% to the seller as never-expiring credits, 30% kept by no one, no cash-out, no refunds, no price cap
- [x] Deferred to ideation/thumbnail-marketplace-later ← seller ranking, retouching, collages, generated covers, clip covers and more market features were left out of v1

## shape
- requirement (owner, 261130): "이미지 생성 가능한 llm을 통해 썸네일 대표이미지 만드는 기능", "썸네일과 템플릿을 공유할 수 있는 marketplace", "썸네일은 템플릿과 같은 계층", "마켓플레이스는 하단 네비게이터에 추가"
- placement the owner gave: 썸네일 stands at 템플릿's level, an owner-scoped reusable item in 홈's writing kit; the marketplace is a fifth bottom tab beside 홈, 글, 영상 and AI 토너먼트
- flow: 홈 > 썸네일 → overlay request → candidates → layout → save; ⑤ 완성 → 대표 이미지 만들기 → photo·dim·text → 이 글에 사용 → 저장 | 복사 → Naver; 마켓 → detail → 사기 → copy → use; own item → check → price → 올리기 → 판매 중 → 팔림 | 내림
- v1: overlay templates, per-post 대표 이미지 in ⑤, title-change notice, default template per post template, market with one-buyer paid listings, nicknames at first sign-in / not: photo editing, collages, generated covers, clip covers, advertiser conditions, ranking UI, follows, reviews, refunds, cash-out

## domains
- [o] THUMB: owner-scoped thumbnail templates and per-post thumbnails →THUMB
- [o] MARKET: listings, one-buyer purchase, settlement, sale records, reporting →MARKET
- [o] THEME: five tabs with 마켓, a sixth kit piece 썸네일 and its kit screen →THEME
- [o] TMPL: a bought post template under TMPL-3/16/34 →TMPL
- [o] QUOTA: sale-earnings lots and purchase settlement →QUOTA
- [o] MODEL: image-generation consumed by the thumbnail overlay stage →MODEL
- [o] AUTH: nickname and profile picture, the one-time nickname step →AUTH
- [o] POST: ⑤'s 대표 이미지 area →POST
- [x] CLIP: a Naver Clip cover deferred to ideation/thumbnail-marketplace-later ← not v1
- [x] GEN: no change needed ← the untouched photo keeps the no-invention rules intact
- [x] MKT: no change needed ← the untouched photo keeps the own-experience positioning intact
- [x] EXPORT: no change needed ← the image copy follows EXPORT's photo copy as it stands

## open
- -
