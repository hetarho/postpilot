import { screen, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { ProtoPlan } from '@/shared/api'
import { renderAppAt } from '@/test/app'

beforeEach(() => sessionStorage.clear())

/** THUMB-4, THUMB-13: the directory is the service's own, and a tile shows a picture only when
 *  it is the result of a run kept as an example. */
it('lists the owner’s templates from the service and shows no picture for one without an example', async () => {
  const calls: string[] = []
  renderAppAt('/thumbnails', {
    user: { id: 'alice', plan: ProtoPlan.PRO },
    calls,
    thumbnails: {
      templates: [
        {
          id: 't-1',
          name: '손글씨 제목',
          request: '아래쪽에 흰 손글씨',
          examples: [
            {
              $typeName: 'postpilot.v1.ThumbnailExample',
              id: 'e-1',
              beforeUrl: 'https://storage.test/view/before.jpg',
              afterUrl: 'https://storage.test/runs/run-9.png',
              words: '성수동 라테',
            },
          ],
        },
        { id: 't-2', name: '굵은 윤곽선', request: '팝아트' },
      ],
    },
  })
  const list = within(await screen.findByRole('list', { name: '내 썸네일 템플릿' }))
  expect(await list.findByText('손글씨 제목')).toBeVisible()
  expect(list.getByText('굵은 윤곽선')).toBeVisible()
  expect(calls).toContain('ListThumbnailTemplates')
  // One tile carries its example's result; the other has no picture at all.
  const withExample = list.getByRole('link', { name: '손글씨 제목' }).querySelector('img')
  expect(withExample).toHaveAttribute('src', 'https://storage.test/runs/run-9.png')
  expect(list.getByRole('link', { name: '굵은 윤곽선' }).querySelector('img')).toBeNull()
})

it('says there is none yet when the service holds no template', async () => {
  renderAppAt('/thumbnails', { user: { id: 'alice', plan: ProtoPlan.PRO } })
  expect(await screen.findByText('아직 썸네일 템플릿이 없어요.')).toBeVisible()
})
