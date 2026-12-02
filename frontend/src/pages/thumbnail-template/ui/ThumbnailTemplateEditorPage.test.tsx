import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, onTestFinished } from 'vitest'
import { ProtoPlan, Stage, ThumbnailWords, type ThumbnailPhoto } from '@/shared/api'
import { renderAppAt, type RenderAppOptions } from '@/test/app'
import { stubBrowserImagePipeline } from '@/test/editor'
import type { FakeThumbnailsOptions, FakeThumbnailStart } from '@/test/thumbnails'

beforeEach(() => sessionStorage.clear())

const PHOTO = {
  $typeName: 'postpilot.v1.ThumbnailPhoto',
  id: 'photo-1',
  filename: 'cafe.jpg',
  width: 1200,
  height: 900,
  viewUrl: 'https://storage.test/view/cafe.jpg',
  viewExpiresAt: '2026-12-01T01:00:00Z',
} as ThumbnailPhoto

/** THUMB-14: three screens — 테스트 사진, 느낌 설명, 틀. Returns the calls and the run starts. */
async function openEditor(
  user: ReturnType<typeof userEvent.setup>,
  jobs: Array<{ id: string; status: string; failureReason?: 'MODEL_UNAVAILABLE' }>,
  extra: {
    at?: string
    thumbnails?: FakeThumbnailsOptions
    providers?: RenderAppOptions['providers']
    keepRequest?: boolean
  } = {},
) {
  const calls: string[] = []
  const starts: FakeThumbnailStart[] = []
  const { router } = renderAppAt(extra.at ?? '/thumbnails/new', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: { plan: ProtoPlan.PRO, balance: { credits: 100, unlimited: false } },
    calls,
    providers: extra.providers,
    jobs: { jobs },
    thumbnails: { photos: [PHOTO], starts, runId: 'run-1', ...extra.thumbnails },
  })
  // The kept photo stands on 테스트 사진 with nothing to choose; none kept, the sample is the frame.
  if ((extra.thumbnails?.photos ?? [PHOTO]).length > 0)
    await screen.findByRole('img', { name: 'cafe.jpg' })
  else await screen.findByText('사진을 여기에 놓거나 올려 주세요')
  await user.click(screen.getByRole('button', { name: '다음' }))
  const request = await screen.findByLabelText('AI에게 할 요청')
  if (!extra.keepRequest) await user.type(request, '아래쪽에 흰 손글씨 제목')
  const sample = screen.queryByLabelText('견본 글자')
  if (sample) await user.type(sample, '성수동 라테')
  await user.click(screen.getByRole('button', { name: '다음' }))
  return { calls, starts, router }
}

it('makes an example on the owner’s sample photo and keeps it as an example on 저장', async () => {
  const user = userEvent.setup()
  const { calls, starts, router } = await openEditor(user, [{ id: 'run-1', status: 'done' }])

  // THUMB-8: the approval names the model and the most the run may cost, and nothing runs yet.
  expect(await screen.findByText(/Nano Banana · 최대 8 크레딧/)).toBeVisible()
  expect(calls).not.toContain('StartThumbnailRun')
  await user.click(screen.getByRole('button', { name: '견본 만들기' }))

  // The run draws on the sample photo with the request as typed and the words verbatim.
  await waitFor(() => expect(starts).toHaveLength(1))
  expect(starts[0]).toMatchObject({
    photo: { case: 'thumbnailPhotoId', value: 'photo-1' },
    source: { case: 'request', value: '아래쪽에 흰 손글씨 제목' },
    words: ThumbnailWords.TITLE,
    customWords: '성수동 라테',
  })
  // THUMB-13: the picture shown is the run's own result, beside the photo it was made from.
  const result = await screen.findByRole('img', { name: /결과/ })
  expect(result).toHaveAttribute('src', 'https://storage.test/runs/run-1.png')
  // This job spent three credits even though the account balance fixture did not move.
  expect(await screen.findByText('최대 8 크레딧 중 3 크레딧을 썼어요.')).toBeVisible()
  expect(screen.getByText('쓰지 않은 5 크레딧은 돌려드렸어요.')).toBeVisible()
  // Nothing is saved by making: the example is kept by 저장 alone.
  expect(calls).not.toContain('CreateThumbnailTemplate')
  expect(calls).not.toContain('AddThumbnailExample')

  await user.type(screen.getByLabelText('이름'), '손글씨 제목')
  await user.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/thumbnails/template-1'))
  const saved = calls.filter((call) => /Thumbnail(Template|Example)$/.test(call))
  expect(saved).toEqual(expect.arrayContaining(['CreateThumbnailTemplate', 'AddThumbnailExample']))
  expect(saved.indexOf('CreateThumbnailTemplate')).toBeLessThan(
    saved.indexOf('AddThumbnailExample'),
  )
})

