import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { thumbnailFrameSearchSchema } from '@/pages/thumbnail-frame'
import { thumbnailsSearchSchema } from '@/pages/thumbnails'
import { authenticatedRoute } from './tree'

/** 썸네일: the kit screen listing the account's 썸네일 틀. */
export const thumbnailsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails',
  validateSearch: thumbnailsSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailsPage'),
})

const lazyFrame = lazyRouteComponent(() => import('@/pages/thumbnail-frame'), 'ThumbnailFramePage')

// `new` before `$frameId`, so the static path is not swallowed by the param.
export const newThumbnailFrameRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/new',
  validateSearch: thumbnailFrameSearchSchema,
  component: lazyFrame,
})

export const thumbnailFrameRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$frameId',
  validateSearch: thumbnailFrameSearchSchema,
  component: lazyFrame,
})

/** A post's 대표 이미지, opened from ⑤ 완성. */
export const postThumbnailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/$slug/thumbnail',
  component: lazyRouteComponent(() => import('@/pages/post-thumbnail'), 'PostThumbnailPage'),
})

export const thumbnailRoutes = [
  thumbnailsRoute,
  newThumbnailFrameRoute,
  thumbnailFrameRoute,
  postThumbnailRoute,
]
