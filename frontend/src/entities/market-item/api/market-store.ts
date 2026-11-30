import { thumbnailExample } from '@/entities/thumbnail-template/@x/market-item'
import { BLANK_TEXT, type MarketItem, type MarketMarks } from '../model/types'

/** The showcase's stand-in for 마켓's server: what others shared, this account's marks and what it
 *  published, in this tab's memory until reload. The screens read it only through this slice. */

const DAY_MS = 86_400_000
const daysAgo = (days: number, hours = 0) =>
  new Date(Date.now() - days * DAY_MS - hours * 3_600_000).toISOString()

/** How this account is shown on what it shares. */
export const OWN_SHARER = '공유자 117'

function seed(): MarketItem[] {
  return [
    {
      id: 'market-cafe',
      kind: 'structure',
      name: '카페 기록 구조',
      category: 'cafe',
      sharer: '공유자 024',
      receivers: 12,
      sharedAt: daysAgo(3),
      titleArea: '<write>동네와 대표 메뉴</write>',
      body: [
        '<slot kind="photo"/>',
        BLANK_TEXT,
        '<write>첫인상</write>',
        '<repeat each="photo">',
        '<slot kind="photo" count="2"/>',
        '<write>메뉴 소개</write>',
        '</repeat>',
        '<ask label="총평 별점">직접 매긴 별점과 그 이유는 무엇인가요?</ask>',
        BLANK_TEXT,
      ].join('\n'),
      targetLength: 2000,
      tagCount: 10,
    },
    {
      id: 'market-center-title',
      kind: 'thumbnail',
      name: '가운데 큰 제목',
      category: 'stay',
      sharer: '공유자 031',
      receivers: 8,
      sharedAt: daysAgo(2),
      thumbnail: {
        request: '사진을 살짝 어둡게 하고 가운데에 굵고 큰 흰 제목을 두 줄로 써 주세요.',
        text: 'title',
        examples: [thumbnailExample('center-title', 'house-sea')],
      },
    },
    {
      id: 'market-sticker-labels',
      kind: 'thumbnail',
      name: '스티커 라벨',
      category: 'cafe',
      sharer: '공유자 024',
      receivers: 15,
      sharedAt: daysAgo(2, 5),
      thumbnail: {
        request:
          '동그란 스티커 두세 개를 사진 모서리에 붙인 것처럼, 스티커 안에 짧은 글을 써 주세요.',
        text: 'custom',
        examples: [thumbnailExample('sticker-labels', 'cafe-dessert')],
      },
    },
    {
      id: 'market-stay',
      kind: 'structure',
      name: '독채 숙소 2박 구조',
      category: 'stay',
      sharer: '공유자 052',
      receivers: 21,
      sharedAt: daysAgo(5),
      body: [
        '<write>숙소를 고른 이유</write>',
        '<slot kind="photo" count="2"/>',
        BLANK_TEXT,
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>공간과 쓰임</write>',
        '</repeat>',
        '<ask label="체크인 방법">체크인은 어떻게 했나요?</ask>',
        '<ask label="아쉬운 점">불편했던 점이 있었나요?</ask>',
        '<write>다시 묵고 싶은 이유</write>',
      ].join('\n'),
      targetLength: 2500,
      tagCount: 8,
    },
    {
      id: 'market-food',
      kind: 'structure',
      name: '동네 맛집 한 끼',
      category: 'food',
      sharer: '공유자 009',
      receivers: 34,
      sharedAt: daysAgo(1, 4),
      body: [
        '<slot kind="photo"/>',
        '<write>찾아간 계기</write>',
        '<ask label="주문한 메뉴" required="true">무엇을 얼마에 주문했나요?</ask>',
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>메뉴 맛과 양</write>',
        '</repeat>',
        BLANK_TEXT,
      ].join('\n'),
      targetLength: 1500,
      tagCount: 10,
    },
    {
      id: 'market-speech-bubble',
      kind: 'thumbnail',
      name: '말풍선 한 줄',
      category: 'food',
      sharer: '공유자 052',
      receivers: 5,
      sharedAt: daysAgo(4),
      thumbnail: {
        request: '사진 위쪽에 흰 말풍선 하나를 두고 그 안에 짧은 한마디를 써 주세요.',
        text: 'custom',
        examples: [thumbnailExample('speech-bubble', 'stay-breakfast')],
      },
    },
    {
      id: 'market-polaroid',
      kind: 'thumbnail',
      name: '폴라로이드',
      category: 'life',
      sharer: '공유자 063',
      receivers: 22,
      sharedAt: daysAgo(4, 8),
      thumbnail: {
        request: '사진을 폴라로이드처럼 흰 테두리 안에 넣고 아래 여백에 손글씨로 짧게 써 주세요.',
        text: 'custom',
        examples: [thumbnailExample('polaroid', 'house-yard')],
      },
    },
    {
      id: 'market-beauty',
      kind: 'structure',
      name: '화장품 한 달 사용기',
      category: 'beauty',
      sharer: '공유자 078',
      receivers: 17,
      sharedAt: daysAgo(6),
      body: [
        '<slot kind="photo"/>',
        '<ask label="피부 타입">피부 타입이 어떤가요?</ask>',
        '<write>제형과 향</write>',
        '<slot kind="photo" count="2"/>',
        '<write>한 달 동안 달라진 점</write>',
        BLANK_TEXT,
      ].join('\n'),
      targetLength: 1800,
      tagCount: 10,
    },
    {
      id: 'market-life',
      kind: 'structure',
      name: '정리 전후 기록',
      category: 'life',
      sharer: '공유자 140',
      receivers: 3,
      sharedAt: daysAgo(2, 6),
      body: [
        '<write>정리를 시작한 이유</write>',
        '<slot kind="photo" count="2"/>',
        '<write>바꾼 방법</write>',
        '<slot kind="photo" count="2"/>',
        BLANK_TEXT,
      ].join('\n'),
      targetLength: 1200,
      tagCount: 6,
    },
    {
      id: 'market-masking-tape',
      kind: 'thumbnail',
      name: '마스킹 테이프',
      category: 'beauty',
      sharer: '공유자 078',
      receivers: 9,
      sharedAt: daysAgo(6, 3),
      thumbnail: {
        request: '글자 없이 네 모서리에 마스킹 테이프를 붙인 듯한 장식과 작은 낙서만 더해 주세요.',
        text: 'none',
        examples: [thumbnailExample('masking-tape', 'tidy-vanity')],
      },
    },
    {
      id: 'market-corner-label',
      kind: 'thumbnail',
      name: '모서리 이름표',
      category: 'cafe',
      sharer: '공유자 009',
      receivers: 11,
      sharedAt: daysAgo(7),
      thumbnail: {
        request: '왼쪽 위에 작은 둥근 이름표를 두고 그 안에 장소 이름을 써 주세요.',
        text: 'custom',
        examples: [thumbnailExample('corner-label', 'cafe-counter')],
      },
    },
    {
      id: 'market-rating-card',
      kind: 'thumbnail',
      name: '별점 카드',
      category: 'stay',
      sharer: '공유자 140',
      receivers: 6,
      sharedAt: daysAgo(8),
      thumbnail: {
        request: '아래쪽에 반투명한 흰 카드를 두고 한 줄 평과 별 다섯 개를 넣어 주세요.',
        text: 'custom',
        examples: [thumbnailExample('rating-card', 'stay-living')],
      },
    },
  ]
}

