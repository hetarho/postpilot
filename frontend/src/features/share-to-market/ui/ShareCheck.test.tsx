import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { MarketCategory, MarketKind, ProtoPlan, ThumbnailWords } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import type { FakeMarketOptions } from '@/test/market'

beforeEach(() => sessionStorage.clear())

const TEMPLATE = {
  id: 'tpl-1',
  name: '카페 기록',
  titleArea: '하루결 <write>동네와 대표 메뉴</write>',
  body: '환영 문구\n<slot kind="photo"/>\n<write>첫인상</write>',
}

function open(at: string, thumbnails: { name: string; request: string } | undefined = undefined) {
  const requests: NonNullable<FakeMarketOptions['requests']> = []
  const view = renderAppAt(at, {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    templates: { templates: [TEMPLATE] },
    thumbnails: thumbnails
      ? {
          templates: [
            {
              id: 'th-1',
              ...thumbnails,
              words: ThumbnailWords.TITLE,
              examples: [
                {
                  $typeName: 'postpilot.v1.ThumbnailExample',
                  id: 'ex-1',
                  beforeUrl: 'https://storage.test/b1',
                  afterUrl: 'https://storage.test/a1',
                  words: '',
                },
                {
                  $typeName: 'postpilot.v1.ThumbnailExample',
                  id: 'ex-2',
                  beforeUrl: 'https://storage.test/b2',
                  afterUrl: 'https://storage.test/a2',
                  words: '',
                },
              ],
            },
          ],
        }
      : undefined,
    market: { requests },
  })
  const shares = () => requests.filter((each) => each.rpc === 'ShareListing').map((e) => e.request)
  return { shares, ...view }
}

/** MARKET-5: the check sends the public copy — fixed text emptied — and nothing before 공개하기. */
it('sends the emptied public copy of a structure to ShareListing', async () => {
  const user = userEvent.setup()
  const { shares, router } = open('/market/share?kind=structure&id=tpl-1')
  await screen.findByText('이렇게 비워서 올려요.')
  expect(shares()).toEqual([])
  await user.click(screen.getByRole('button', { name: '카페' }))
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: '공개하기' }))

  await waitFor(() => expect(shares()).toHaveLength(1))
  const sent = shares()[0] as {
    body: string
    titleArea: string
    sourceId: string
    category: number
  }
  expect(sent).toMatchObject({ sourceId: 'tpl-1', category: MarketCategory.CAFE })
  expect(sent.body).toBe('(빈 문구 자리)\n<slot kind="photo"/>\n<write>첫인상</write>')
  expect(sent.titleArea).toBe('<write>동네와 대표 메뉴</write>')
  // The new listing opens as the market shows it.
  await waitFor(() => expect(router.state.location.pathname).toBe('/market/shared-1'))
})

it('sends only the examples the sharer kept for a thumbnail template', async () => {
  const user = userEvent.setup()
  const { shares } = open('/market/share?kind=thumbnail&id=th-1', {
    name: '손글씨',
    request: '아래쪽에 흰 손글씨',
  })
  await screen.findByText('이렇게 비워서 올려요.')
  await user.click(
    within(screen.getByRole('tablist', { name: '견본 2' })).getByRole('tab', { name: '지우기' }),
  )
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: '공개하기' }))
  await waitFor(() => expect(shares()).toHaveLength(1))
  expect(shares()[0]).toMatchObject({
    kind: MarketKind.THUMBNAIL,
    sourceId: 'th-1',
    keptExampleIds: ['ex-1'],
  })
})

it('holds a request’s flagged shape back, since the original is what the market copies', async () => {
  const user = userEvent.setup()
  const { shares } = open('/market/share?kind=thumbnail&id=th-1', {
    name: '손글씨',
    request: '010-1234-5678 로 문의 글자를 넣어 줘',
  })
  await screen.findByText('이렇게 비워서 올려요.')
  await user.click(screen.getByRole('checkbox'))
  expect(screen.getByRole('button', { name: '공개하기' })).toBeDisabled()
  expect(screen.getByText(/원본을 고친 뒤 다시 점검해 주세요/)).toBeVisible()
  expect(shares()).toEqual([])
})
