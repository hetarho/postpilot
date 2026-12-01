import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import { ProtoPlan, ThumbnailWords } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import type { FakeThumbnailStart } from '@/test/thumbnails'

beforeEach(() => sessionStorage.clear())

const SLUG = '20261201-cafe'
const PHOTO = { id: 'img-1', filename: 'cafe.jpg', viewUrl: 'https://storage.test/view/cafe.jpg' }

function open(
  overrides: {
    images?: (typeof PHOTO)[]
    jobs?: Array<{ id: string; status: string }>
    balance?: { credits: number; unlimited: boolean }
  } = {},
) {
  const calls: string[] = []
  const starts: FakeThumbnailStart[] = []
  const confirms: Array<{ postSlug: string; runId: string }> = []
  const view = renderAppAt(`/posts/${SLUG}/thumbnail`, {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: {
      plan: ProtoPlan.PRO,
      balance: overrides.balance ?? { credits: 100, unlimited: false },
    },
    calls,
    posts: {
      posts: [
        { slug: SLUG, title: '성수동 카페', status: 'draft', images: overrides.images ?? [PHOTO] },
      ],
    },
    jobs: { jobs: overrides.jobs ?? [{ id: 'run-1', status: 'done' }] },
    thumbnails: {
      templates: [
        {
          id: 't-1',
          name: '손글씨 제목',
          request: '아래쪽에 흰 손글씨',
          words: ThumbnailWords.TITLE,
        },
      ],
      starts,
      confirms,
      runId: 'run-1',
    },
  })
  return { calls, starts, confirms, ...view }
}

/** THUMB-6, THUMB-7, THUMB-8: making runs the real job on the post's own photo after the shared
 *  approval, and 이 글에 사용 confirms that run's result and returns to ⑤. */
it('makes the image on the post’s photo, then confirms the run and returns to ⑤', async () => {
  const user = userEvent.setup()
  const { calls, starts, confirms, router } = open()

  // The approval names the model and the ceiling; nothing runs until 만들기.
  expect(await screen.findByText(/Nano Banana · 최대 8 크레딧/)).toBeVisible()
  expect(calls).not.toContain('StartThumbnailRun')
  const make = await screen.findByRole('button', { name: '만들기' })
  await waitFor(() => expect(make).toBeEnabled())
  await user.click(make)

  await waitFor(() => expect(starts).toHaveLength(1))
  expect(starts[0]).toMatchObject({
    photo: { case: 'postImageId', value: 'img-1' },
    source: { case: 'templateId', value: 't-1' },
    words: ThumbnailWords.TITLE,
    customWords: '성수동 카페',
    postSlug: SLUG,
  })
  const result = await screen.findByRole('img', { name: /대표 이미지/ })
  expect(result).toHaveAttribute('src', 'https://storage.test/runs/run-1.png')
  // Making confirms nothing.
  expect(calls).not.toContain('SetPostThumbnail')

  await user.click(screen.getByRole('button', { name: '이 글에 사용' }))
  await waitFor(() => expect(confirms).toEqual([{ postSlug: SLUG, runId: 'run-1' }]))
  await waitFor(() => expect(router.state.location.pathname).toBe(`/posts/${SLUG}`))
})

it('asks again with 다시 만들기 for a new run at the same approval', async () => {
  const user = userEvent.setup()
  const { starts } = open()
  const make = await screen.findByRole('button', { name: '만들기' })
  await waitFor(() => expect(make).toBeEnabled())
  await user.click(make)
  await screen.findByRole('img', { name: /대표 이미지/ })

  await user.click(await screen.findByRole('button', { name: '다시 만들기' }))
  await waitFor(() => expect(starts).toHaveLength(2))
})

it('opens nothing for a post with no photo', async () => {
  const { calls } = open({ images: [] })
  expect(await screen.findByText('사진을 먼저 넣어 주세요')).toBeVisible()
  const make = await screen.findByRole('button', { name: '만들기' })
  expect(make).toBeDisabled()
  expect(screen.getByRole('button', { name: '이 글에 사용' })).toBeDisabled()
  expect(calls).not.toContain('StartThumbnailRun')
})

it('refuses to start a paid run the balance cannot cover', async () => {
  const { calls } = open({ balance: { credits: 3, unlimited: false } })
  // 8 credits at most against a balance of 3: the refusal stands and nothing starts.
  expect(await screen.findByText(/크레딧이 부족해요/)).toBeVisible()
  expect(await screen.findByRole('button', { name: '만들기' })).toBeDisabled()
  expect(calls).not.toContain('StartThumbnailRun')
})
