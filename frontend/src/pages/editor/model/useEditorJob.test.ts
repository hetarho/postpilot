import { expect, it } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createRouterTransport } from '@connectrpc/connect'
import { usePost, usePostList } from '@/entities/post'
import { QUERY_STALE_MS } from '@/shared/config'
import { registerGenerationService } from '@/test/jobs'
import { registerPostService, type FakeListRequest } from '@/test/posts'
import { createTestQueryClient, withProviders } from '@/test/session'
import { resumedJobStep, useEditorJob } from './useEditorJob'

// POST-58: a job this editor did not start is owned by the step its result lands on, where the
// control its retry calls is mounted.
it('gives a resumed job to the step its kind belongs to', () => {
  expect(resumedJobStep('observe')).toBe('observe')
  expect(resumedJobStep('storyline')).toBe('storyline')
  expect(resumedJobStep('revise_storyline')).toBe('storyline')
  expect(resumedJobStep('generate')).toBe('refine')
  expect(resumedJobStep('revise')).toBe('refine')
  expect(resumedJobStep('model_experiment')).toBe('generate')
  expect(resumedJobStep(undefined)).toBe('generate')
})

it('refreshes a recently visited draft list when the editor starts an observation', async () => {
  const listRequests: FakeListRequest[] = []
  const transport = createRouterTransport((router) => {
    registerPostService(router, { posts: [{ slug: 'draft' }], listRequests })
    registerGenerationService(router, {
      jobs: [{ id: 'job-1', status: 'running', kind: 'observe' }],
    })
  })
  const queryClient = createTestQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: QUERY_STALE_MS } })
  const wrapper = withProviders(transport, queryClient)
  const useDraftList = () => usePostList({ status: 'draft' })
  const history = renderHook(useDraftList, { wrapper })
  await waitFor(() => expect(history.result.current.posts[0]?.slug).toBe('draft'))
  history.unmount()

  const editor = renderHook(
    () => {
      const { post } = usePost('draft')
      return { post, job: useEditorJob(post) }
    },
    { wrapper },
  )
  await waitFor(() => expect(editor.result.current.post?.slug).toBe('draft'))
  act(() => editor.result.current.job.onStarted('job-1', 'observe'))
  editor.unmount()

  renderHook(useDraftList, { wrapper })
  await waitFor(() => expect(listRequests).toHaveLength(2))
})
