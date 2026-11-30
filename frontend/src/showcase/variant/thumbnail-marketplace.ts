// The A/B variant thumbnail-marketplace/b's own mock data (never shipped): the showcase account's
// history with 썸네일 and 마켓 — two confirmed covers, one template taken home, one style on the
// shelf with three sales — and the shelf itself. The entity stores read it as their starting state;
// any other account (every unit test's) starts empty.
import type { MarketItem, MarketPart } from '@/entities/market/model/types'
import type { MarketAccount } from '@/entities/market/model/store'
import { startingChoices } from '@/entities/market/model/structure'
import type { CoverDraft, PostCover } from '@/entities/thumbnail/model/types'

/** The showcase account (`SHOWCASE_USER.id` in `src/showcase/seed.ts`). */
export const DEMO_OWNER = 'haru'

const SEONGSU_COVER: CoverDraft = {
  photo: 'IMG_4115.jpg',
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  styleId: 'style-center',
  textMode: 'own',
  ownText: '성수동 라테 한 잔',
}

/** The demo account's covers: 성수동 라테's confirmed, 애월 숙소's with the advertiser's condition
 *  written and not yet ticked. */
export const DEMO_COVERS: Record<string, PostCover> = {
  'seongsu-latte': {
    slug: 'seongsu-latte',
    draft: SEONGSU_COVER,
    conditions: [{ id: 'seongsu-latte-1', text: '라테가 보이게', checked: true }],
    confirmed: SEONGSU_COVER,
    saved: false,
    setOnNaver: false,
  },
  'aewol-stay': {
    slug: 'aewol-stay',
    // Filled on first read from the post's own first photo and its template's style.
    draft: {
      photo: '',
      offsetX: 0,
      offsetY: 0,
      zoom: 1,
      styleId: '',
      textMode: 'title',
      ownText: '',
    },
    conditions: [{ id: 'aewol-stay-1', text: '숙소 전경이 보이게', checked: false }],
    saved: false,
    setOnNaver: false,
  },
}

const STAY_FLOW: MarketPart[] = [
  { kind: 'role', text: '숙소를 고른 이유' },
  { kind: 'phrase', slot: 2, before: '첫인상' },
  { kind: 'role', text: '첫인상' },
  { kind: 'photo', count: 1 },
  { kind: 'phrase', slot: 5, before: '방 소개', repeat: true },
  {
    kind: 'repeat',
    parts: [
      { kind: 'photo', count: 2 },
      { kind: 'role', text: '방 소개' },
    ],
  },
  { kind: 'role', text: '욕실과 주변' },
  { kind: 'phrase', slot: 8, before: '총평' },
  { kind: 'role', text: '총평' },
  { kind: 'ask', label: '숙박 기간', prompt: '언제, 몇 박 묵었나요?', required: true },
  { kind: 'ask', label: '체크인 방법', prompt: '체크인은 어떻게 했나요?' },
]

const CAFE_CUP: MarketPart[] = [
  { kind: 'role', text: '카페를 찾은 이유' },
  { kind: 'phrase', slot: 2, before: '첫 모금' },
  { kind: 'role', text: '첫 모금' },
  { kind: 'photo', count: 2 },
  { kind: 'ask', label: '주문한 메뉴', prompt: '무엇을 얼마에 주문했나요?', required: true },
  { kind: 'role', text: '머물기 좋은 자리' },
  { kind: 'phrase', slot: 7, before: '한 줄 총평' },
  { kind: 'role', text: '한 줄 총평' },
]

const FIRST_VISIT: MarketPart[] = [
  { kind: 'role', text: '찾아간 이유' },
  { kind: 'photo', count: 1 },
  { kind: 'role', text: '대표 메뉴의 맛' },
  { kind: 'phrase', slot: 4, before: '곁들인 메뉴' },
  { kind: 'role', text: '곁들인 메뉴' },
  { kind: 'ask', label: '웨이팅', prompt: '얼마나 기다렸나요?' },
  { kind: 'role', text: '다시 갈지' },
]

const SERUM_DIARY: MarketPart[] = [
  { kind: 'role', text: '고른 이유와 피부 고민' },
  { kind: 'photo', count: 1 },
  { kind: 'ask', label: '사용 기간', prompt: '며칠째 쓰고 있나요?', required: true },
  { kind: 'phrase', slot: 4, before: '첫 주' },
  { kind: 'role', text: '첫 주' },
  { kind: 'role', text: '한 달 뒤' },
  { kind: 'role', text: '추천하고 싶은 사람' },
]

