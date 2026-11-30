import { createRouter } from '@tanstack/react-router'
import type { ClipImportProblem } from '@/features/upload-clip-sources'
import { transport } from '@/shared/api'
import { THUMBNAIL_MARKET_PREVIEW } from '@/shared/config'
import { queryClient } from '../providers/query-client'
import { RoutePending } from './RoutePending'
import { scrollRestorationKey } from './scroll-restoration'
import { writingTestRoutes } from './writing-tests'
import { accountRoutes } from './account'
import { adminRoute, adminRoutes } from './admin'
import { authRoutes } from './auth'
import { billingRoutes } from './billing'
import { clipRoutes } from './clips'
import { creationRoutes } from './creation'
import { channelRoutes } from './channels'
import { giftRoutes } from './gift'
import { marketingRoutes } from './marketing'
import { marketRoutes } from './market'
import { modelGroupRoute, modelRoutes } from './models'
import { postRoutes } from './posts'
import { legacyPublishingRoutes } from './publishing'
import { templateRoutes } from './templates'
import { thumbnailRoutes } from './thumbnails'
import { authenticatedRoute, indexRoute, rootRoute } from './tree'
import { legacyVoiceRoutes, voiceLayoutRoute, voiceRoutes, voiceTabRoutes } from './voices'

export type { RouterContext } from './tree'

/** The whole address space of the product, assembled from one file per group. A new screen
 *  edits its group and its page; nothing else knows it exists (ARCH-16).
 *
 *  Exported so a test can mount the real tree against a fake transport. */
export const routeTree = rootRoute.addChildren([
  ...authRoutes,
  ...marketingRoutes,
  ...giftRoutes,
  authenticatedRoute.addChildren([
    indexRoute,
    ...creationRoutes,
    ...writingTestRoutes,
    ...channelRoutes,
    ...postRoutes,
    // The thumbnail and market prototype: absent from a build that has not switched it on.
    ...(THUMBNAIL_MARKET_PREVIEW ? [...thumbnailRoutes, ...marketRoutes] : []),
    ...voiceRoutes,
    ...templateRoutes,
    voiceLayoutRoute.addChildren(voiceTabRoutes),
    ...clipRoutes,
    ...legacyPublishingRoutes,
    adminRoute.addChildren(adminRoutes),
    ...billingRoutes,
    ...accountRoutes,
    ...legacyVoiceRoutes,
    modelGroupRoute.addChildren(modelRoutes),
  ]),
])

export const router = createRouter({
  routeTree,
  context: { queryClient, transport },
  defaultPendingComponent: RoutePending,
  // A link pointed at — hovered, focused or touched — fetches its screen's code before the press
  // lands, and the signed-in shell fetches the next screens' code while idle (`preloadWhenIdle`),
  // so a first visit swaps in whole instead of after its chunks.
  defaultPreload: 'intent',
  scrollRestoration: true,
  getScrollRestorationKey: scrollRestorationKey,
})

// Register the router instance for type safety across the app (Link, useNavigate, …).
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
  /** What a route tells the chrome around it. `groupNav: 'hidden'` takes the group's second level
   *  off a page that is a workspace rather than a destination (→CLIP-37). */
  interface StaticDataRouteOption {
    groupNav?: 'hidden'
  }
  interface HistoryState {
    clipImport?: {
      ownerId: string
      projectId: string
      problems: ClipImportProblem[]
      uncertain: boolean
    }
    notice?: 'password-changed'
    billingRegistration?: { cardLabel: string }
    billingSubscription?: { tier: string; changed?: boolean }
  }
}