interface State {
  items: MarketItem[]
  marks: MarketMarks
}

let state: State = { items: seed(), marks: { saved: [], hidden: [], reported: [] } }
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  for (const listener of listeners) listener()
}

function toggle(list: readonly string[], id: string, on: boolean): string[] {
  return on ? [...new Set([...list, id])] : list.filter((each) => each !== id)
}

export const marketStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  snapshot: () => state,
  mark(kind: keyof MarketMarks, id: string, on: boolean) {
    commit({ ...state, marks: { ...state.marks, [kind]: toggle(state.marks[kind], id, on) } })
  },
  /** One more account took a copy. */
  recordImport(id: string) {
    commit({
      ...state,
      items: state.items.map((item) =>
        item.id === id ? { ...item, receivers: item.receivers + 1 } : item,
      ),
    })
  },
  publish(item: Omit<MarketItem, 'id' | 'sharer' | 'receivers' | 'sharedAt' | 'mine'>): string {
    const id = `market-mine-${Date.now().toString(36)}`
    commit({
      ...state,
      items: [
        {
          ...item,
          id,
          sharer: OWN_SHARER,
          receivers: 0,
          sharedAt: new Date().toISOString(),
          mine: true,
        },
        ...state.items,
      ],
    })
    return id
  },
}
