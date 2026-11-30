// The showcase account: one signed-in blogger on the pro plan with a writing kit, four posts at
// four steps of the editor, and photos served from `public/showcase/`. Fed to the same fake
// backend the route tests use (`@/test/session`), so every screen reads it through its real
// queries. Deterministic: no clock, no randomness.
import { create } from '@bufbuild/protobuf'
import {
  BlockSchema,
  BlockType,
  GalleryLayout,
  ObservationSchema,
  PostContentSchema,
  PostCreditsBasis,
  ProtoPlan,
  Stage,
  type Observation,
  type PostContent,
} from '@/shared/api'
import type { FakeAuthOptions } from '@/test/session'
import type { FakeModel } from '@/test/providers'
import type { FakePostRow, FakePostTemplate, FakePostVoice } from '@/test/posts'
import type { MockState } from './mock-state'

export const SHOWCASE_USER = {
  id: 'haru',
  email: 'haru.blog@example.com',
  emailVerified: true,
  plan: ProtoPlan.PRO,
}

/** 120 credits: what is left of today's grant plus the rest of one purchased pack. */
export const SHOWCASE_BALANCE = {
  credits: 120,
  unlimited: false,
  dailyGrant: 85,
  monthlyBonus: 1070,
  dailyResetsAt: '2026-11-30T15:00:00Z',
  bonusResetsAt: '2026-12-14T15:00:00Z',
  renewsAt: '2026-12-14T15:00:00Z',
  lots: [
    { kind: 'daily', granted: 85, remaining: 40, expiresAt: '2026-11-30T15:00:00Z' },
    { kind: 'purchased', granted: 1000, remaining: 80, expiresAt: '2027-11-14T15:00:00Z' },
  ],
}

/** Where the sample photos live (`frontend/public/showcase/`). */
export const SHOWCASE_PHOTO_BASE = '/showcase'

export interface ShowcasePhoto {
  id: string
  /** The name the owner's phone gave it; post content places photos by this name. */
  filename: string
  /** The drawing in `public/showcase/` standing in for the stored JPEG. */
  asset: string
  width: number
  height: number
  scene: string
  mood: string
  objects: string[]
  events?: string[]
  visibleText?: string
}

const OBSERVE_MODEL = 'openrouter/google/gemini-2.5-flash'

const CAFE_PHOTOS: ShowcasePhoto[] = [
  {
    id: 'seongsu-1',
    filename: 'IMG_4102.jpg',
    asset: 'cafe-exterior.svg',
    width: 1200,
    height: 900,
    scene: '붉은 벽돌 건물 1층에 자리한 카페 입구',
    mood: '따뜻함',
    objects: ['벽돌 외벽', '검은 프레임 유리문', '화분', '간판'],
    visibleText: 'HARUGYEOL COFFEE',
  },
  {
    id: 'seongsu-2',
    filename: 'IMG_4108.jpg',
    asset: 'cafe-window.svg',
    width: 900,
    height: 1200,
    scene: '오후 햇빛이 길게 드는 창가 바 테이블',
    mood: '여유로움',
    objects: ['창가 좌석', '라테 잔', '작은 화분', '나무 선반'],
  },
  {
    id: 'seongsu-3',
    filename: 'IMG_4115.jpg',
    asset: 'cafe-latte.svg',
    width: 1080,
    height: 1080,
    scene: '하트 라테아트가 올라간 라테를 위에서 내려다본 모습',
    mood: '포근함',
    objects: ['라테', '하트 라테아트', '원목 테이블', '티스푼', '쿠키'],
  },
  {
    id: 'seongsu-4',
    filename: 'IMG_4121.jpg',
    asset: 'cafe-dessert.svg',
    width: 1200,
    height: 900,
    scene: '대리석 테이블 위 바스크 치즈케이크와 아이스 아메리카노',
    mood: '산뜻함',
    objects: ['바스크 치즈케이크', '블루베리', '아이스 아메리카노', '포크'],
  },
  {
    id: 'seongsu-5',
    filename: 'IMG_4130.jpg',
    asset: 'cafe-counter.svg',
    width: 1200,
    height: 900,
    scene: '에스프레소 머신과 메뉴판이 보이는 바 카운터',
    mood: '차분함',
    objects: ['에스프레소 머신', '그라인더', '펜던트 조명', '메뉴판'],
    events: ['바리스타가 우유를 데우는 중'],
    visibleText: 'MENU',
  },
]

