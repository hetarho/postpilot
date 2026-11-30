import { createRoute, lazyRouteComponent, redirect } from '@tanstack/react-router'
import { postReviewSearchSchema, testRecordSearchSchema } from '@/pages/model-experiment'
import { coverSearchSchema, editorSearchSchema } from '@/pages/editor'
import { postsSearchSchema } from '@/pages/posts'
import { authenticatedRoute } from './tree'

// Both editor routes name the same specifier, so the bundler emits one chunk for the editor
// and everything it pulls in, fetched when either route is first entered rather than on every
// page's first load.
const lazyEditor = <K extends 'NewDraftPage' | 'PostEditorPage' | 'PostCoverPage'>(name: K) =>
  lazyRouteComponent(() => import('@/pages/editor'), name)

// A static segment outranks '$slug', so this route — not the editor below — is what
// '/posts/new' matches.
export const newDraftRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/new',
  validateSearch: editorSearchSchema,
  component: lazyEditor('NewDraftPage'),
})

export const postEditorRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/$slug',
  validateSearch: editorSearchSchema,
  component: lazyEditor('PostEditorPage'),
})

/** 안3 표지: a post's 표지 준비 → 초안 → 마무리, one screen per `step`. */
export const postCoverRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/$slug/cover',
  validateSearch: coverSearchSchema,
  component: lazyEditor('PostCoverPage'),
})

export const postExperimentRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/experiments/$id',
  validateSearch: (search) => ({
    ...postReviewSearchSchema(search),
    ...postsSearchSchema(search),
    ...testRecordSearchSchema(search),
  }),
  beforeLoad: ({ params, search }) => {
    const filters = new URLSearchParams()
    if (search.q) filters.set('q', search.q)
    if (search.status) filters.set('status', search.status)
    const entry =
      search.entry ??
      (search.from === 'posts' ? `/posts${filters.size ? '?' + filters : ''}` : undefined)
    throw redirect({
      to: '/tests/records/$id',
      params: { id: params.id },
      search: { entry, source: search.source },
      replace: true,
    })
  },
})

/** The group's routes, in the order the tree adds them: a static path always before the
 *  param that would otherwise swallow it. */
export const postRoutes = [newDraftRoute, postExperimentRoute, postEditorRoute, postCoverRoute]
