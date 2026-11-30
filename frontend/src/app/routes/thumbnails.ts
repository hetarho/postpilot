import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { thumbnailsSearchSchema } from '@/pages/thumbnails'
import { authenticatedRoute } from './tree'

/** 썸네일: the kit screen listing the account's thumbnail templates. */
export const thumbnailsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails',
  validateSearch: thumbnailsSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailsPage'),
})

const lazyEditor = lazyRouteComponent(
  () => import('@/pages/thumbnail-template'),
  'ThumbnailTemplateEditorPage',
)

// `new` before `$templateId`, so the static path is not swallowed by the param.
export const newThumbnailTemplateRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/new',
  component: lazyEditor,
})

export const thumbnailTemplateRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$templateId',
  component: lazyRouteComponent(
    () => import('@/pages/thumbnail-template'),
    'ThumbnailTemplatePage',
  ),
})

export const editThumbnailTemplateRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$templateId/edit',
  component: lazyEditor,
})

/** A post's 대표 이미지, opened from ⑤ 완성. */
export const postThumbnailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/$slug/thumbnail',
  component: lazyRouteComponent(() => import('@/pages/post-thumbnail'), 'PostThumbnailPage'),
})

export const thumbnailRoutes = [
  thumbnailsRoute,
  newThumbnailTemplateRoute,
  thumbnailTemplateRoute,
  editThumbnailTemplateRoute,
  postThumbnailRoute,
]