const AEWOL_PHOTOS: ShowcasePhoto[] = [
  {
    id: 'aewol-1',
    filename: 'IMG_5201.jpg',
    asset: 'stay-exterior.svg',
    width: 1200,
    height: 900,
    scene: '해 질 녘 돌담 너머로 불이 켜진 하얀 독채',
    mood: '고요함',
    objects: ['현무암 돌담', '독채', '귤나무', '정원 조명'],
  },
  {
    id: 'aewol-2',
    filename: 'IMG_5207.jpg',
    asset: 'stay-living.svg',
    width: 1200,
    height: 900,
    scene: '통창 너머로 바다 수평선이 보이는 거실',
    mood: '탁 트임',
    objects: ['패브릭 소파', '통창', '바다', '러그', '플로어 스탠드'],
  },
  {
    id: 'aewol-3',
    filename: 'IMG_5214.jpg',
    asset: 'stay-bath.svg',
    width: 900,
    height: 1200,
    scene: '창가에 놓인 원형 욕조와 수건',
    mood: '아늑함',
    objects: ['욕조', '창문', '수건', '캔들'],
  },
  {
    id: 'aewol-4',
    filename: 'IMG_5222.jpg',
    asset: 'stay-breakfast.svg',
    width: 1200,
    height: 900,
    scene: '나무 트레이에 차린 조식을 위에서 찍은 모습',
    mood: '상쾌함',
    objects: ['토스트', '달걀 프라이', '샐러드', '귤 주스', '커피'],
  },
]

const JEJU_HOUSE_PHOTOS: ShowcasePhoto[] = [
  {
    id: 'jeju-1',
    filename: 'IMG_3301.jpg',
    asset: 'house-yard.svg',
    width: 1200,
    height: 900,
    scene: '잔디 마당과 낮은 돌담이 있는 단층 돌집',
    mood: '평화로움',
    objects: ['돌담', '잔디 마당', '단층집', '야자수'],
  },
  {
    id: 'jeju-2',
    filename: 'IMG_3305.jpg',
    asset: 'house-bedroom.svg',
    width: 1200,
    height: 900,
    scene: '흰 침구가 깔린 침실과 커튼 사이로 드는 빛',
    mood: '포근함',
    objects: ['침대', '흰 침구', '원목 헤드보드', '협탁 조명'],
  },
  {
    id: 'jeju-3',
    filename: 'IMG_3312.jpg',
    asset: 'house-sea.svg',
    width: 1200,
    height: 900,
    scene: '나무 테라스의 의자 두 개와 그 너머 바다',
    mood: '느긋함',
    objects: ['테라스', '라운지 의자', '바다', '수평선'],
  },
]

const TIDY_PHOTOS: ShowcasePhoto[] = [
  {
    id: 'tidy-1',
    filename: 'IMG_6001.jpg',
    asset: 'tidy-vanity.svg',
    width: 1200,
    height: 900,
    scene: '정리한 화장대 위 세럼 병과 크림 단지',
    mood: '깔끔함',
    objects: ['세럼 병', '스포이트', '크림 단지', '트레이'],
  },
  {
    id: 'tidy-2',
    filename: 'IMG_6004.jpg',
    asset: 'tidy-shelf.svg',
    width: 1200,
    height: 900,
    scene: '바구니와 수건으로 나눠 정리한 욕실 선반',
    mood: '정돈됨',
    objects: ['라탄 바구니', '개어 둔 수건', '디스펜서'],
  },
]

/** Every sample photo, by post slug. */
export const SHOWCASE_PHOTOS: Readonly<Record<string, readonly ShowcasePhoto[]>> = {
  'seongsu-latte': CAFE_PHOTOS,
  'aewol-stay': AEWOL_PHOTOS,
  'jeju-house': JEJU_HOUSE_PHOTOS,
  'weekend-tidy': TIDY_PHOTOS,
}

export function showcasePhotoUrl(photo: ShowcasePhoto): string {
  return `${SHOWCASE_PHOTO_BASE}/${photo.asset}`
}

function images(photos: readonly ShowcasePhoto[]) {
  return photos.map((photo) => ({
    id: photo.id,
    filename: photo.filename,
    width: photo.width,
    height: photo.height,
    viewUrl: showcasePhotoUrl(photo),
  }))
}

