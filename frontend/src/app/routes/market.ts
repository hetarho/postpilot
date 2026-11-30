import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { marketSearchSchema, marketSubmitSearchSchema } from '@/pages/market'
import { thumbnailSearchSchema } from '@/pages/thumbnails'
import { authenticatedRoute } from './tree'

/** 썸네일: the second half of 홈's 템플릿 piece — the account's 썸네일 스타일. */
export const thumbnailsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails',
  validateSearch: thumbnailSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailsPage'),
})

// The two static paths before the param, as `/templates/new` sits before `/templates/$templateId`.
export const newThumbnailStyleRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/new',
  validateSearch: thumbnailSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailStylePage'),
})

/** 손질 결과 — a later screen shown greyed as TBD. */
export const coverRetouchRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/retouch',
  validateSearch: thumbnailSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'CoverRetouchPage'),
})

export const thumbnailStyleRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$styleId',
  validateSearch: thumbnailSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailStylePage'),
})

/** 마켓: the fifth tab, for looking — the operators' shelf. */
export const marketRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market',
  validateSearch: marketSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketPage'),
})

export const marketSubmitRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/submit',
  validateSearch: marketSubmitSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketSubmitPage'),
})

export const marketAdoptRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/adopt/$copyId',
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketAdoptPage'),
})

export const marketItemRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/$itemId',
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketItemPage'),
})

/** The A/B comparison's hub for this variant. */
export const showcaseRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/showcase',
  component: lazyRouteComponent(() => import('@/pages/showcase'), 'ShowcasePage'),
})

/** The group's routes, in the order the tree adds them: a static path always before the
 *  param that would otherwise swallow it. */
export const marketRoutes = [
  thumbnailsRoute,
  newThumbnailStyleRoute,
  coverRetouchRoute,
  thumbnailStyleRoute,
  marketRoute,
  marketSubmitRoute,
  marketAdoptRoute,
  marketItemRoute,
  showcaseRoute,
]
