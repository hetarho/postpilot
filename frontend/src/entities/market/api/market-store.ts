import { useSyncExternalStore } from 'react'
import type {
  Acquisition,
  Creator,
  Listing,
  ListingTemplate,
  PublicProfile,
  Sale,
} from '../model/types'

/** The market's data, kept in memory for this session. No market service exists yet: this store
 *  stands where its RPCs will, with the shapes the screens read, and resets on a reload. */
interface MarketState {
  creators: readonly Creator[]
  listings: readonly Listing[]
  follows: readonly string[]
  acquisitions: readonly Acquisition[]
  saved: readonly string[]
  hiddenListings: readonly string[]
  hiddenCreators: readonly string[]
  reports: readonly { target: string; at: string }[]
  profile: PublicProfile | null
  sales: readonly Sale[]
}

export const MY_CREATOR_ID = 'creator-me'

const USAGE = {
  summary: '받은 사람의 블로그 글에 쓸 수 있어요',
  details: [
    '내 글의 대표 이미지와 본문 구조에 써도 돼요.',
    '받은 그대로 다시 팔거나 나눌 수 없어요.',
    '참고 디자인은 만든 사람이 직접 만들었다고 확인했어요.',
    '실제 사진, 제목, 고정 문구, 글꼴 파일은 들어 있지 않아요.',
  ],
}

const template = (name: string, description: string, body: string[]): ListingTemplate => ({
  name,
  description,
  titleArea: '',
  body: body.join('\n'),
})

