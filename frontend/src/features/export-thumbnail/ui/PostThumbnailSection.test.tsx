import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ProtoPlan } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import { finalizedPostRow } from '@/test/posts'

const copyImage = vi.hoisted(() => vi.fn())
vi.mock('@/shared/lib', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib')>()),
  copyImage,
}))

const SLUG = '20261201-cafe'
const PHOTO = { id: 'img-1', filename: 'cafe.jpg', viewUrl: 'https://storage.test/view/cafe.jpg' }

beforeEach(() => sessionStorage.clear())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** ⑤ 완성 of a finalized post, with or without a confirmed 대표 이미지. */
function openFinish(options: { thumbnail?: boolean; photos?: boolean } = {}) {
  const calls: string[] = []
  renderAppAt(`/posts/${SLUG}`, {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    calls,
    posts: {
      posts: [
        finalizedPostRow({
          slug: SLUG,
          images: options.photos === false ? [] : [PHOTO],
        }),
      ],
    },
    thumbnails: {
      postThumbnails: options.thumbnail ? { [SLUG]: { words: '성수동 라테' } } : {},
    },
  })
  return { calls }
}

/** THUMB-6, THUMB-10: ⑤ reads the confirmed image from the server and hands the square over. */
it('reads the confirmed image and offers save, copy and make again', async () => {
  const { calls } = openFinish({ thumbnail: true })
  const image = await screen.findByRole('img', { name: /의 대표 이미지$/ })
  expect(image).toHaveAttribute('src', `https://storage.test/posts/${SLUG}/thumbnail.png`)
  // The copy reads the painted pixels, which needs the picture loaded with CORS (EXPORT-16).
  expect(image).toHaveAttribute('crossorigin', 'anonymous')
  expect(calls).toContain('GetPostThumbnail')
  expect(screen.getByRole('button', { name: '이미지 저장' })).toBeVisible()
  expect(screen.getByRole('button', { name: '이미지 복사' })).toBeVisible()
  expect(screen.getByRole('link', { name: '다시 만들기' })).toHaveAttribute(
    'href',
    `/posts/${SLUG}/thumbnail`,
  )
})

it('copies through the photo clipboard helper and never claims it is set in Naver', async () => {
  copyImage.mockResolvedValue({ kind: 'copied' })
  const user = userEvent.setup()
  openFinish({ thumbnail: true })
  await user.click(await screen.findByRole('button', { name: '이미지 복사' }))
  await waitFor(() => expect(copyImage).toHaveBeenCalledTimes(1))
  expect(copyImage.mock.calls[0]?.[0]).toBeInstanceOf(HTMLImageElement)
  const status = await screen.findByText(/네이버 편집기에 붙여 넣은 뒤 대표로 지정해 주세요/)
  expect(status).toBeVisible()
  expect(status).not.toHaveTextContent('대표로 지정했어요')
})

it('saves the square as a file and says what to do in the Naver editor', async () => {
  const user = userEvent.setup()
  const fetchMock = vi.fn().mockResolvedValue(new Response(new Blob(['png'])))
  vi.stubGlobal('fetch', fetchMock)
  URL.createObjectURL = vi.fn(() => 'blob:square')
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  openFinish({ thumbnail: true })
  await user.click(await screen.findByRole('button', { name: '이미지 저장' }))
  await waitFor(() => expect(click).toHaveBeenCalled())
  expect(fetchMock).toHaveBeenCalledWith(`https://storage.test/posts/${SLUG}/thumbnail.png`)
  expect(await screen.findByText(/네이버 편집기에 넣은 뒤 대표로 지정해 주세요/)).toBeVisible()
})

it('offers only the way to make one until it exists', async () => {
  openFinish({ thumbnail: false })
  expect(await screen.findByRole('link', { name: '대표 이미지 만들기' })).toBeVisible()
  expect(screen.queryByRole('button', { name: '이미지 저장' })).toBeNull()
})

it('opens nothing for a post with no photo and says a photo is needed first', async () => {
  openFinish({ thumbnail: false, photos: false })
  expect(await screen.findByRole('button', { name: '대표 이미지 만들기' })).toBeDisabled()
  expect(screen.getByText('사진을 먼저 넣어 주세요')).toBeVisible()
})
