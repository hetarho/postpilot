import type { CollageTemplate, PostCover } from './types'

/** The showcase account's templates: one taken from the market and changed (its source lets a
 *  changed copy be shared again), one of its own, and one taken from an item that does not. */
export const SEED_TEMPLATES: readonly CollageTemplate[] = [
  {
    id: 'collage-space-menu',
    name: '공간과 메뉴',
    purpose: '카페 글, 음료와 공간',
    layout: 'two',
    ratio: 'square',
    cells: [
      { id: 'drink', name: '음료', question: '음료가 가까이 보이는 사진인가요?' },
      { id: 'space', name: '공간', question: '공간이 보이는 사진인가요?' },
    ],
    divider: { width: 'medium', color: 'paper' },
    title: { place: 'bottom', font: 'gothic', color: 'ink' },
    titleRule: '동네 이름 + 대표 메뉴, 12자 안',
    decorNote: '',
    origin: {
      itemId: 'market-three-record',
      name: '세 장으로 보는 기록',
      nickname: '구름빵',
      reshare: true,
    },
  },
  {
    id: 'collage-stay-three',
    name: '숙소 세 장',
    purpose: '',
    layout: 'three',
    ratio: 'square',
    cells: [
      {
        id: 'outside',
        name: '외관',
        question: '돌담과 입구가 보이나요? 한림읍 협재리 1424-3 입구',
      },
      { id: 'room', name: '방', question: '공간이 보이는 사진인가요?' },
      { id: 'view', name: '풍경', question: '창밖이나 바다가 보이나요?' },
    ],
    divider: { width: 'thin', color: 'cream' },
    title: { place: 'bottom', font: 'serif', color: 'ink' },
    titleRule: '지역 이름 + 한 가지 장점, 12자 안',
    decorNote: '종이를 찢어 붙인 듯한 경계, 참고 https://blog.naver.com/haru/223401',
  },
  {
    id: 'collage-one-big',
    name: '한 장 크게',
    purpose: '제품 글, 전체와 디테일',
    layout: 'feature',
    ratio: 'landscape',
    cells: [
      { id: 'whole', name: '전체', question: '제품 전체가 한눈에 보이나요?' },
      { id: 'detail', name: '디테일', question: '가까이 찍은 부분인가요?' },
    ],
    divider: { width: 'medium', color: 'ink' },
    title: { place: 'top', font: 'gothic', color: 'paper' },
    titleRule: '제품 이름 + 쓴 기간',
    decorNote: '',
    origin: {
      itemId: 'market-menu-board',
      name: '메뉴판 한 장',
      nickname: '모카',
      reshare: false,
    },
  },
]

/** The finished café post already has its cover, chosen while its 가제 was shorter. */
export const SEED_COVERS: readonly PostCover[] = [
  {
    slug: 'seongsu-latte',
    templateId: 'collage-space-menu',
    order: ['drink', 'space'],
    photos: { drink: 'IMG_4115.jpg', space: 'IMG_4108.jpg' },
    title: '성수동 라테',
    postTitleAtChoice: '성수동 라테',
    followsPostTitle: true,
    decor: { kind: 'none' },
    decorsMade: [],
  },
]
