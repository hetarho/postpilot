import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { listingSearchSchema, marketSearchSchema, publishSearchSchema } from '@/pages/market'
import { resultSearchSchema, studioSearchSchema, thumbnailsSearchSchema } from '@/pages/thumbnails'
import { authenticatedRoute } from './tree'

/** 썸네일: a piece of 홈's writing kit, with its studio and the studio's result. */
export const thumbnailsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails',
  validateSearch: thumbnailsSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailsPage'),
})

export const coverStudioRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/studio',
  validateSearch: studioSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'CoverStudioPage'),
})

export const coverResultRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/studio/result',
  validateSearch: resultSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'CoverResultPage'),
})

/** 마켓: the fifth tab, a listing, a creator and the publishing form. */
export const marketRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market',
  validateSearch: marketSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketPage'),
})

// `publish` is declared before the param routes so the static path is never swallowed.
export const marketPublishRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/publish',
  validateSearch: publishSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'PublishPage'),
})

export const listingRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/items/$listingId',
  validateSearch: listingSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'ListingPage'),
})

export const creatorRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/creators/$creatorId',
  component: lazyRouteComponent(() => import('@/pages/market'), 'CreatorPage'),
})

/** The comparison hub for this variant: its idea and a link to each of its screens. */
export const showcaseRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/showcase',
  component: lazyRouteComponent(() => import('@/pages/showcase'), 'ShowcasePage'),
})

export const marketRoutes = [
  thumbnailsRoute,
  coverStudioRoute,
  coverResultRoute,
  marketRoute,
  marketPublishRoute,
  listingRoute,
  creatorRoute,
  showcaseRoute,
]
