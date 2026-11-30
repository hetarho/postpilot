import { expect, it } from 'vitest'
import { routeTree } from './router'

interface TreeNode {
  id: string
  fullPath?: string
  children?: TreeNode[]
}

function addresses(node: TreeNode): string[] {
  const own = node.fullPath ? [node.fullPath] : []
  return [...own, ...(node.children ?? []).flatMap(addresses)]
}

/** The whole address space, pinned. The tree is assembled from one file per group now (T268),
 *  and a group that forgets to export a route — or exports it under the wrong parent — changes
 *  a URL rather than failing to compile. This list is what refuses that. */
it('addresses exactly the product’s URLs, whatever file assembles them', () => {
  expect([...new Set(addresses(routeTree as unknown as TreeNode))].sort()).toEqual([
    '/',
    '/about',
    '/account',
    '/admin',
    '/admin/',
    '/admin/costs',
    '/admin/estimator',
    '/admin/models',
    '/admin/vouchers',
    '/ai-models',
    '/ai-models/compare',
    '/ai-models/experiments',
    '/ai-models/experiments/$id',
    '/ai-models/leaderboard',
    '/billing',
    '/billing/checkout',
    '/billing/method/fail',
    '/billing/method/success',
    '/clips',
    '/clips/$clipId',
    '/clips/new',
    '/create',
    '/explore',
    '/explore/$recipeId',
    '/forgot-password',
    '/gift/$token',
    '/guidelines',
    '/insta-clip',
    '/library',
    '/login',
    '/login/google/callback',
    '/memories',
    '/my',
    '/naver-blog',
    '/naver-clip',
    '/plans',
    '/posts',
    '/posts/$slug',
    '/posts/$slug/cover',
    '/posts/experiments/$id',
    '/posts/new',
    '/publishing-agents',
    '/reset-password',
    '/settings',
    '/setup',
    '/showcase',
    '/signup',
    '/spoken-voices',
    '/spoken-voices/new',
    '/style',
    '/templates',
    '/templates/$templateId',
    '/templates/$templateId/share',
    '/templates/new',
    '/tests',
    '/tests/$testId',
    '/tests/history',
    '/tests/photos',
    '/tests/records/$id',
    '/thumbnails',
    '/thumbnails/$styleId',
    '/thumbnails/$styleId/share',
    '/thumbnails/new',
    '/verify-email',
    '/video-guidelines',
    '/video-templates',
    '/video-templates/$templateId',
    '/video-templates/new',
    '/voice',
    '/voice/$',
    '/voices',
    '/voices/$voiceId',
    '/voices/$voiceId/',
    '/voices/$voiceId/checks',
    '/voices/$voiceId/materials',
  ])
})