it('makes a sample with no photo on the plain canvas (THUMB-14)', async () => {
  const user = userEvent.setup()
  const { starts } = await openEditor(user, [{ id: 'run-1', status: 'done' }], {
    thumbnails: { photos: [] },
  })
  await user.click(await screen.findByRole('button', { name: '견본 만들기' }))
  await waitFor(() => expect(starts).toHaveLength(1))
  expect(starts[0]).toMatchObject({
    photo: { case: undefined },
    source: { case: 'request', value: '아래쪽에 흰 손글씨 제목' },
  })
})

it('rewords the request for 다시 만들기 and sends a small change with 수정하기 (THUMB-16)', async () => {
  const user = userEvent.setup()
  const { starts } = await openEditor(user, [
    { id: 'run-1', status: 'done' },
    { id: 'run-2', status: 'done' },
  ])
  await user.click(await screen.findByRole('button', { name: '견본 만들기' }))
  await screen.findByRole('img', { name: /결과/ })
  // Once a sample stands, the request stands editable above it for the next 다시 만들기.
  const again = screen
    .getAllByLabelText('AI에게 할 요청')
    .find((field) => field.closest('[hidden]') === null)!
  await user.clear(again)
  await user.type(again, '분홍 테두리')
  await user.click(screen.getByRole('button', { name: '수정하기' }))
  await user.type(screen.getByRole('textbox', { name: '어디를 바꿀까요?' }), '글씨를 더 크게')
  await user.click(screen.getByRole('button', { name: '수정해서 만들기' }))
  await waitFor(() => expect(starts).toHaveLength(2))
  expect(starts[1]).toMatchObject({ reviseRunId: 'run-1', revision: '글씨를 더 크게' })
})

it('shows a failed run as the shared failure and keeps nothing of it', async () => {
  const user = userEvent.setup()
  const { calls } = await openEditor(user, [
    { id: 'run-1', status: 'failed', failureReason: 'MODEL_UNAVAILABLE' },
  ])
  await user.click(await screen.findByRole('button', { name: '견본 만들기' }))

  const alert = await screen.findByRole('alert')
  expect(within(alert).getByText(/AI|모델/)).toBeVisible()
  expect(screen.queryByRole('img', { name: /결과/ })).toBeNull()
  expect(calls).not.toContain('GetThumbnailRun')

  await user.type(screen.getByLabelText('이름'), '손글씨 제목')
  await user.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(calls).toContain('CreateThumbnailTemplate'))
  expect(calls).not.toContain('AddThumbnailExample')
})

it('offers no run while the thumbnail stage has no usable model', async () => {
  const user = userEvent.setup()
  const { calls } = await openEditor(user, [], { thumbnails: { estimate: { available: false } } })
  const make = await screen.findByRole('button', { name: '견본 만들기' })
  await waitFor(() => expect(make).toBeDisabled())
  expect(screen.getByText(/쓸 수 있는 썸네일 모델이 없어요/)).toBeVisible()
  expect(calls).not.toContain('StartThumbnailRun')
})

it('refreshes the approval after choosing the first thumbnail model without reopening the editor', async () => {
  const user = userEvent.setup()
  const estimate = { available: false, model: '', credits: 0 }
  const { starts } = await openEditor(user, [], {
    thumbnails: { estimate },
    providers: {
      models: [
        {
          providerId: 'openrouter',
          modelId: 'banana',
          label: 'Nano Banana',
          stages: [Stage.THUMBNAIL],
        },
      ],
    },
  })
  expect(await screen.findByText(/쓸 수 있는 썸네일 모델이 없어요/)).toBeVisible()
  expect(screen.queryByText(/최대 0 크레딧/)).toBeNull()
  expect(screen.getByRole('button', { name: '견본 만들기' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: '바꾸기 · 썸네일' }))
  const sheet = within(await screen.findByRole('dialog'))
  // The estimate RPC will now return the quote for the model the user saves.
  Object.assign(estimate, { available: true, model: 'openrouter/banana', credits: 19 })
  await user.click(sheet.getByRole('radio', { name: /Nano Banana/ }))
  await user.click(sheet.getByRole('button', { name: '완료' }))
  expect(await screen.findByText(/openrouter\/banana · 최대 19 크레딧/)).toBeVisible()
  expect(screen.queryByText(/쓸 수 있는 썸네일 모델이 없어요/)).toBeNull()
  expect(screen.getByRole('button', { name: '견본 만들기' })).toBeEnabled()
  expect(starts).toHaveLength(0)
})