function observations(photos: readonly ShowcasePhoto[]): Observation[] {
  return photos.map((photo) =>
    create(ObservationSchema, {
      file: photo.filename,
      scene: photo.scene,
      mood: photo.mood,
      objects: photo.objects,
      events: photo.events ?? [],
      visibleText: photo.visibleText ?? '',
      peoplePresent: false,
      model: OBSERVE_MODEL,
    }),
  )
}

const text = (content: string) => create(BlockSchema, { type: BlockType.TEXT, content })
const heading = (content: string) =>
  create(BlockSchema, { type: BlockType.HEADING, level: 2, content })
const image = (file: string, alt: string, caption = '') =>
  create(BlockSchema, { type: BlockType.IMAGE, file, alt, caption })

const VOICE_DEFAULT: FakePostVoice = { id: 'voice-default', name: '나의 말투' }
const VOICE_REVIEW: FakePostVoice = { id: 'voice-review', name: '또박또박 리뷰 말투' }

export const SHOWCASE_TEMPLATES = [
  {
    id: 'tmpl-cafe',
    name: '카페 기록',
    description: '방문 계기 → 공간 → 메뉴 → 총평 순서로 남기는 카페 후기',
    titleArea: '<write>동네와 대표 메뉴</write>',
    body: [
      '<write>방문한 이유와 첫인상</write>',
      '<slot kind="photo"/>',
      '<write>자리와 공간 분위기</write>',
      '<slot kind="photo" count="2"/>',
      '<ask label="주문한 메뉴" required="true">무엇을 얼마에 주문했나요?</ask>',
      '<write>맛과 온도, 양</write>',
      '<ask label="총평 별점">직접 매긴 별점과 그 이유는 무엇인가요?</ask>',
      '',
      '오늘도 좋은 하루 보내세요',
    ].join('\n'),
    targetLength: 1500,
    tagCount: 5,
    postCount: 1,
  },
  {
    id: 'tmpl-stay',
    name: '숙소 후기',
    description: '위치 · 객실 · 욕실 · 조식 순서로 정리하는 숙박 후기',
    titleArea: '',
    body: [
      '<write>숙소를 고른 이유와 위치</write>',
      '<repeat each="photo">',
      '<slot kind="photo" count="2"/>',
      '<write>사진 속 공간과 쓰임</write>',
      '</repeat>',
      '<ask label="숙박 기간" required="true">언제, 몇 박 묵었나요?</ask>',
      '<ask label="아쉬운 점">불편했던 점이 있었나요?</ask>',
      '',
      '<write>다시 묵고 싶은 이유</write>',
    ].join('\n'),
    targetLength: 2000,
    tagCount: 6,
    postCount: 2,
  },
  {
    id: 'tmpl-product',
    name: '제품 사용기',
    description: '써 본 기간과 전후 변화를 담는 제품 리뷰',
    titleArea: '',
    body: [
      '<write>제품을 고른 이유</write>',
      '<slot kind="photo"/>',
      '<ask label="사용 기간" required="true">얼마나 써 봤나요?</ask>',
      '<write>써 보며 달라진 점</write>',
      '<write>추천하고 싶은 사람</write>',
    ].join('\n'),
    postCount: 0,
  },
]

const templateRef = (id: string): FakePostTemplate => {
  const template = SHOWCASE_TEMPLATES.find((candidate) => candidate.id === id)!
  return {
    id: template.id,
    name: template.name,
    targetLength: template.targetLength,
    tagCount: template.tagCount,
  }
}

