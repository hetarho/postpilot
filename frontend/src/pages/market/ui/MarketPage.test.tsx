import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { MarketCategory, MarketKind, ProtoPlan } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import type { FakeMarketOptions } from '@/test/market'

const LISTINGS = [
  {
    id: 'l-cafe',
    name: '카페 기록 구조',
    kind: MarketKind.STRUCTURE,
    category: MarketCategory.CAFE,
    body: '<slot kind="photo"/>\n<write>첫인상</write>',
  },
  {
    id: 'l-latte',
    name: '라테 손글씨',
    kind: MarketKind.THUMBNAIL,
    category: MarketCategory.FOOD,
    request: '아래쪽에 흰 손글씨',
  },
]

function open(market: FakeMarketOptions = {}) {
  const requests: NonNullable<FakeMarketOptions['requests']> = []
  const view = renderAppAt('/market', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    market: { ...market, requests },
  })
  const lastList = () => requests.filter((each) => each.rpc === 'ListListings').at(-1)?.request
  return { requests, lastList, ...view }
}

/** MARKET-12: an empty market says nothing is shared yet and shows no invented row. */
it('shows the shared empty state for an empty market', async () => {
  open()
  expect(await screen.findByText('아직 공유된 항목이 없어요.')).toBeVisible()
  expect(screen.queryByRole('list', { name: '공유된 항목' })).toBeNull()
  expect(screen.getByRole('button', { name: '내 형식 공유하기' })).toBeVisible()
})

/** MARKET-9: kind, category and search reach the server instead of narrowing a client copy. */
it('narrows by kind, category, search and the kept list through ListListings', async () => {
  const user = userEvent.setup()
  const { lastList } = open({ listings: LISTINGS })
  const list = await screen.findByRole('list', { name: '공유된 항목' })
  expect(within(list).getAllByRole('listitem')).toHaveLength(2)

  await user.click(screen.getByRole('tab', { name: '썸네일 템플릿' }))
  await waitFor(() => expect(lastList()).toMatchObject({ kind: MarketKind.THUMBNAIL }))
  await waitFor(() =>
    expect(
      within(screen.getByRole('list', { name: '공유된 항목' })).getAllByRole('listitem'),
    ).toHaveLength(1),
  )
  expect(screen.getByText('라테 손글씨')).toBeVisible()

  await user.click(screen.getByRole('tab', { name: '전체' }))
  await user.click(screen.getByRole('button', { name: '카페' }))
  await waitFor(() =>
    expect(lastList()).toMatchObject({
      kind: MarketKind.UNSPECIFIED,
      category: MarketCategory.CAFE,
    }),
  )
  await screen.findByText('카페 기록 구조')

  await user.type(screen.getByRole('searchbox', { name: '이름이나 용도 검색' }), '없는이름')
  await waitFor(() => expect(lastList()).toMatchObject({ query: '없는이름' }))
  expect(await screen.findByText('조건에 맞는 항목이 없어요.')).toBeVisible()

  await user.click(screen.getByRole('button', { name: '조건 지우기' }))
  await user.click(screen.getByRole('button', { name: '담아 둔 것' }))
  await waitFor(() => expect(lastList()).toMatchObject({ keptOnly: true }))
})

it('draws each listing as a row that names its sharer’s work, never the sharer', async () => {
  open({ listings: LISTINGS })
  const row = (await screen.findByText('카페 기록 구조')).closest('li')!
  expect(within(row).getByText('글 구조')).toBeVisible()
  expect(row.querySelector('a')).toHaveAttribute('href', '/market/l-cafe')
})
