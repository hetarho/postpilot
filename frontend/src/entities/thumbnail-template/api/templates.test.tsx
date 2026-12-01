import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ProtoPlan, ThumbnailWords } from '@/shared/api'
import { createFakeAuthTransport, createTestQueryClient, withProviders } from '@/test/session'
import { useThumbnailPhotoHandshake, useThumbnailPhotos } from './photos'
import {
  useAddThumbnailExample,
  useDeleteThumbnailTemplate,
  useRemoveThumbnailExample,
  useSaveThumbnailTemplate,
  useThumbnailTemplateRead,
  useThumbnailTemplates,
} from './templates'

function harness(options: Parameters<typeof createFakeAuthTransport>[0] = {}) {
  const calls: string[] = []
  const transport = createFakeAuthTransport({
    user: { id: 'alice', plan: ProtoPlan.PRO },
    calls,
    ...options,
  })
  return { calls, wrapper: withProviders(transport, createTestQueryClient()) }
}

it('creates, updates, reads and deletes a template through the service', async () => {
  const { calls, wrapper } = harness()
  const { result } = renderHook(
    () => ({
      list: useThumbnailTemplates(),
      save: useSaveThumbnailTemplate(),
      remove: useDeleteThumbnailTemplate(),
    }),
    { wrapper },
  )
  await waitFor(() => expect(result.current.list.isPending).toBe(false))
  expect(result.current.list.templates).toEqual([])

  let created = await act(() =>
    result.current.save.save(undefined, {
      name: '손글씨 제목',
      request: '아래쪽에 흰 손글씨',
      text: 'custom',
      customWords: '성수동 라테',
    }),
  )
  expect(created).toMatchObject({ name: '손글씨 제목', text: 'custom', customWords: '성수동 라테' })
  expect(created.examples).toEqual([])
  await waitFor(() => expect(result.current.list.templates).toHaveLength(1))

  created = await act(() =>
    result.current.save.save(created.id, {
      name: '손글씨 제목 2',
      request: '아래쪽에 흰 손글씨',
      text: 'none',
      customWords: '',
    }),
  )
  expect(created).toMatchObject({ name: '손글씨 제목 2', text: 'none' })
  await waitFor(() => expect(result.current.list.templates[0]?.name).toBe('손글씨 제목 2'))

  await act(() => result.current.remove.remove(created.id))
  await waitFor(() => expect(result.current.list.templates).toEqual([]))
  expect(calls).toEqual(
    expect.arrayContaining([
      'CreateThumbnailTemplate',
      'UpdateThumbnailTemplate',
      'DeleteThumbnailTemplate',
    ]),
  )
})

it('reads one template and says so when the service does not have it', async () => {
  const { calls, wrapper } = harness({
    thumbnails: {
      templates: [
        { id: 't-1', name: '굵은 윤곽선', request: '팝아트', words: ThumbnailWords.NONE },
      ],
    },
  })
  const found = renderHook(() => useThumbnailTemplateRead('t-1'), { wrapper })
  await waitFor(() => expect(found.result.current.template?.name).toBe('굵은 윤곽선'))
  expect(found.result.current.template?.text).toBe('none')
  expect(calls).toContain('GetThumbnailTemplate')

  const missing = renderHook(() => useThumbnailTemplateRead('nope'), { wrapper })
  await waitFor(() => expect(missing.result.current.isError).toBe(true))
  expect(missing.result.current.template).toBeUndefined()
})

it('keeps a run as an example and takes one out again', async () => {
  const { calls, wrapper } = harness({
    thumbnails: {
      templates: [{ id: 't-1', name: '굵은 윤곽선', request: '팝아트' }],
      photos: [],
    },
  })
  const { result } = renderHook(
    () => ({
      list: useThumbnailTemplates(),
      add: useAddThumbnailExample(),
      remove: useRemoveThumbnailExample(),
    }),
    { wrapper },
  )
  await waitFor(() => expect(result.current.list.templates).toHaveLength(1))
  await act(() => result.current.add.add('run-7', 't-1'))
  await waitFor(() => expect(result.current.list.templates[0]?.examples).toHaveLength(1))
  // The example is the run's own result, never a ready-made picture (THUMB-13).
  expect(result.current.list.templates[0]?.examples[0]).toMatchObject({
    id: 'example-run-7',
    after: 'https://storage.test/runs/run-7.png',
  })
  await act(() => result.current.remove.remove('t-1', 'example-run-7'))
  await waitFor(() => expect(result.current.list.templates[0]?.examples).toEqual([]))
  expect(calls).toEqual(expect.arrayContaining(['AddThumbnailExample', 'RemoveThumbnailExample']))
})

it('uploads a sample photo through the handshake and lists it first', async () => {
  const { calls, wrapper } = harness()
  const { result } = renderHook(
    () => ({ photos: useThumbnailPhotos(), handshake: useThumbnailPhotoHandshake() }),
    { wrapper },
  )
  await waitFor(() => expect(result.current.photos.isPending).toBe(false))
  expect(result.current.photos.photos).toEqual([])

  const presigned = await result.current.handshake.createUpload('ignored', 'cafe.jpg')
  expect(presigned).toMatchObject({ contentType: 'image/jpeg' })
  const confirmed = await result.current.handshake.confirmUpload(presigned.uploadId, {
    width: 640,
    height: 480,
  })
  expect(confirmed).toMatchObject({ kind: 'photo', image: { width: 640, height: 480 } })
  // The confirmed photo joins the cached list at once.
  await waitFor(() => expect(result.current.photos.photos).toHaveLength(1))
  expect(result.current.photos.photos[0]).toMatchObject({ width: 640, height: 480 })
  expect(calls).toEqual(
    expect.arrayContaining(['CreateThumbnailPhotoUpload', 'ConfirmThumbnailPhotoUpload']),
  )
})