const SEONGSU_CONTENT: PostContent = create(PostContentSchema, {
  title: '성수동 라테 한 잔',
  summary: '성수동 붉은 벽돌 건물 1층 카페에서 라테와 바스크 치즈케이크를 맛본 기록',
  tags: ['성수카페', '성수동라테', '서울카페추천', '바스크치즈케이크', '협찬'],
  blocks: [
    text(
      '성수역 3번 출구에서 연무장길 쪽으로 5분쯤 걸으면 붉은 벽돌 건물 1층에 하루결 커피가 나온다. 검은 프레임 유리문 너머로 조명이 따뜻해서 멀리서도 눈에 띄었다.',
    ),
    text(
      '성수카페는 워낙 많아서 고르기 어려운데, 이곳은 평일 오후에도 자리가 넉넉해서 혼자 작업하기 좋다는 이야기를 듣고 찾아갔다. 매장은 길쭉한 직사각형이고 안쪽으로 갈수록 조명이 낮아진다.',
    ),
    image('IMG_4102.jpg', '붉은 벽돌 건물 1층의 카페 입구', '연무장길 벽돌 건물 1층'),
    heading('창가 자리'),
    text(
      '오후 세 시쯤 들어갔더니 창가 바 테이블에 햇빛이 길게 들어와 있었다. 콘센트가 자리마다 있어서 노트북을 펴 두고 한 시간 넘게 머물렀다. 창가 자리는 여섯 석뿐이라 주말에는 금방 찬다고 한다. 음악 소리가 크지 않아서 짧은 통화 정도는 부담 없었다.',
    ),
    image('IMG_4108.jpg', '햇빛이 드는 창가 바 테이블'),
    heading('라테와 바스크 치즈케이크'),
    create(BlockSchema, {
      type: BlockType.GALLERY,
      files: ['IMG_4115.jpg', 'IMG_4121.jpg'],
      layout: GalleryLayout.COLLAGE,
      alt: '라테와 치즈케이크',
      caption: '라테 6,000원 · 바스크 치즈케이크 7,500원',
    }),
    text(
      '라테는 우유 맛이 진하고 끝맛이 고소했다. 평소처럼 오트 우유로 바꿨는데 추가 요금이 없었다. 치즈케이크는 겉이 살짝 그을려 쌉싸름하고 속은 꾸덕해서 라테와 잘 어울렸다.',
    ),
    text(
      '라테 온도는 받자마자 마시기 좋을 만큼 따뜻했다. 시럽을 넣지 않아도 은근한 단맛이 있었고, 마지막 한 모금까지 거품이 남아 있었다. 치즈케이크는 한 조각이 손바닥만 해서 혼자 먹기에 넉넉했다.',
    ),
    image('IMG_4130.jpg', '에스프레소 머신이 놓인 바 카운터', '주문은 카운터에서'),
    text(
      '주문은 입구 오른쪽 카운터에서 하고, 음료가 나오면 진동벨로 알려 준다. 원두는 두 가지 중에 고를 수 있는데 라테에는 고소한 쪽을 추천받았다. 다음에는 오전에 가서 핸드드립도 마셔 보고 싶다.',
    ),
    create(BlockSchema, {
      type: BlockType.QUOTE,
      content: '우유 맛이 진한 라테를 찾는다면 한 번쯤 들러 볼 만하다.',
    }),
    create(BlockSchema, {
      type: BlockType.LIST,
      items: [
        '위치: 서울 성동구 연무장길 00-0 1층',
        '영업시간: 매일 10:00~21:00 (라스트오더 20:30)',
        '문의: 02-000-0000',
      ],
    }),
    text('이 글은 하루결 커피로부터 음료를 제공받아 솔직하게 작성했습니다.'),
  ],
})

const AEWOL_CONTENT: PostContent = create(PostContentSchema, {
  title: '애월 바다 앞 독채에서 보낸 2박',
  summary: '애월 해안도로 근처 돌담 독채에서 두 밤을 묵은 숙박 후기',
  tags: ['애월숙소', '제주독채', '제주숙소추천', '오션뷰숙소', '애월여행', '협찬'],
  blocks: [
    text(
      '렌터카로 애월 해안도로를 따라가다 마을 안쪽으로 조금 들어가면 돌담에 둘러싸인 하얀 독채가 있다. 해 질 녘에 도착했는데 정원 조명이 하나둘 켜져서 첫인상이 좋았다.',
    ),
    image('IMG_5201.jpg', '돌담 너머의 하얀 독채', '해 질 녘 도착'),
    heading('바다가 보이는 거실'),
    text(
      '거실 한쪽 벽이 통창이라 소파에 앉으면 수평선이 그대로 보인다. 러그와 스탠드 조명까지 갖춰져 있어 밤에도 아늑했다.',
    ),
    image('IMG_5207.jpg', '통창 너머 바다가 보이는 거실'),
    heading('창가 욕조'),
    text('욕실 창가에 원형 욕조가 있어 저녁마다 물을 받아 두었다. 수건과 어메니티는 넉넉했다.'),
    image('IMG_5214.jpg', '창가에 놓인 원형 욕조'),
    heading('조식'),
    text('아침에는 토스트와 달걀 프라이, 귤 주스가 트레이에 담겨 문 앞에 놓여 있었다.'),
    image('IMG_5222.jpg', '트레이에 차린 조식'),
    text('욕실 환풍이 조금 약한 것만 빼면 다시 묵고 싶은 곳이었다.'),
  ],
})

