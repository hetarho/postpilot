import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { MarketCategory as WireCategory, MarketKind as WireKind, ProtoPlan } from '@/shared/api'
import { createFakeAuthTransport, createTestQueryClient, withProviders } from '@/test/session'
import type { FakeMarketOptions } from '@/test/market'
import { MARKET_CATEGORIES } from '../model/types'
import { WIRE_CATEGORY, WIRE_KIND } from './mappers'
import {
  useImportListing,
  useMarkListing,
  useMarketItem,
  useMarketItems,
  useShareListing,
} from './listings'

function harness(market: FakeMarketOptions = {}) {
  const requests: NonNullable<FakeMarketOptions['requests']> = []
  const transport = createFakeAuthTransport({
    user: { id: 'alice', plan: ProtoPlan.PRO },
    market: { ...market, requests },
  })
  return { requests, wrapper: withProviders(transport, createTestQueryClient()) }
}

const CAFE = {
  id: 'l-cafe',
  name: '카페 기록 구조',
  kind: WireKind.STRUCTURE,
  category: WireCategory.CAFE,
  handleNumber: 24,
  importCount: 12,
  body: '<slot kind="photo"/>',
}
const LATTE = {
  id: 'l-latte',
  name: '라테 손글씨',
  kind: WireKind.THUMBNAIL,
  category: WireCategory.FOOD,
  request: '아래쪽에 흰 손글씨',
}

/** ARCH-3: each mirrored enum is pinned by walking the generated one. */
it('mirrors every generated market kind and category', () => {
  const kinds = Object.values(WireKind).filter((value) => typeof value === 'number' && value > 0)
  expect(Object.values(WIRE_KIND).sort()).toEqual(kinds.sort())
  const categories = Object.values(WireCategory).filter(
    (value) => typeof value === 'number' && value > 0,
  )
  expect(Object.values(WIRE_CATEGORY).sort()).toEqual(categories.sort())
  expect(Object.keys(WIRE_CATEGORY).sort()).toEqual([...MARKET_CATEGORIES].sort())
})

it('reads an empty market as an empty list, with nothing invented', async () => {
  const { wrapper } = harness()
  const { result } = renderHook(() => useMarketItems(), { wrapper })
  await waitFor(() => expect(result.current.isPending).toBe(false))
  expect(result.current.items).toEqual([])
})

it('sends the kind, category, search and kept filters to ListListings', async () => {
  const { requests, wrapper } = harness({ listings: [CAFE, LATTE] })
  const { result, rerender } = renderHook(
    ({ filter }: { filter: Parameters<typeof useMarketItems>[0] }) => useMarketItems(filter),
    { wrapper, initialProps: { filter: {} } },
  )
  await waitFor(() => expect(result.current.items).toHaveLength(2))
  expect(result.current.items[0]).toMatchObject({ kind: 'structure', handle: 24, receivers: 12 })
  expect(result.current.items[1]?.thumbnail).toMatchObject({ request: '아래쪽에 흰 손글씨' })

  rerender({ filter: { kind: 'thumbnail', category: 'food', query: ' 라테 ', keptOnly: false } })
  await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(['l-latte']))
  const last = requests.filter((each) => each.rpc === 'ListListings').at(-1)
  expect(last?.request).toMatchObject({
    kind: WireKind.THUMBNAIL,
    category: WireCategory.FOOD,
    query: '라테',
    keptOnly: false,
  })
})

it('reads one listing through GetListing and a missing one as an error', async () => {
  const { requests, wrapper } = harness({ listings: [CAFE] })
  const found = renderHook(() => useMarketItem('l-cafe'), { wrapper })
  await waitFor(() => expect(found.result.current.item?.name).toBe('카페 기록 구조'))
  expect(requests.find((each) => each.rpc === 'GetListing')?.request).toMatchObject({
    id: 'l-cafe',
  })
  const missing = renderHook(() => useMarketItem('gone'), { wrapper })
  await waitFor(() => expect(missing.result.current.isError).toBe(true))
  expect(missing.result.current.item).toBeUndefined()
})

it('shares the check’s public copy and the kept examples', async () => {
  const { requests, wrapper } = harness()
  const { result } = renderHook(() => useShareListing(), { wrapper })
  const listing = await act(() =>
    result.current.share({
      kind: 'structure',
      sourceId: 'tpl-1',
      category: 'cafe',
      titleArea: '<write>동네</write>',
      body: '(빈 문구 자리)\n<slot kind="photo"/>',
      keptExampleIds: [],
    }),
  )
  expect(listing).toMatchObject({ kind: 'structure', category: 'cafe', handle: 117 })
  expect(requests.find((each) => each.rpc === 'ShareListing')?.request).toMatchObject({
    kind: WireKind.STRUCTURE,
    sourceId: 'tpl-1',
    category: WireCategory.CAFE,
    titleArea: '<write>동네</write>',
    body: '(빈 문구 자리)\n<slot kind="photo"/>',
  })
})

it('imports through ImportListing and answers with the copy', async () => {
  const { requests, wrapper } = harness({ listings: [CAFE] })
  const { result } = renderHook(() => useImportListing('alice'), { wrapper })
  const copy = await act(() => result.current.take('l-cafe', ['어서 오세요', '']))
  expect(copy).toEqual({ kind: 'structure', itemId: 'copy-1', name: '카페 기록 구조' })
  expect(requests.find((each) => each.rpc === 'ImportListing')?.request).toMatchObject({
    listingId: 'l-cafe',
    blankTexts: ['어서 오세요', ''],
  })
})

it('keeps, hides and reports through their own calls and drops them from the list', async () => {
  const { requests, wrapper } = harness({ listings: [CAFE, LATTE] })
  const { result } = renderHook(() => ({ list: useMarketItems(), marks: useMarkListing() }), {
    wrapper,
  })
  await waitFor(() => expect(result.current.list.items).toHaveLength(2))

  await act(async () => {
    await result.current.marks.keep('l-cafe', true)
  })
  await waitFor(() => expect(result.current.list.items[0]?.kept).toBe(true))
  await act(async () => {
    await result.current.marks.keep('l-cafe', false)
  })
  await act(async () => {
    await result.current.marks.hide('l-latte', true)
  })
  await waitFor(() => expect(result.current.list.items.map((item) => item.id)).toEqual(['l-cafe']))
  await act(async () => {
    await result.current.marks.hide('l-latte', false)
  })
  await act(() => result.current.marks.report('l-cafe', '다른 사람의 글을 베꼈어요'))
  await waitFor(() => expect(result.current.list.items.map((item) => item.id)).toEqual(['l-latte']))

  expect(requests.map((each) => each.rpc)).toEqual(
    expect.arrayContaining([
      'KeepListing',
      'UnkeepListing',
      'HideListing',
      'UnhideListing',
      'ReportListing',
    ]),
  )
  expect(requests.find((each) => each.rpc === 'ReportListing')?.request).toMatchObject({
    listingId: 'l-cafe',
    reason: '다른 사람의 글을 베꼈어요',
  })
})