it('uses the saved frame for a new photo and removes a kept example only on save', async () => {
  const user = userEvent.setup()
  const { calls, starts } = await openEditor(user, [{ id: 'run-1', status: 'done' }], {
    keepRequest: true,
    at: '/thumbnails/t-1/edit',
    thumbnails: {
      templates: [
        {
          id: 't-1',
          name: '손글씨 제목',
          request: '아래쪽에 흰 손글씨',
          words: ThumbnailWords.NONE,
          examples: [
            {
              $typeName: 'postpilot.v1.ThumbnailExample',
              id: 'e-1',
              beforeUrl: 'https://storage.test/view/before.jpg',
              afterUrl: 'https://storage.test/runs/run-9.png',
              words: '',
            },
          ],
        },
      ],
    },
  })
  await user.click(await screen.findByRole('button', { name: '견본 만들기' }))
  await waitFor(() => expect(starts[0]?.source).toEqual({ case: 'templateId', value: 't-1' }))
  await screen.findByText('최대 8 크레딧 중 3 크레딧을 썼어요.')
  await user.click(screen.getByRole('button', { name: '견본 빼기' }))
  expect(calls).not.toContain('RemoveThumbnailExample')
  await user.click(screen.getByRole('button', { name: '저장' }))
  await waitFor(() => expect(calls).toContain('RemoveThumbnailExample'))
  expect(calls).toContain('UpdateThumbnailTemplate')
  expect(starts).toHaveLength(1)
})

it('opens 테스트 사진 on the kept photo, large, with 사진 바꾸기 and ✕ over it and 다음 open', async () => {
  renderAppAt('/thumbnails/new', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: { plan: ProtoPlan.PRO, balance: { credits: 100, unlimited: false } },
    thumbnails: { photos: [PHOTO] },
  })
  expect(await screen.findByRole('img', { name: 'cafe.jpg' })).toBeVisible()
  // One kept photo: nothing to choose, so no tile is a pick (THUMB-14).
  expect(screen.queryByRole('button', { name: /cafe\.jpg/, pressed: true })).toBeNull()
  expect(screen.getByLabelText('사진 바꾸기')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'cafe.jpg 삭제' })).toBeVisible()
  expect(screen.getByRole('button', { name: '다음' })).toBeEnabled()
})

it('deletes the kept photo with ✕ after the shared confirm', async () => {
  const calls: string[] = []
  const user = userEvent.setup()
  renderAppAt('/thumbnails/new', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: { plan: ProtoPlan.PRO, balance: { credits: 100, unlimited: false } },
    calls,
    thumbnails: { photos: [PHOTO] },
  })
  await user.click(await screen.findByRole('button', { name: 'cafe.jpg 삭제' }))
  const dialog = within(await screen.findByRole('dialog'))
  await user.click(dialog.getByRole('button', { name: '삭제' }))
  await waitFor(() => expect(calls).toContain('DeleteThumbnailPhoto'))
  await waitFor(() => expect(screen.queryByRole('img', { name: 'cafe.jpg' })).toBeNull())
  expect(screen.getByLabelText('사진 올리기')).toBeInTheDocument()
})

it('takes one photo per pick or drop on 테스트 사진 (THUMB-15)', async () => {
  stubBrowserImagePipeline()
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })
  const calls: string[] = []
  renderAppAt('/thumbnails/new', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: { plan: ProtoPlan.PRO, balance: { credits: 100, unlimited: false } },
    calls,
    thumbnails: { photos: [] },
  })
  const picker = await screen.findByLabelText('사진 올리기')
  expect(picker).not.toHaveAttribute('multiple')

  const zone = picker.closest('[data-slot="photos"]')!.parentElement!
  const files = [
    new File(['x'], 'IMG_1.jpg', { type: 'image/jpeg' }),
    new File(['y'], 'IMG_2.jpg', { type: 'image/jpeg' }),
  ]
  fireEvent.drop(zone, { dataTransfer: { types: ['Files'], files, dropEffect: 'none' } })
  await waitFor(() => expect(calls).toContain('ConfirmThumbnailPhotoUpload'))
  expect(calls.filter((call) => call === 'CreateThumbnailPhotoUpload')).toHaveLength(1)
})

it('goes on without a photo, so the sample is the frame alone (THUMB-14)', async () => {
  renderAppAt('/thumbnails/new', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    plans: { plan: ProtoPlan.PRO, balance: { credits: 100, unlimited: false } },
    thumbnails: { photos: [] },
  })
  expect(await screen.findByText('사진을 여기에 놓거나 올려 주세요')).toBeVisible()
  expect(screen.getByRole('button', { name: '다음' })).toBeEnabled()
})