/** The four posts, newest first: ⑤ 완성, ④ 다듬기, ③ 스토리라인, ① 생성. */
function posts(): FakePostRow[] {
  return [
    {
      slug: 'seongsu-latte',
      title: '성수동 라테 한 잔',
      memo: '하루결 커피 협찬. 라테는 오트 우유로 변경, 치즈케이크 같이 주문. 창가 자리 콘센트 있음.',
      status: 'finalized',
      createdAt: '2026-11-26T05:00:00Z',
      updatedAt: '2026-11-30T05:10:00Z',
      voice: VOICE_DEFAULT,
      template: templateRef('tmpl-cafe'),
      field: 'cafe',
      templateAnswers: [
        { label: '주문한 메뉴', text: '라테 6,000원, 바스크 치즈케이크 7,500원' },
        { label: '총평 별점', text: '4.5점. 라테가 진하고 자리가 편했다' },
      ],
      images: images(CAFE_PHOTOS),
      observations: observations(CAFE_PHOTOS),
      content: SEONGSU_CONTENT,
      contentRevision: 3n,
      inputRevision: 1n,
      machineBaselineRevision: 1n,
      canFinalize: true,
      finalizedRevision: 3n,
      finalizedAt: '2026-11-30T05:10:00Z',
      targetLength: 1500,
      tagCount: 5,
      useMemory: true,
      storyline: {
        paragraphs: [
          { text: '벽돌 건물 1층 입구에서 받은 첫인상', files: ['IMG_4102.jpg'] },
          { text: '햇빛이 드는 창가 자리', files: ['IMG_4108.jpg'] },
          { text: '라테와 치즈케이크의 맛', files: ['IMG_4115.jpg', 'IMG_4121.jpg'] },
          { text: '카운터와 주문 방법', files: ['IMG_4130.jpg'] },
        ],
      },
      campaign: true,
      advertiserGuide: {
        text: [
          '대표 사진은 라테가 보이게 올려 주세요',
          '매장 위치와 영업시간을 본문에 적어 주세요',
          '제공받았다는 문구를 글 끝에 넣어 주세요',
        ].join('\n'),
        keywords: ['성수카페', '라테'],
        minChars: 600,
        minPhotos: 5,
        hashtags: ['#성수카페', '#하루결커피'],
      },
      checklistTicks: [
        '매장 위치와 영업시간을 본문에 적어 주세요',
        '제공받았다는 문구를 글 끝에 넣어 주세요',
      ],
    },
    {
      slug: 'aewol-stay',
      title: '제주 애월 독채 숙소 2박 후기',
      memo: '11월 셋째 주 2박. 숙소 협찬. 통창 오션뷰, 원형 욕조, 조식 트레이. 욕실 환풍 약함.',
      status: 'review',
      createdAt: '2026-11-22T10:00:00Z',
      updatedAt: '2026-11-29T12:40:00Z',
      voice: VOICE_DEFAULT,
      template: templateRef('tmpl-stay'),
      field: 'domestic_travel',
      templateAnswers: [
        { label: '숙박 기간', text: '11월 셋째 주, 2박' },
        { label: '아쉬운 점', text: '욕실 환풍이 약했다' },
      ],
      images: images(AEWOL_PHOTOS),
      observations: observations(AEWOL_PHOTOS),
      content: AEWOL_CONTENT,
      contentRevision: 2n,
      inputRevision: 1n,
      machineBaselineRevision: 1n,
      canFinalize: true,
      targetLength: 2000,
      tagCount: 6,
      storyline: {
        paragraphs: [
          { text: '해 질 녘 돌담 독채에 도착', files: ['IMG_5201.jpg'] },
          { text: '바다가 보이는 거실', files: ['IMG_5207.jpg'] },
          { text: '창가 욕조와 아침 조식', files: ['IMG_5214.jpg', 'IMG_5222.jpg'] },
        ],
      },
      campaign: true,
      advertiserGuide: {
        text: ['숙소 이름은 제목에 넣지 말아 주세요', '체크인 방법을 한 줄로 적어 주세요'].join(
          '\n',
        ),
        keywords: ['애월숙소', '제주독채'],
        minChars: 1500,
        minPhotos: 4,
        hashtags: ['#애월숙소'],
      },
    },
    {
      slug: 'jeju-house',
      title: '제주 돌담집 독채에서 보낸 주말',
      memo: '구좌 쪽 돌담집. 마당 잔디가 넓고 테라스에서 바다가 보임. 침구가 깨끗했다.',
      status: 'draft',
      createdAt: '2026-11-18T08:00:00Z',
      updatedAt: '2026-11-28T09:00:00Z',
      voice: VOICE_DEFAULT,
      template: templateRef('tmpl-stay'),
      field: 'domestic_travel',
      templateAnswers: [{ label: '숙박 기간', text: '11월 둘째 주말, 1박' }],
      images: images(JEJU_HOUSE_PHOTOS),
      observations: observations(JEJU_HOUSE_PHOTOS),
      storyline: {
        paragraphs: [
          { text: '돌담 안쪽 잔디 마당이 먼저 반겨 준 단층집', files: ['IMG_3301.jpg'] },
          { text: '흰 침구가 깔린 침실에서 늦잠', files: ['IMG_3305.jpg'] },
          { text: '테라스에서 바다를 보며 마무리한 아침', files: ['IMG_3312.jpg'] },
        ],
      },
    },
    {
      slug: 'weekend-tidy',
      title: '주말 정리 기록',
      memo: '토요일 오전에 화장대와 욕실 선반 정리. 쓰다 만 세럼을 한곳에 모으고 바구니로 칸을 나눔.',
      status: 'draft',
      createdAt: '2026-11-29T01:00:00Z',
      updatedAt: '2026-11-29T01:20:00Z',
      voice: VOICE_REVIEW,
      field: 'daily_life',
      images: images(TIDY_PHOTOS),
    },
  ]
}

