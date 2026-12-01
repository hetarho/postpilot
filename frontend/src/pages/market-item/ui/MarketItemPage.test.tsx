import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { MarketCategory, MarketKind, ProtoPlan, ThumbnailWords } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import type { FakeMarketOptions } from '@/test/market'
import { finalizedPostRow } from '@/test/posts'
import type { FakeThumbnailStart } from '@/test/thumbnails'

beforeEach(() => sessionStorage.clear())

const STRUCTURE = {
  id: 'l-cafe',
  name: '카페 기록 구조',
  kind: MarketKind.STRUCTURE,
  category: MarketCategory.CAFE,
  handleNumber: 24,
  importCount: 12,
  body: '(빈 문구 자리)\n<slot kind="photo"/>\n<write>첫인상</write>',
}
const THUMBNAIL = {
  id: 'l-latte',
  name: '라테 손글씨',
  kind: MarketKind.THUMBNAIL,
  category: MarketCategory.FOOD,
  request: '아래쪽에 흰 손글씨',
  words: ThumbnailWords.TITLE,
}
const SLUG = '20261201-cafe'
const PHOTO = { id: 'img-1', filename: 'cafe.jpg', viewUrl: 'https://storage.test/view/cafe.jpg' }

function open(id: string) {
  const requests: NonNullable<FakeMarketOptions['requests']> = []
  const starts: FakeThumbnailStart[] = []
  const calls: string[] = []
  const view = renderAppAt(`/market/${id}`, {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: { plan: ProtoPlan.PRO, balance: { credits: 100, unlimited: false } },
    calls,
    market: { listings: [STRUCTURE, THUMBNAIL], requests },
    posts: {
      posts: [{ ...finalizedPostRow({ slug: SLUG, title: '성수동 카페' }), images: [PHOTO] }],
    },
    jobs: { jobs: [{ id: 'run-1', status: 'done' }] },
    thumbnails: { starts, runId: 'run-1' },
  })
  const sent = (rpc: string) =>
    requests.filter((each) => each.rpc === rpc).map((each) => each.request)
  return { requests, starts, calls, sent, ...view }
}

/** MARKET-10: the sharer is a handle number and the count is the server's. */
it('reads the listing from the market and shows its handle and import count', async () => {
  const { sent } = open('l-cafe')
  expect(await screen.findByRole('heading', { name: '카페 기록 구조' })).toBeVisible()
  expect(screen.getByText(/공유자 24 · 받은 사람 12/)).toBeVisible()
  expect(sent('GetListing')).toEqual([expect.objectContaining({ id: 'l-cafe' })])
})

it('says so when the market does not have the listing', async () => {
  open('gone')
  expect(await screen.findByText(/이 항목을 찾지 못했어요/)).toBeVisible()
})

/** MARKET-11: the three marks reach their own calls; a report carries the reason. */
it('keeps, hides and reports through MarketService', async () => {
  const user = userEvent.setup()
  const { sent } = open('l-cafe')
  await screen.findByRole('heading', { name: '카페 기록 구조' })

  await user.click(screen.getByRole('button', { name: '담아 두기' }))
  await waitFor(() =>
    expect(sent('KeepListing')).toEqual([expect.objectContaining({ listingId: 'l-cafe' })]),
  )
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '담아 두기' })).toHaveAttribute(
      'aria-pressed',
      'true',
    ),
  )
  await user.click(screen.getByRole('button', { name: '담아 두기' }))
  await waitFor(() => expect(sent('UnkeepListing')).toHaveLength(1))

  await user.click(screen.getByRole('button', { name: '숨기기' }))
  await waitFor(() => expect(sent('HideListing')).toHaveLength(1))
  await user.click(await screen.findByRole('button', { name: '다시 보이기' }))
  await waitFor(() => expect(sent('UnhideListing')).toHaveLength(1))

  await user.click(screen.getByRole('button', { name: '신고' }))
  const dialog = await screen.findByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: '신고하기' }))
  expect(await within(dialog).findByText('이유를 한 줄 적어 주세요.')).toBeVisible()
  expect(sent('ReportListing')).toHaveLength(0)
  await user.type(within(dialog).getByRole('textbox', { name: '신고하는 이유' }), '베꼈어요')
  await user.click(within(dialog).getByRole('button', { name: '신고하기' }))
  await waitFor(() =>
    expect(sent('ReportListing')).toEqual([
      expect.objectContaining({ listingId: 'l-cafe', reason: '베꼈어요' }),
    ]),
  )
  expect(await screen.findByText('신고했어요. 운영자가 확인해요.')).toBeVisible()
})

