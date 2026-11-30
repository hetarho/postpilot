# MARKET marketplace (마켓)
> r1 | A primary tab where any owner sells a snapshot of a thumbnail template or a post template for credits to exactly one buyer, under a public nickname, with per-seller sale records kept for a later ranking.

## decisions
- MARKET-1 [o] 마켓 is the one surface where an account sees another account's content (→THEME-38); everything outside a listing stays private to its owner ← sharing forms between creators needs one cross-account place, and nothing else may leak through it
- MARKET-2 [o] two kinds are listed: thumbnail templates (→THUMB-8) and post templates (→TMPL-18); video templates, guidelines, voices, spoken voices, memories, posts, photos and clips are never listed
- MARKET-3 [o] a listing is a snapshot taken when it is listed; editing the original afterwards never changes the listing, and changing a listing means withdrawing it and listing again while it is unsold
- MARKET-4 [o] what a listing carries ← the buyer's posts stay in the buyer's own words (→~TMPL-16)
  - thumbnail template: its overlay PNG and layout (→THUMB-8)
  - post template: its form — photo places, repeats, `<write>` topics, `<ask>` positions, the title area's write and ask, data fields — with every literal span emptied into a marked empty place; supplied facts and example answers are dropped, and so is its default thumbnail template (→THUMB-10)
  - never: photos, posts, voices, guidelines, memories, plan, credits or any account data of the seller
- MARKET-5 [o] listing passes one check screen before it is published
  - 원본 보기 · 공개본 보기 toggle, and the list of what is removed and what is kept
  - kept text in which the app finds an address, a phone number or a link by pattern matching is flagged, each with 지우기 · 두기; no model reads the listing
  - the seller reads the 공개본 for business names and personal remarks, and confirms they did not copy another's work
  - name, one category, price
- MARKET-6 [o] every listing is paid: the price is in credits, at least 10, a multiple of 10, with no upper limit; there are no free listings ← the seller's 70% is always a whole number of credits
- MARKET-7 [o] a listing sells once: the first completed purchase closes it for good and removes it from the market; of concurrent purchases exactly one completes and the others are refused uncharged ← each form reaches one owner, so posts made from it do not read alike
- MARKET-8 [o] neither a bought item nor a sold original can be listed again; the seller keeps and uses the original, and the buyer's copy is the buyer's own owner-scoped item (→!TMPL-3 →THUMB-1), usable at once, marked with its source (seller nickname, purchase date); later changes on either side never reach the other
- MARKET-9 [o] a purchase completes entirely or not at all: the buyer is charged, the copy is delivered, the seller is credited and the listing is closed together
  - the buyer pays from any spendable credits in the usual consumption order, plan grants included (→!QUOTA-12)
  - the seller receives 70% of the price as one credit lot that never expires; the remaining 30% is credited to no one (price 30 → seller 21, platform 9)
  - a balance below the price refuses the purchase before anything changes and names the shortfall
- MARKET-10 [o] credits earned from sales are spent only inside the app, on AI work and market purchases, and are never paid out as money; what models they can buy still follows the earner's plan (→!QUOTA-2) ← keeps settlement, tax and payout regulation out of the product
- MARKET-11 [o] purchases are final: there are no refunds, and the detail screen says so beside the price ← the buyer holds the content the moment the purchase completes
- MARKET-12 [o] every completed purchase leaves a sale record — listing, kind, seller, buyer, price, seller share, platform share, time — kept after the listing closes, so the number of items each seller sold can be counted for a later seller ranking (파워 셀러); no ranking or sales figure of another seller is shown
- MARKET-13 [o] a listing shows its seller's nickname and profile picture (→!AUTH); a buyer is never shown to the seller or anyone else, and email, login name, blog address and plan never appear on the market
- MARKET-14 [o] the market tab opens on its large title, one line saying what it holds and 올리기 (→THEME-81)
  - a kind segment 전체 · 썸네일 틀 · 글 구조, category chips 맛집 · 카페 · 숙소 · 뷰티 · 생활 · 기타, name search, newest first
  - each row: preview, name, seller nickname, kind, price, 1명 한정
  - no likes, reviews, popularity order, follows or messages
  - an empty market says nothing is listed yet and offers 올리기; the app never seeds listings or invents counts ← the product ships no finished template (→TMPL-16)
- MARKET-15 [o] a listing's detail shows the preview (a thumbnail template over a placeholder photo; a post template as its ordered places), what it contains and excludes, seller, price with the current balance, the 1명 한정 line, the no-refund line, 숨기기 and 신고, and 사기 as the one primary action
- MARKET-16 [o] 내가 올린 것 lists the seller's listings as 판매 중 · 팔림 · 내림 with the credits received per sale and the count of items sold; a 판매 중 listing can be withdrawn (내림)
- MARKET-17 [o] 숨기기 hides a listing for the viewer only; 신고 records a reason, and a master may temporarily hide a listing, restore it or remove it for good after hearing the seller; a sale already completed is never reversed

## flow
- sell: 내 틀·템플릿 메뉴 > 마켓에 올리기 → 원본·공개본 점검(자동 표시 지우기|두기) → 이름·분류·가격 → 올리기 → 판매 중 → 팔림 | 내림
- buy: 마켓 → 분류·검색 → 상세 → 사기(잔액 부족 → 거절) → 내 틀·템플릿에 사본 → 사용
- report: 신고 → master 검토 → 임시 가림 → 유지 | 삭제

## constraints
- no credit moves between accounts except a completed purchase's settlement
- every plan may buy and sell, buying with spendable credits; a master account does not buy (→QUOTA-76)

## chg
- r1 261130 initial
