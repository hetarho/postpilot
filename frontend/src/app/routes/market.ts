import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { marketSearchSchema } from '@/pages/market'
import { marketItemSearchSchema } from '@/pages/market-item'
import { marketShareSearchSchema } from '@/pages/market-share'
import { authenticatedRoute } from './tree'

/** 마켓: the tab where post structures and thumbnail frames are shared for free. */
export const marketRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market',
  validateSearch: marketSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market'), 'MarketPage'),
})

// `share` before `$itemId`, so the static path is not swallowed by the param.
export const marketShareRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/share',
  validateSearch: marketShareSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market-share'), 'MarketSharePage'),
})

export const marketItemRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/market/$itemId',
  validateSearch: marketItemSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/market-item'), 'MarketItemPage'),
})

/** The comparison hub's first screen: this variant's name, idea and every screen it adds. */
export const showcaseRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/showcase',
  component: lazyRouteComponent(() => import('@/pages/showcase'), 'ShowcasePage'),
})

export const marketRoutes = [marketRoute, marketShareRoute, marketItemRoute, showcaseRoute]