/** MARKET-7: 가져오기 calls ImportListing with the blank places filled and links to the copy. */
it('imports a structure with its blank texts and links to the copy', async () => {
  const user = userEvent.setup()
  const { sent } = open('l-cafe')
  await screen.findByRole('heading', { name: '카페 기록 구조' })
  await user.type(screen.getByRole('textbox', { name: '빈 문구 자리 1' }), '어서 오세요')
  await user.click(screen.getByRole('button', { name: '내 템플릿에 가져오기' }))
  await waitFor(() =>
    expect(sent('ImportListing')).toEqual([
      expect.objectContaining({ listingId: 'l-cafe', blankTexts: ['어서 오세요'] }),
    ]),
  )
  const link = await screen.findByRole('link', { name: '내 템플릿에서 보기' })
  expect(link).toHaveAttribute('href', '/templates/copy-1')
})

it('imports a thumbnail template and links to its copy in 썸네일', async () => {
  const user = userEvent.setup()
  const { sent } = open('l-latte')
  await screen.findByRole('heading', { name: '라테 손글씨' })
  await user.click(screen.getByRole('button', { name: '내 썸네일 템플릿으로 가져오기' }))
  await waitFor(() => expect(sent('ImportListing')).toHaveLength(1))
  expect(await screen.findByRole('link', { name: '썸네일에서 보기' })).toHaveAttribute(
    'href',
    '/thumbnails/copy-1',
  )
})

/** MARKET-8: 내 글로 미리보기 is drawn on the viewer's own post with no model and no credits. */
it('previews a structure on the viewer’s own post without a model call', async () => {
  const user = userEvent.setup()
  const { calls } = open('l-cafe')
  await screen.findByRole('heading', { name: '카페 기록 구조' })
  await user.click(screen.getByRole('button', { name: '내 글로 미리보기' }))
  await user.click(await screen.findByRole('button', { name: /성수동 카페/ }))
  expect(await screen.findByLabelText(/이 구조로 본/)).toBeVisible()
  expect(calls).not.toContain('StartThumbnailRun')
  expect(calls).not.toContain('EstimateThumbnailRun')
  expect(calls).not.toContain('StartGeneration')
})

/** MARKET-8, THUMB-8: 내 사진으로 미리보기 starts one run with the listing as its source, after
 *  the shared approval. */
it('starts a run with the listing as its source on the viewer’s own photo', async () => {
  const user = userEvent.setup()
  const { starts, calls } = open('l-latte')
  await screen.findByRole('heading', { name: '라테 손글씨' })
  await user.click(screen.getByRole('button', { name: '내 사진으로 미리보기' }))
  await user.click(await screen.findByRole('button', { name: /성수동 카페/ }))
  expect(await screen.findByText(/Nano Banana · 최대 8 크레딧/)).toBeVisible()
  expect(calls).not.toContain('StartThumbnailRun')
  const make = await screen.findByRole('button', { name: '만들기' })
  await waitFor(() => expect(make).toBeEnabled())
  await user.click(make)
  await waitFor(() => expect(starts).toHaveLength(1))
  expect(starts[0]).toMatchObject({
    photo: { case: 'postImageId', value: 'img-1' },
    source: { case: 'listingId', value: 'l-latte' },
    postSlug: SLUG,
  })
})
