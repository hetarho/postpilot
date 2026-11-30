# IDEATION thumbnail-marketplace
> st:ready@261201 | AI-made post thumbnails (대표 이미지) kept as a reusable kit item beside templates, and a marketplace tab where owners share thumbnail and post templates.

## vision
- problem: a Naver Blog post's 대표 이미지 is what lists and search show, so it decides clicks, yet the owner makes it outside the app; a template lives only in the account that made it, so a good form cannot travel between creators
- target: the 체험단 creators POST serves, working on a phone
- core value: a thumbnail that stays true to the owner's own experience (GEN's no-invention rules, MKT's own-experience positioning), and forms shared between creators without making their posts read alike

## explored
- [?] thumbnail material: edit the owner's photos / the owner's photo under an app-drawn text layout / a fully generated image; a generated scene in a sponsored review can show what the owner never experienced
- [?] who draws the title text: the image model, or the app over the image (image models can misdraw Hangul)
- [?] where a thumbnail is made: a step of the post lifecycle (④ or ⑤) or a standalone thumbnail screen
- [?] what a thumbnail template holds: a fixed layout / a style description / reference images, and whether a post template carries a default thumbnail template
- [?] marketplace character: plain library / creator profiles and following / operator curation / community with reviews and variants
- [?] what importing means: a private copy in the importer's account (keeps TMPL-3) or a live link to the author's item
- [?] how shared templates avoid making posts alike, the reason TMPL-16 ships no finished template
- [?] money: free sharing / credits / paid sales and author rewards; sensitive, the owner decides

## shape
- requirement (owner, 261130): "이미지 생성 가능한 llm을 통해 썸네일 대표이미지 만드는 기능", "썸네일과 템플릿을 공유할 수 있는 marketplace", "썸네일은 템플릿과 같은 계층", "마켓플레이스는 하단 네비게이터에 추가"
- placement the owner gave: 썸네일 stands at 템플릿's level, an owner-scoped reusable item in 홈's writing kit; the marketplace is a fifth bottom tab beside 홈, 글, 영상 and AI 토너먼트
- process: the owner sends a code-free planning brief to several outside LLMs (product brief, 19 questions, six contrast axes — material, placement, thumbnail-template character, marketplace character, import, money — and one fixed output format of five drafts each), then brings the answers to gusta-sketch and compares about five drafts there
- flow (candidate): post ④ or ⑤ → 썸네일 만들기 → thumbnail template → generate → pick | regenerate → save | copy → Naver; 마켓 → browse → preview → import as a copy → adapt → use; own item → privacy check → publish
- v1: - / not: - (undecided)

## domains
- [o] THUMB: new domain candidate — owner-scoped thumbnail templates and per-post thumbnails; the first user stage of the image-generation purpose, which MODEL-14 keeps admin-only until a stage consumes it →THUMB →MODEL
- [o] MARKET: new domain candidate — public listings, import, author identity, reporting and takedown; the first cross-account surface, while AUTH has no public identity
- [o] THEME: THEME-38's four tabs become five, THEME-79's five kit pieces gain 썸네일 →THEME
- [o] TMPL: TMPL-3 owner scoping and TMPL-16/TMPL-34 no finished templates, against marketplace imports →MARKET
- [?] QUOTA: (with BILL) image-generation reservation and plan gating; any marketplace money
- [o] GEN: (with MKT, EXPORT) no-invention and own-experience rules applied to images; handing the image to Naver →THUMB
- [?] CLIP: a Naver Clip cover as later scope

## open
- which outside proposals become the about five gusta-sketch drafts
- thumbnail material and Hangul title text under GEN's no-invention rules
- the thumbnail entry point in the post lifecycle and its handoff to Naver (save, copy, first photo)
- thumbnail template contents and their relation to a post template
- whether thumbnails also cover Naver Clip covers
- where the thumbnail model is chosen (an AI 토너먼트 stage) and what a free plan may do
- import semantics against TMPL-3 and sameness against TMPL-16
- public author identity, pre-publication privacy check, reporting, takedown and copyright
- marketplace money (free / credits / paid), the owner's decision
- the fifth tab's name, icon and order at 360px, and how 홈's picture shows a sixth piece
- marketplace scope beyond post and thumbnail templates (video templates, guidelines, voices)
