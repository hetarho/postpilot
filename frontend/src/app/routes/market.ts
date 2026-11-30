import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { marketItemSearchSchema, marketSearchSchema } from '@/pages/market'
import { authenticatedRoute } from './tree'

/** 장터: the fifth tab — forms taken, changed for one's own use and shared again. */
export const marketRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market',
  validateSearch: marketSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketPage'),
})

export const marketItemRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/$itemId',
  validateSearch: marketItemSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketItemPage'),
})

export const adaptMarketItemRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/$itemId/adapt',
  component: lazyRouteComponent(() => import('@/pages/market'), 'AdaptMarketItemPage'),
})

/** The comparison hub's page for this plan. */
export const showcaseRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/showcase',
  component: lazyRouteComponent(() => import('@/pages/showcase'), 'ShowcasePage'),
})

export const marketRoutes = [marketRoute, adaptMarketItemRoute, marketItemRoute, showcaseRoute]