function model(
  modelId: string,
  label: string,
  level: 'value' | 'balanced' | 'premium' | 'top',
  stages: Stage[],
  credits: number,
): FakeModel {
  const entitled = level !== 'top'
  return {
    providerId: 'openrouter',
    modelId,
    label,
    vision: stages.includes(Stage.OBSERVE),
    structuredOutput: true,
    stages,
    affordable: entitled,
    requiredCredits: credits,
    levels: Object.fromEntries(stages.map((stage) => [stage, level])),
    access: Object.fromEntries(
      stages.map((stage) => [
        stage,
        { grade: level, requiredPlan: entitled ? 'pro' : 'max', entitled },
      ]),
    ),
    postCredits: stages.map((stage) => ({
      stage,
      credits: stage === Stage.WRITE ? credits : Math.max(1, Math.round(credits / 3)),
      basis: PostCreditsBasis.RECENT_USAGE,
    })),
  }
}

const ALL_STAGES = [Stage.WRITE, Stage.OBSERVE, Stage.ANALYZE]

export const SHOWCASE_MODELS: FakeModel[] = [
  model('google/gemini-2.5-flash', 'Gemini 2.5 Flash', 'value', ALL_STAGES, 4),
  model('openai/gpt-5-mini', 'GPT-5 mini', 'value', [Stage.WRITE, Stage.ANALYZE], 5),
  model('anthropic/claude-haiku-4.5', 'Claude Haiku 4.5', 'balanced', ALL_STAGES, 8),
  model('google/gemini-2.5-pro', 'Gemini 2.5 Pro', 'premium', [Stage.WRITE, Stage.OBSERVE], 14),
  model('anthropic/claude-sonnet-4.5', 'Claude Sonnet 4.5', 'premium', ALL_STAGES, 16),
  model('openai/gpt-5', 'GPT-5', 'top', [Stage.WRITE, Stage.ANALYZE], 30),
]