/** The operators' shelf as the showcase opens on it. */
export const DEMO_SHELF: MarketItem[] = [
  {
    id: 'stay-flow',
    kind: 'template',
    name: '숙소 후기, 동선 순서대로',
    category: 'stay',
    price: 20,
    creator: '',
    summary: '들어서서 방, 욕실, 주변 순서로 걸으며 쓰는 숙박 후기',
    shortName: '숙소 동선',
    reason: '방, 욕실, 주변 순서가 읽기 편해서 골랐어요',
    featured: true,
    taken: 8,
    cap: 50,
    parts: STAY_FLOW,
  },
  {
    id: 'cafe-cup',
    kind: 'template',
    name: '카페 한 잔',
    category: 'cafe',
    price: 0,
    creator: '오후의 잔',
    summary: '첫 모금부터 자리까지, 짧게 남기는 카페 기록',
    taken: 31,
    parts: CAFE_CUP,
  },
  {
    id: 'white-band',
    kind: 'style',
    name: '아래 흰 띠',
    category: 'stay',
    price: 10,
    creator: '하루',
    summary: '사진 아래에 흰 띠를 깔고 고딕으로 제목을 얹어요',
    taken: 3,
    look: { ratio: 'square', overlay: true, place: 'bottom', font: 'gothic', band: 'white' },
    sharedBy: DEMO_OWNER,
  },
  {
    id: 'first-visit',
    kind: 'template',
    name: '맛집 첫 방문',
    category: 'food',
    price: 10,
    creator: '',
    summary: '처음 간 식당을 대표 메뉴 중심으로',
    taken: 12,
    parts: FIRST_VISIT,
  },
  {
    id: 'top-black-band',
    kind: 'style',
    name: '위 검은 띠',
    category: 'food',
    price: 0,
    creator: '먹는 기록',
    summary: '사진 위쪽에 검은 띠, 굵은 고딕',
    taken: 20,
    look: { ratio: 'landscape', overlay: true, place: 'top', font: 'gothic', band: 'black' },
  },
  {
    id: 'serum-diary',
    kind: 'template',
    name: '세럼 30일 기록',
    category: 'beauty',
    price: 20,
    creator: '',
    summary: '첫 주와 한 달 뒤를 나눠 쓰는 화장품 사용기',
    taken: 5,
    parts: SERUM_DIARY,
  },
  {
    id: 'hand-center',
    kind: 'style',
    name: '손글씨 가운데',
    category: 'beauty',
    price: 10,
    creator: '',
    summary: '띠 없이 사진 가운데에 손글씨',
    taken: 9,
    look: { ratio: 'square', overlay: true, place: 'center', font: 'hand', band: 'none' },
  },
]

const cafeChoices = startingChoices(CAFE_CUP)

/** The demo account's market history. */
export const DEMO_MARKET_ACCOUNT: MarketAccount = {
  received: [
    {
      id: 'received-cafe-cup',
      itemId: 'cafe-cup',
      itemName: '카페 한 잔',
      step: 1,
      parts: CAFE_CUP,
      phrases: cafeChoices.phrases.map((choice, index) =>
        index === 0
          ? { ...choice, mode: 'own', text: '문을 열자 고소한 냄새가 먼저 났어요' }
          : choice,
      ),
      asks: cafeChoices.asks,
      photos: cafeChoices.photos,
      finalName: '',
      description: '',
    },
  ],
  listings: [
    {
      id: 'listing-white-band',
      kind: 'style',
      sourceId: 'style-white-band',
      sourceName: '아래 흰 띠',
      displayName: '하루',
      price: 10,
      status: 'published',
      sold: 3,
    },
  ],
  drafts: {
    'template:tmpl-stay': {
      intro:
        '애월읍 ○○로 12 독채에서 2박 하며 다듬은 순서예요. 궁금한 점은 010-2345-6789로 물어보세요.',
      displayName: '',
      paid: true,
      price: 20,
      decisions: {},
    },
  },
  ledger: {
    spent: [],
    earned: [
      { id: 'sale-1', label: '아래 흰 띠', credits: 7 },
      { id: 'sale-2', label: '아래 흰 띠', credits: 7 },
      { id: 'sale-3', label: '아래 흰 띠', credits: 7 },
    ],
  },
}
