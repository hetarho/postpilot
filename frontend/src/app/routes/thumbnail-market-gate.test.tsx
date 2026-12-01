import { expect, it } from 'vitest'
import { routeTree } from './router'

interface TreeNode {
  fullPath?: string
  children?: TreeNode[]
}

function addresses(node: TreeNode): string[] {
  const own = node.fullPath ? [node.fullPath] : []
  return [...own, ...(node.children ?? []).flatMap(addresses)]
}

it('holds the market and thumbnail addresses in every build', () => {
  const all = addresses(routeTree as unknown as TreeNode)
  for (const path of ['/market', '/thumbnails', '/posts/$slug/thumbnail'])
    expect(all).toContain(path)
})