const MARGIN_LOOK = {
  motif: 'margin-line' as const,
  palette: { paper: '#F4EEE3', ink: '#3A3530', accent: '#B08D57', soft: '#E3D9C8' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
  font: 'serif' as const,
}

const SEED: MarketState = {
  creators: [
    {
      id: 'creator-gongbang',
      name: '기록공방',
      intro: '사진을 크게 쓰는 형식을 나눕니다',
      categories: ['stay', 'beauty'],
      mine: false,
    },
    {
      id: 'creator-today',
      name: '오늘의 표지',
      intro: '동네 가게 기록에 어울리는 둥근 표지를 만들어요',
      categories: ['cafe', 'restaurant'],
      mine: false,
    },
    {
      id: 'creator-film',
      name: '필름사진관',
      intro: '여행 사진을 필름 한 컷처럼',
      categories: ['stay', 'cafe'],
      mine: false,
    },
    {
      id: 'creator-block',
      name: '맛집노트',
      intro: '체험단 글 순서를 정리해 나눠요',
      categories: ['restaurant', 'campaign'],
      mine: false,
    },
  ],
  listings: [
    {
      id: 'listing-margin',
      creatorId: 'creator-gongbang',
      name: '여백 있는 기록',
      kind: 'set',
      price: 30,
      version: 2,
      changeNote: '9:16 배치를 더하고 선을 조금 가늘게 했어요',
      categories: ['beauty', 'stay', 'campaign'],
      publishedAt: '2026-11-28T10:00:00Z',
      received: 41,
      thumbnail: {
        name: '여백 있는 기록',
        look: MARGIN_LOOK,
        variants: [0, 1],
        layouts: ['1:1', '4:3', '9:16'],
      },
      template: template('여백 있는 기록 글', '제품 하나를 오래 써 보고 남기는 사용기', [
        '<write>제품을 만난 계기</write>',
        '<slot kind="photo"/>',
        '<ask label="사용 기간" required="true">얼마나 써 봤나요?</ask>',
        '<write>처음 써 본 느낌</write>',
        '<slot kind="photo" count="2"/>',
        '<write>쓰면서 달라진 점</write>',
        '<ask label="아쉬운 점">아쉬웠던 점이 있었나요?</ask>',
        '<write>추천하고 싶은 사람</write>',
      ]),
      usage: USAGE,
    },
    {
      id: 'listing-photo-record',
      creatorId: 'creator-gongbang',
      name: '사진 중심 기록',
      kind: 'template',
      price: 0,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['stay', 'beauty'],
      publishedAt: '2026-11-21T08:00:00Z',
      received: 128,
      template: template('사진 중심 기록', '사진마다 한 문단씩, 사진이 글을 이끄는 기록', [
        '<write>오늘 기록할 곳과 고른 이유</write>',
        '<slot kind="photo" count="2"/>',
        '<write>사진 속 첫인상</write>',
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>사진 한 장에 한 문단</write>',
        '</repeat>',
        '<ask label="방문 날짜" required="true">언제 다녀왔나요?</ask>',
        '<ask label="가격">얼마였나요?</ask>',
        '<write>다시 간다면 해 보고 싶은 것</write>',
      ]),
      usage: USAGE,
    },
    {
      id: 'listing-margin-line',
      creatorId: 'creator-gongbang',
      name: '여백 한 줄',
      kind: 'thumbnail',
      price: 10,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['beauty'],
      publishedAt: '2026-11-12T08:00:00Z',
      received: 12,
      thumbnail: {
        name: '여백 한 줄',
        look: {
          motif: 'margin-line',
          palette: { paper: '#FFFFFF', ink: '#1F2A44', accent: '#1F2A44', soft: '#DCE1EA' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
          font: 'sans',
        },
        variants: [0],
        layouts: ['1:1', '4:3'],
      },
      usage: USAGE,
    },
    {
      id: 'listing-soft',
      creatorId: 'creator-today',
      name: '둥근 모서리 카드',
      kind: 'thumbnail',
      price: 20,
      version: 2,
      changeNote: '제목 자리를 넓히고 9:16 배치를 더했어요',
      categories: ['cafe', 'restaurant'],
      publishedAt: '2026-11-26T09:00:00Z',
      received: 63,
      thumbnail: {
        name: '둥근 모서리 카드',
        look: {
          motif: 'soft-card',
          palette: { paper: '#FFF4EC', ink: '#5B3A2E', accent: '#F4A98A', soft: '#FDE3D3' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
          font: 'sans',
        },
        variants: [0, 1],
        layouts: ['1:1', '4:3', '9:16'],
      },
      usage: USAGE,
    },
    {
      id: 'listing-menu',
      creatorId: 'creator-today',
      name: '메뉴판 정리',
      kind: 'template',
      price: 0,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['restaurant', 'cafe'],
      publishedAt: '2026-11-18T09:00:00Z',
      received: 210,
      template: template('메뉴판 정리', '메뉴 하나씩 사진과 함께 맛과 양을 적는 맛집 글', [
        '<write>가게 위치와 찾아가는 길</write>',
        '<slot kind="photo"/>',
        '<ask label="주문한 메뉴" required="true">무엇을 얼마에 주문했나요?</ask>',
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>메뉴 한 가지씩 맛과 양</write>',
        '</repeat>',
        '<write>다시 간다면 시킬 메뉴</write>',
      ]),
      usage: USAGE,
    },
    {
      id: 'listing-film',
      creatorId: 'creator-film',
      name: '필름 한 컷',
      kind: 'thumbnail',
      price: 20,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['stay', 'cafe'],
      publishedAt: '2026-11-25T11:00:00Z',
      received: 27,
      thumbnail: {
        name: '필름 한 컷',
        look: {
          motif: 'film',
          palette: { paper: '#1F1D1B', ink: '#F2EDE4', accent: '#E07A3F', soft: '#3A3633' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
          font: 'sans',
        },
        variants: [0, 1],
        layouts: ['1:1', '4:3', '9:16'],
      },
      usage: USAGE,
    },
    {
      id: 'listing-trip',
      creatorId: 'creator-film',
      name: '여행 사진 일기',
      kind: 'set',
      price: 40,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['stay'],
      publishedAt: '2026-11-20T11:00:00Z',
      received: 9,
      thumbnail: {
        name: '여행 사진 일기',
        look: {
          motif: 'film',
          palette: { paper: '#2B2420', ink: '#F7E9D7', accent: '#D9A441', soft: '#4A3F38' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
          font: 'serif',
        },
        variants: [1],
        layouts: ['1:1', '4:3'],
      },
      template: template('여행 사진 일기', '날짜와 사진 순서대로 남기는 여행 기록', [
        '<write>떠난 날과 날씨</write>',
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>그 장면에서 있었던 일</write>',
        '</repeat>',
        '<ask label="여행 기간" required="true">며칠 다녀왔나요?</ask>',
        '<write>돌아와서 남은 것</write>',
      ]),
      usage: USAGE,
    },
    {
      id: 'listing-block',
      creatorId: 'creator-block',
      name: '컬러 블록',
      kind: 'thumbnail',
      price: 10,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['restaurant', 'campaign'],
      publishedAt: '2026-11-27T07:00:00Z',
      received: 54,
      thumbnail: {
        name: '컬러 블록',
        look: {
          motif: 'color-block',
          palette: { paper: '#2F5D50', ink: '#F7F1E3', accent: '#E8B44C', soft: '#3F7466' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
          font: 'sans',
        },
        variants: [0, 1],
        layouts: ['1:1', '4:3'],
      },
      usage: USAGE,
    },
    {
      id: 'listing-campaign',
      creatorId: 'creator-block',
      name: '협찬 리뷰 순서',
      kind: 'template',
      price: 0,
      version: 1,
      changeNote: '처음 공개한 판',
      categories: ['campaign', 'restaurant'],
      publishedAt: '2026-11-15T07:00:00Z',
      received: 88,
      template: template('협찬 리뷰 순서', '체험단 방문 글을 빠뜨림 없이 쓰는 순서', [
        '<write>체험단으로 방문한 계기</write>',
        '<slot kind="photo"/>',
        '<write>공간과 분위기</write>',
        '<ask label="제공받은 것" required="true">무엇을 제공받았나요?</ask>',
        '<write>솔직한 맛 평가</write>',
        '<write>제공받았다는 안내 한 줄</write>',
      ]),
      usage: USAGE,
    },
  ],
  follows: ['creator-gongbang'],
  acquisitions: [
    {
      id: 'acq-soft',
      listingId: 'listing-soft',
      version: 1,
      at: '2026-11-02T09:00:00Z',
      frameId: 'frame-soft',
      credits: 20,
    },
  ],
  saved: [],
  hiddenListings: [],
  hiddenCreators: [],
  reports: [],
  profile: null,
  sales: [],
}

let state: MarketState = SEED
let sequence = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function update(next: (current: MarketState) => MarketState) {
  state = next(state)
  for (const listener of listeners) listener()
}

function useMarketState<T>(select: (current: MarketState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  )
}

function nextId(prefix: string): string {
  sequence += 1
  return `${prefix}-${Date.now().toString(36)}-${sequence}`
}

const toggle = (list: readonly string[], id: string, on: boolean) =>
  on ? (list.includes(id) ? list : [...list, id]) : list.filter((each) => each !== id)

/** Back to the seed: for a test that starts from a known account. */
export function resetMarketStore(): void {
  state = SEED
  for (const listener of listeners) listener()
}

export const useMarketCreators = () => useMarketState((current) => current.creators)
export const useMarketCreator = (id: string | undefined) =>
  useMarketState((current) => current.creators.find((creator) => creator.id === id))
export const useListings = () => useMarketState((current) => current.listings)
export const useListing = (id: string | undefined) =>
  useMarketState((current) => current.listings.find((listing) => listing.id === id))
export const useFollows = () => useMarketState((current) => current.follows)
export const useAcquisitions = () => useMarketState((current) => current.acquisitions)
export const useSavedListings = () => useMarketState((current) => current.saved)
export const useHiddenListings = () => useMarketState((current) => current.hiddenListings)
export const useHiddenCreators = () => useMarketState((current) => current.hiddenCreators)
export const useReports = () => useMarketState((current) => current.reports)
export const usePublicProfile = () => useMarketState((current) => current.profile)
export const useSales = () => useMarketState((current) => current.sales)

export function readListing(id: string): Listing | undefined {
  return state.listings.find((listing) => listing.id === id)
}

export function setFollowing(creatorId: string, on: boolean): void {
  update((current) => ({ ...current, follows: toggle(current.follows, creatorId, on) }))
}

export function setSaved(listingId: string, on: boolean): void {
  update((current) => ({ ...current, saved: toggle(current.saved, listingId, on) }))
}

export function setListingHidden(listingId: string, on: boolean): void {
  update((current) => ({
    ...current,
    hiddenListings: toggle(current.hiddenListings, listingId, on),
  }))
}

export function setCreatorHidden(creatorId: string, on: boolean): void {
  update((current) => ({
    ...current,
    hiddenCreators: toggle(current.hiddenCreators, creatorId, on),
    follows: on ? current.follows.filter((id) => id !== creatorId) : current.follows,
  }))
}

export function report(target: string): void {
  update((current) => ({
    ...current,
    reports: [...current.reports, { target, at: new Date().toISOString() }],
  }))
}

export function recordAcquisition(entry: Omit<Acquisition, 'id' | 'at'>): Acquisition {
  const acquisition = { ...entry, id: nextId('acq'), at: new Date().toISOString() }
  update((current) => ({
    ...current,
    acquisitions: [acquisition, ...current.acquisitions],
    listings: current.listings.map((listing) =>
      listing.id === entry.listingId ? { ...listing, received: listing.received + 1 } : listing,
    ),
  }))
  return acquisition
}

/** Publishes a listing under the owner's public profile, made on first use. */
export function publishListing(
  profile: PublicProfile,
  listing: Omit<Listing, 'id' | 'creatorId' | 'publishedAt' | 'received' | 'version'>,
): Listing {
  const published: Listing = {
    ...listing,
    id: nextId('listing'),
    creatorId: MY_CREATOR_ID,
    publishedAt: new Date().toISOString(),
    received: 0,
    version: 1,
  }
  update((current) => {
    const me: Creator = {
      id: MY_CREATOR_ID,
      name: profile.name,
      intro: profile.intro,
      categories: [...new Set([...listing.categories])],
      mine: true,
    }
    const creators = current.creators.some((creator) => creator.id === MY_CREATOR_ID)
      ? current.creators.map((creator) =>
          creator.id === MY_CREATOR_ID
            ? {
                ...me,
                categories: [...new Set([...creator.categories, ...listing.categories])],
              }
            : creator,
        )
      : [...current.creators, me]
    return {
      ...current,
      profile,
      creators,
      listings: [published, ...current.listings],
    }
  })
  return published
}

/** One sale of the owner's listing: the receipt on the listing and the seller's share. */
export function recordSale(listingId: string, credits: number): void {
  update((current) => ({
    ...current,
    sales: [
      ...current.sales,
      { id: nextId('sale'), listingId, credits, at: new Date().toISOString() },
    ],
    listings: current.listings.map((listing) =>
      listing.id === listingId ? { ...listing, received: listing.received + 1 } : listing,
    ),
  }))
}