/** The fake backend's options for one data state. */
export function showcaseSeed(state: MockState): FakeAuthOptions {
  const empty = state === 'empty'
  const voices = [
    { ...VOICE_DEFAULT, isDefault: true, made: true, materialCount: 2 },
    { ...VOICE_REVIEW, made: true, materialCount: 5 },
  ]
  return {
    user: SHOWCASE_USER,
    existingSetup: true,
    posts: {
      posts: empty ? [] : posts(),
      voices: [VOICE_DEFAULT, VOICE_REVIEW],
      templates: SHOWCASE_TEMPLATES.map((template) => templateRef(template.id)),
      today: '20261130',
    },
    voice: empty
      ? { voices: [] }
      : {
          voices,
          analysis: {
            ai: {
              impression:
                '짧은 문장으로 사실을 먼저 적고, 느낌은 한 문장으로 덧붙이는 편이에요. 가격과 시간 같은 숫자를 빠뜨리지 않아요.',
              signaturePhrases: ['한 번쯤 들러 볼 만하다', '다시 가고 싶은 곳'],
            },
            materialCount: 2,
            sourceVersionsKnown: true,
            acceptedSources: [
              { sampleId: 'sample-1', contentRevision: 1n },
              { sampleId: 'sample-2', contentRevision: 1n },
            ],
            analyzeModel: 'openai/gpt-5-mini',
            createdAt: '2026-11-20T03:00:00Z',
          },
          samples: [
            {
              id: 'sample-1',
              label: '망원동 브런치 후기',
              kind: 'post',
              createdAt: '2026-11-12T02:00:00Z',
              body: '망원역 2번 출구에서 7분. 열한 시에 도착했는데 이미 두 팀이 기다리고 있었다. 리코타 팬케이크는 13,000원, 양이 넉넉해서 둘이 나눠 먹기 좋았다. 다시 가고 싶은 곳.',
            },
            {
              id: 'sample-2',
              label: '부산 해운대 숙소 1박',
              kind: 'post',
              createdAt: '2026-11-16T09:30:00Z',
              body: '체크인은 오후 3시, 무인 키오스크로 금방 끝났다. 객실은 18층이라 바다가 정면으로 보였고, 침구는 바스락거리는 면이었다. 조식은 7시부터, 줄이 길지 않았다.',
            },
          ],
        },
    templates: { templates: empty ? [] : SHOWCASE_TEMPLATES },
    guidelines: {
      guidelines: empty
        ? []
        : [
            {
              id: 'guide-honest',
              title: '과장하지 않기',
              text: '직접 겪은 것만 쓰고, 최고·완벽·인생 같은 과장된 표현은 쓰지 않는다.',
              scope: 'global',
            },
            {
              id: 'guide-numbers',
              title: '숫자는 정확히',
              text: '가격·시간·거리는 메모에 적은 숫자 그대로 쓰고, 모르는 숫자는 지어내지 않는다.',
              scope: 'global',
            },
            {
              id: 'guide-stay-order',
              title: '숙소 글 순서',
              text: '숙소 후기는 위치 → 객실 → 욕실 → 조식 순서로 정리한다.',
              templateRefs: [{ id: 'tmpl-stay', name: '숙소 후기' }],
            },
          ],
    },
    memories: {
      memories: empty
        ? []
        : [
            { id: 'memory-oat', text: '라테는 늘 오트 우유로 바꿔 마신다.', tags: ['카페'] },
            {
              id: 'memory-car',
              text: '제주는 1년에 두세 번 가고, 렌터카로 다닌다.',
              tags: ['여행'],
            },
            { id: 'memory-breakfast', text: '여행 가면 아침을 꼭 챙겨 먹는 편이다.' },
          ],
    },
    providers: {
      models: SHOWCASE_MODELS,
      selections: [
        { stage: Stage.WRITE, providerId: 'openrouter', modelId: 'anthropic/claude-sonnet-4.5' },
        { stage: Stage.OBSERVE, providerId: 'openrouter', modelId: 'google/gemini-2.5-flash' },
        { stage: Stage.ANALYZE, providerId: 'openrouter', modelId: 'openai/gpt-5-mini' },
      ],
    },
    plans: {
      balance: SHOWCASE_BALANCE,
      estimatorCombos: [
        { combo: 'value', postCredits: 6 },
        { combo: 'balanced', postCredits: 11 },
        { combo: 'premium', postCredits: 21 },
      ],
    },
    billing: {
      populated: true,
      subscriptionState: {
        plan: ProtoPlan.PRO,
        anchorAt: '2026-09-14T15:00:00Z',
        termEnd: '2026-12-14T15:00:00Z',
        nextGrantAt: '2026-12-14T15:00:00Z',
      },
    },
  }
}
