import { createRoute, lazyRouteComponent } from '@tanstack/react-router'
import { exploreSearchSchema } from '@/pages/explore'
import { recipeSearchSchema } from '@/pages/recipe'
import { coverStyleSearchSchema } from '@/pages/thumbnail-style'
import { thumbnailsSearchSchema } from '@/pages/thumbnails'
import { authenticatedRoute } from './tree'

/** 홈 > 썸네일: the owner's cover styles, a kit screen beside 템플릿. */
export const thumbnailsRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails',
  validateSearch: thumbnailsSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnails'), 'ThumbnailsPage'),
})

// `new` before `$styleId`, as `/templates/new` sits before `/templates/$templateId`.
export const newCoverStyleRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/new',
  validateSearch: coverStyleSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/thumbnail-style'), 'CoverStylePage'),
})

export const coverStyleRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$styleId',
  component: lazyRouteComponent(() => import('@/pages/thumbnail-style'), 'CoverStylePage'),
})

export const shareCoverStyleRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/thumbnails/$styleId/share',
  component: lazyRouteComponent(() => import('@/pages/share-recipe'), 'ShareStylePage'),
})

/** 둘러보기, the fifth tab: shared 만드는 법 for cover styles and post templates. */
export const exploreRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/explore',
  validateSearch: exploreSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/explore'), 'ExplorePage'),
})

export const recipeRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/explore/$recipeId',
  validateSearch: recipeSearchSchema,
  component: lazyRouteComponent(() => import('@/pages/recipe'), 'RecipePage'),
})

/** The A/B comparison hub's page for this variant. */
export const showcaseRoute = createRoute({
  getParentRoute: () => authenticatedRoute,
  path: '/showcase',
  component: lazyRouteComponent(() => import('@/pages/showcase'), 'ShowcasePage'),
})

/** The group's routes, in the order the tree adds them: a static path always before the
 *  param that would otherwise swallow it. */
export const coverRoutes = [
  thumbnailsRoute,
  newCoverStyleRoute,
  coverStyleRoute,
  shareCoverStyleRoute,
  exploreRoute,
  recipeRoute,
  showcaseRoute,
]
