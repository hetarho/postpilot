import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { initializeI18n } from '@/app/providers/i18n'
import { ProtoPlan } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import { routeTree } from './router'

// A production build that has not switched the thumbnail and market prototype on: the flag is
// read once, at module load, so it is replaced before anything imports it.
vi.mock('@/shared/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/config')>()),
  THUMBNAIL_MARKET_PREVIEW: false,
}))

afterEach(() => {
  cleanup()
  initializeI18n('ko')
})

interface TreeNode {
  fullPath?: string
  children?: TreeNode[]
}

function addresses(node: TreeNode): string[] {
  const own = node.fullPath ? [node.fullPath] : []
  return [...own, ...(node.children ?? []).flatMap(addresses)]
}

it('has no market or thumbnail address with the prototype off', () => {
  const all = addresses(routeTree as unknown as TreeNode)
  expect(all).toContain('/posts/$slug')
  expect(all).toContain('/ai-models')
  for (const path of [
    '/market',
    '/market/$itemId',
    '/market/share',
    '/thumbnails',
    '/thumbnails/new',
    '/thumbnails/$templateId',
    '/thumbnails/$templateId/edit',
    '/posts/$slug/thumbnail',
  ])
    expect(all).not.toContain(path)
})

it('opens /market on no screen of its own', async () => {
  const { router } = renderAppAt('/market', { user: { id: 'alice' } })
  await waitFor(() => expect(router.state.status).toBe('idle'))
  expect(router.state.matches.map((match) => match.routeId).join(' ')).not.toMatch(/market/)
  expect(screen.queryByRole('heading', { level: 1, name: '마켓' })).toBeNull()
})

it.each([
  ['ko', ['홈', '글', '영상', 'AI 토너먼트']],
  ['en', ['Home', 'Posts', 'Videos', 'AI Arena']],
] as const)('keeps the four tabs of the product in %s', async (locale, labels) => {
  initializeI18n(locale)
  renderAppAt('/posts', { user: { id: 'alice', plan: ProtoPlan.FREE } })
  const nav = await screen.findByRole('navigation', { name: locale === 'ko' ? '주요' : 'Primary' })
  const links = within(nav).getAllByRole('link')
  expect(links.map((link) => link.textContent)).toEqual([...labels])
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/',
    '/posts',
    '/clips',
    '/ai-models',
  ])
})

it('draws 홈’s kit as the five pieces on the pentagon, with no 썸네일', async () => {
  renderAppAt('/', { user: { id: 'alice' } })
  const kit = await screen.findByRole('list', { name: '글쓰기 준비' })
  const hrefs = within(kit)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
  expect(hrefs).toEqual([
    '/voices',
    '/templates',
    '/guidelines',
    '/ai-models#ai-in-use',
    '/memories',
  ])
  expect(within(kit).queryByRole('link', { name: '썸네일 화면으로 가기' })).toBeNull()
  // Main's pentagon: 말투 at the top, 템플릿 to its right, 지침 and the AI at the foot.
  const places = [...kit.querySelectorAll('li')].map((piece) => [
    piece.style.getPropertyValue('--kit-x'),
    piece.style.getPropertyValue('--kit-y'),
  ])
  expect(places).toEqual([
    ['50%', '18%'],
    ['84.24%', '38.88%'],
    ['71.16%', '79.12%'],
    ['28.84%', '79.12%'],
    ['15.76%', '38.88%'],
  ])
  await waitFor(() =>
    expect(screen.getByText(/^5가지 중 \d가지 준비됐어요$|^모두 준비됐어요/)).toBeInTheDocument(),
  )
})

it('shows AI 토너먼트 without the 썸네일 image model', async () => {
  renderAppAt('/ai-models', { user: { id: 'alice', plan: ProtoPlan.FREE } })
  const main = within(await screen.findByRole('main'))
  await waitFor(() => expect(main.getAllByRole('button', { name: /^바꾸기 · / })).toHaveLength(3))
  expect(main.queryByRole('button', { name: '바꾸기 · 썸네일' })).toBeNull()
})
