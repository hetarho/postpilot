import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { postCoverSearchSchema } from '@/pages/post-cover'
import { thumbnailsSearchSchema } from '@/pages/thumbnails'
import { authenticatedRoute } from './tree'

/** 썸네일: the account's collage templates (홈's 썸네일 piece), and a post's cover (③). */
export const thumbnailsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails',
  validateSearch: thumbnailsSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailsPage'),
})

export const newThumbnailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/new',
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'CollageTemplatePage'),
})

export const thumbnailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$templateId',
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'CollageTemplatePage'),
})

export const shareThumbnailRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$templateId/share',
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ShareCollagePage'),
})

export const postCoverRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/posts/$slug/cover',
  validateSearch: postCoverSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/post-cover'), 'PostCoverPage'),
})

/** The group's routes, a static path always before the param that would swallow it. */
export const coverRoutes = [
  thumbnailsRoute,
  newThumbnailRoute,
  shareThumbnailRoute,
  thumbnailRoute,
  postCoverRoute,
]
