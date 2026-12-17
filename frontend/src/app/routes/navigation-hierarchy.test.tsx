import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initializeI18n } from '@/app/providers/i18n'
import { Stage } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import { paidActions, renderLegacyModelRoute } from '@/test/legacy-model-routes'
import { readNavigationEntry } from '../model/navigation-entry'

beforeEach(() => {
  sessionStorage.clear()
  initializeI18n('ko')
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('64rem'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => true,
    onchange: null,
  }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  sessionStorage.clear()
})

/** The shell's one back link (THEME-58); a page with its own top-row return shows none, and a
 *  screen on a `PageFrame` or with a `TitleRow` draws it in its own column instead (THEME-75). */
function backLink() {
  const region = screen.queryByRole('navigation', { name: '돌아가기' })
  return region ? within(region).getByRole('link') : undefined
}
function backHref() {
  return backLink()?.getAttribute('href') ?? undefined
}
/** A framed screen's way back: the ← at the head of its own column, named by where it leads, and
 *  the only one — the shell then draws none. */
async function frameReturn(name: string) {
  const back = await screen.findByRole('link', { name })
  expect(back.querySelector('svg')).not.toBeNull()
  expect(backLink()).toBeUndefined()
  return back
}
/** A kit screen's way back: the ← in the page itself, at the start of its title's row (the tab
 *  bar's 홈 shares its name), and the only one — the shell then draws none. */
function titleReturn(name: string) {
  const back = within(screen.getByRole('main')).getByRole('link', { name })
  expect(back.querySelector('svg')).not.toBeNull()
  expect(backLink()).toBeUndefined()
  return back
}
/** A top-level destination: no location trail and no implicit way back. */
function expectRoot() {
  expect(screen.queryByRole('navigation', { name: '현재 위치' })).not.toBeInTheDocument()
  expect(backHref()).toBeUndefined()
}

/** Persist the old schema directly so new admission rules cannot hide a stale-cache regression. */
function legacyEntry(target: string, path: string, ownerKey = 'alice') {
  sessionStorage.setItem(
    `postpilot.return.alice.nav.${encodeURIComponent(target)}`,
    JSON.stringify({
      version: 1,
      ownerKey,
      targetId: target,
      path,
      section: '/library',
      filters: {},
      scrollY: 360,
    }),
  )
}

it('traverses the five tabs as sibling destinations without paid work', async () => {
  const user = userEvent.setup()
  const view = renderLegacyModelRoute('/posts', { user: { id: 'alice' } })
  await screen.findByRole('heading', { name: '글', level: 1 })
  expectRoot()
  // Guide: five places; 설정 is reached through the avatar and lights no tab.
  for (const [label, pathname, navLabel, viaAccount] of [
    [/고품질의 글을/, '/', '홈', false],
    ['AI 모델', '/ai-models', 'AI 모델', false],
    ['마켓', '/market', '마켓', false],
    ['설정', '/settings', '', true],
    ['영상', '/clips', '영상', false],
    ['글', '/posts', '글', false],
  ] as const) {
    const primary = within(screen.getByRole('navigation', { name: '주요' }))
    if (viaAccount) {
      await user.click(screen.getByRole('button', { name: '내 계정' }))
      await user.click(
        within(screen.getByRole('dialog', { name: '내 계정' })).getByRole('link', {
          name: '설정',
        }),
      )
    } else await user.click(primary.getByRole('link', { name: navLabel }))
    await waitFor(() => expect(view.router.state.location.pathname).toBe(pathname))
    await screen.findByRole('heading', { name: label, level: 1 })
    if (pathname !== '/settings') expectRoot()
    const current = primary
      .queryAllByRole('link')
      .filter((link) => link.hasAttribute('aria-current'))
    if (navLabel) {
      expect(primary.getByRole('link', { name: navLabel })).toHaveAttribute('aria-current', 'page')
      expect(current).toHaveLength(1)
    } else expect(current).toHaveLength(0)
  }
  expect(paidActions(view.procedures)).toEqual([])
})

it.each([
  ['/clips', '영상'],
  ['/ai-models', 'AI 모델'],
  ['/posts', '글'],
])(
  'ignores an old cross-destination origin on direct load and reload of %s',
  async (path, label) => {
    legacyEntry(path, '/posts')
    const view = renderLegacyModelRoute(path, { user: { id: 'alice' } })
    await screen.findByRole('heading', { name: label, level: 1 })
    expectRoot()
    view.unmount()
    renderAppAt(path, { transport: view.transport })
    await screen.findByRole('heading', { name: label, level: 1 })
    expectRoot()
    expect(paidActions(view.procedures)).toEqual([])
  },
)

it('does not make a generic entry parameter the parent of top-level writing tests', async () => {
  const view = renderLegacyModelRoute('/tests?entry=%2Flibrary', { user: { id: 'alice' } })
  await screen.findByRole('heading', { name: '글쓰기 테스트', level: 1 })
  expect(backHref()).toBeUndefined()
  expect(within(screen.getByRole('main')).queryByRole('link', { name: '작업 내역' })).toBeNull()
  expect(paidActions(view.procedures)).toEqual([])
})

it('returns a directly opened result to writing tests without fabricating a history ancestor', async () => {
  const view = renderLegacyModelRoute(
    '/tests/test',
    { user: { id: 'alice' } },
    { readableTest: true },
  )
  await screen.findByRole('button', { name: '후보 A를 승자로 선택' })
  expect(backHref()).toBeUndefined()
  const back = within(screen.getByRole('main')).getByRole('link', { name: '글쓰기 테스트' })
  expect(back).toHaveAttribute('href', '/tests')
  await userEvent.click(back)
  await waitFor(() => expect(view.router.state.location.pathname).toBe('/tests'))
  expect(backHref()).toBeUndefined()
  expect(paidActions(view.procedures)).toEqual([])
})

it.each([
  '/tests/history?stage=write&source=owned-source',
  '/tests/history?source=owned-source&stage=write',
])('preserves filtered history through a real click, reload and return from %s', async (entry) => {
  const history = '/tests/history?stage=write&source=owned-source'
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(window, 'scrollY', 'get').mockReturnValue(360)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2400)
  const view = renderLegacyModelRoute(entry, { user: { id: 'alice' } }, { readableTest: true })
  view.fixture.getTest()!.sourcePostSlug = 'owned-source'
  const record = await within(await screen.findByRole('main')).findByRole('link', {
    name: '테스트 이어보기',
  })
  const href = record.getAttribute('href')!
  await userEvent.click(record)
  await screen.findByRole('button', { name: '후보 A를 승자로 선택' })
  expect(backHref()).toBeUndefined()
  expect(readNavigationEntry('alice', view.router.state.location.href)?.scrollY).toBe(360)
  view.unmount()
  const reopened = renderAppAt(href, { transport: view.transport })
  await screen.findByRole('button', { name: '후보 A를 승자로 선택' })
  const back = within(screen.getByRole('main')).getByRole('link', { name: '지난 비교' })
  expect(back).toHaveAttribute('href', history)
  await userEvent.click(back)
  await waitFor(() => expect(reopened.router.state.location.href).toBe(history))
  await waitFor(() => expect(scroll).toHaveBeenCalledWith(0, 360))
  expect(paidActions(view.procedures)).toEqual([])
})

it.each([
  ['alice', '/library'],
  ['bob', '/tests/history'],
])(
  'rejects a stale %s child origin from %s while retaining the named test parent',
  async (owner, path) => {
    legacyEntry('/tests/test', path, owner)
    const view = renderLegacyModelRoute(
      '/tests/test',
      { user: { id: 'alice' } },
      { readableTest: true },
    )
    await screen.findByRole('button', { name: '후보 A를 승자로 선택' })
    expect(backHref()).toBeUndefined()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: '글쓰기 테스트' }),
    ).toHaveAttribute('href', '/tests')
    expect(paidActions(view.procedures)).toEqual([])
  },
)

it('keeps an owned source-post return separate from top-level test breadcrumbs', async () => {
  const view = renderLegacyModelRoute(
    '/tests?source=owned-source&entry=%2Flibrary',
    { user: { id: 'alice' } },
    { source: true },
  )
  await screen.findByRole('heading', { name: '글쓰기 테스트', level: 1 })
  expect(backHref()).toBeUndefined()
  expect(within(screen.getByRole('main')).getByRole('link', { name: '글 작성' })).toHaveAttribute(
    'href',
    '/posts/owned-source',
  )
  expect(paidActions(view.procedures)).toEqual([])
})

it('does not offer a source-post return after the source is missing or inaccessible', async () => {
  const view = renderLegacyModelRoute(
    '/tests?source=missing-source&entry=%2Flibrary',
    { user: { id: 'alice' } },
    { source: true },
  )
  await screen.findByRole('alert')
  expect(backHref()).toBeUndefined()
  expect(within(screen.getByRole('main')).queryByRole('link', { name: '글 작성' })).toBeNull()
  expect(screen.queryByRole('link', { name: '돌아가기' })).toBeNull()
  expect(paidActions(view.procedures)).toEqual([])
})

it('does not propagate a sibling visit into a kit screen origin', async () => {
  const view = renderLegacyModelRoute('/posts', { user: { id: 'alice' } })
  await screen.findByRole('heading', { name: '글', level: 1 })
  await act(() => view.router.navigate({ to: '/templates' }))
  await screen.findByRole('heading', { name: '템플릿', level: 1 })
  // A kit screen's way back is 홈, the picture that holds it, not the list visited before.
  expect(titleReturn('홈')).toHaveAttribute('href', '/')
  expect(readNavigationEntry('alice', '/templates')?.path).not.toBe('/library')
  expect(paidActions(view.procedures)).toEqual([])
})

it.each(['/ai-models/experiments/retained', '/posts/experiments/retained'])(
  'redirects %s to the canonical authenticated retained-record route without paid work',
  async (path) => {
    const calls: string[] = []
    const view = renderAppAt(path, {
      user: { id: 'alice' },
      calls,
      experiments: { history: [{ id: 'retained', stage: Stage.WRITE }] },
    })
    await screen.findByRole('heading', { name: '이전 유료 비교 기록', level: 1 })
    expect(view.router.state.location.pathname).toBe('/tests/records/retained')
    expect(backHref()).toBeUndefined()
    // Guide: a retained record is a focused screen of AI 고르기's comparison flow — the tab bar
    // steps aside and the record's own top row carries the way back.
    expect(screen.queryByRole('navigation', { name: '주요' })).toBeNull()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: '지난 비교' }),
    ).toHaveAttribute('href', '/tests/history')
    expect(paidActions(calls)).toEqual([])
  },
)

it.each([
  '/tests/records/retained',
  '/ai-models/experiments/retained',
  '/posts/experiments/retained',
])('authenticates %s before loading retained paid records', async (path) => {
  const calls: string[] = []
  const view = renderAppAt(path, { calls })
  await waitFor(() => expect(view.router.state.location.pathname).toBe('/login'))
  expect(view.router.state.location.search.redirect).toBe(path)
  expect(calls).not.toContain('GetExperiment')
  expect(paidActions(calls)).toEqual([])
})

// The old Instagram list is one 영상 list now: its address lands there, still a root.
it.each([
  ['/posts/', '글', undefined],
  ['/ai-models/', 'AI 모델', undefined],
  ['/clips/', '영상', '/clips'],
  ['/naver-blog/', '글', '/posts'],
  ['/naver-clip/', '영상', '/clips'],
  ['/insta-clip/', '영상', '/clips'],
])('keeps trailing-slash root %s independent of explicit entry', async (path, label, landing) => {
  const view = renderLegacyModelRoute(`${path}?entry=%2Fposts`, { user: { id: 'alice' } })
  await screen.findByRole('heading', { name: label, level: 1 })
  if (landing) expect(view.router.state.location.pathname).toBe(landing)
  expectRoot()
  expect(paidActions(view.procedures)).toEqual([])
})

it('retains the Instagram scope through shared templates, child navigation, reload and return', async () => {
  const calls: string[] = []
  const view = renderAppAt('/video-templates', {
    user: { id: 'alice' },
    calls,
  })
  await screen.findByRole('heading', { name: '영상 템플릿', level: 1 })
  // Guide: 영상 템플릿 is one of 영상's chips, marked current.
  expect(
    within(screen.getByRole('navigation', { name: '나누어 보기' })).getByRole('link', {
      name: '영상 템플릿',
    }),
  ).toHaveAttribute('aria-current', 'page')
  expect(backHref()).toBeUndefined()
  await userEvent.click(await screen.findByRole('link', { name: '새 템플릿' }))
  await screen.findByRole('heading', { name: '새 영상 템플릿', level: 1 })
  // The wizard's address carries no channel, and its way back is the video template list.
  const address = view.router.state.location.href
  expect(address).toBe('/video-templates/new')
  view.unmount()
  sessionStorage.clear()
  const reopened = renderAppAt(address, { transport: view.transport })
  await screen.findByRole('heading', { name: '새 영상 템플릿', level: 1 })
  await userEvent.click(await frameReturn('영상 템플릿'))
  // Back on a section list page: the section row marks it and there is no way back further.
  await waitFor(() => expect(reopened.router.state.location.pathname).toBe('/video-templates'))
  expect(backHref()).toBeUndefined()
  expect(paidActions(calls)).toEqual([])
})

it('keeps a directly opened Instagram project channel when visiting shared video guidelines', async () => {
  const calls: string[] = []
  const view = renderAppAt('/clips/owned', {
    user: { id: 'alice' },
    calls,
    clips: {
      projects: [
        {
          id: 'owned',
          title: '체험',
          videoTemplateId: '',
          ratio: 'vertical',
          targetDurationMs: 15000,
          disclosure: 'ad',
        },
      ],
    },
  })
  await screen.findByRole('link', { name: '영상으로 돌아가기' })
  await act(() => view.router.navigate({ to: '/video-guidelines' }))
  await screen.findByRole('heading', { name: '영상 지침', level: 1 })
  expect(backHref()).toBeUndefined()
  expect(paidActions(calls)).toEqual([])
})

it.each([
  ['/video-templates', '영상 템플릿'],
  ['/video-guidelines', '영상 지침'],
])('opens %s as a page of 영상 with no way back', async (path, heading) => {
  const calls: string[] = []
  renderAppAt(path, { user: { id: 'alice' }, calls })
  await screen.findByRole('heading', { name: heading, level: 1 })
  expect(backHref()).toBeUndefined()
  const nav = screen.getByRole('navigation', { name: '주요' })
  expect(within(nav).getByRole('link', { name: '영상' })).toHaveAttribute('aria-current', 'page')
  expect(paidActions(calls)).toEqual([])
})

// Guide: the kit's screens hang off 홈, which draws them all; each lights 홈 and leads back to it.
it.each([
  ['/templates', '템플릿'],
  ['/voices', '말투'],
  ['/memories', '기억'],
  ['/guidelines', '지침'],
] as const)('places %s under 홈 with one way back to it', async (path, heading) => {
  const view = renderAppAt(path, { user: { id: 'alice' } })
  await screen.findByRole('heading', { name: heading, level: 1 })
  expect(screen.queryByRole('navigation', { name: '나누어 보기' })).toBeNull()
  expect(
    within(screen.getByRole('navigation', { name: '주요' })).getByRole('link', { name: '홈' }),
  ).toHaveAttribute('aria-current', 'page')
  // The ← starts the title's own row rather than standing on a row above it.
  const back = titleReturn('홈')
  expect(back).toHaveAttribute('href', '/')
  expect(back.parentElement?.nextElementSibling).toContainElement(
    screen.getByRole('heading', { name: heading, level: 1 }),
  )
  await userEvent.click(back)
  await waitFor(() => expect(view.router.state.location.pathname).toBe('/'))
})

it('returns a voice page opened from the 말투 screen to that screen', async () => {
  const view = renderAppAt('/voices', { user: { id: 'alice' } })
  await screen.findByRole('heading', { name: '말투', level: 1 })
  await act(() =>
    view.router.navigate({ to: '/voices/$voiceId', params: { voiceId: 'voice-default' } }),
  )
  await waitFor(() => expect(view.router.state.location.pathname).toBe('/voices/voice-default'))
  // The voice screen's frame draws the one way back, beside the voice's name.
  expect(await frameReturn('말투')).toHaveAttribute('href', '/voices')
  expect(screen.queryByRole('navigation', { name: '나누어 보기' })).toBeNull()
  expect(
    within(screen.getByRole('navigation', { name: '주요' })).getByRole('link', {
      name: '홈',
    }),
  ).toHaveAttribute('aria-current', 'page')
})

// An unmade voice's `/voices/<id>` redirects to its 학습 데이터 screen (VOICE-10), so the list
// the owner left must survive that hop: the ← names 말투 and the list's scroll position returns.
it('returns an unmade voice opened from the 말투 list to that list at its scroll position', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(window, 'scrollY', 'get').mockReturnValue(360)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2400)
  const view = renderAppAt('/voices', {
    user: { id: 'alice' },
    voice: { voices: [{ id: 'voice-default', name: '기본 말투', made: false }] },
  })
  await screen.findByRole('heading', { name: '말투', level: 1 })
  await act(() =>
    view.router.navigate({ to: '/voices/$voiceId', params: { voiceId: 'voice-default' } }),
  )
  await waitFor(() =>
    expect(view.router.state.location.pathname).toBe('/voices/voice-default/materials'),
  )
  const back = await frameReturn('말투')
  expect(back).toHaveAttribute('href', '/voices')
  expect(readNavigationEntry('alice', view.router.state.location.href)).toMatchObject({
    path: '/voices',
    scrollY: 360,
  })
  scroll.mockClear()
  await userEvent.click(back)
  await waitFor(() => expect(view.router.state.location.pathname).toBe('/voices'))
  await waitFor(() => expect(scroll).toHaveBeenCalledWith(0, 360))
})

// THEME-58: a voice's screens opened from a post return to that post, `new` meaning the draft not
// yet saved, and the post rides through the tab row and the unmade voice's redirect.
it.each([
  ['saved', '/posts/saved'],
  ['new', '/posts/new'],
])('returns a voice opened from post=%s to that post through its tabs', async (post, href) => {
  const view = renderAppAt(`/voices/voice-default/materials?post=${post}`, {
    user: { id: 'alice' },
    posts: { posts: [{ slug: 'saved', title: '내 글' }] },
  })
  expect(await frameReturn('글 작성')).toHaveAttribute('href', href)
  await userEvent.click(await screen.findByRole('link', { name: '말투 분석' }))
  await waitFor(() => expect(view.router.state.location.pathname).toBe('/voices/voice-default'))
  expect(view.router.state.location.search).toEqual({ post })
  expect(await frameReturn('글 작성')).toHaveAttribute('href', href)
})

it('keeps the post through the redirect of an unmade voice', async () => {
  const view = renderAppAt('/voices/voice-half?post=saved', {
    user: { id: 'alice' },
    posts: { posts: [{ slug: 'saved', title: '내 글' }] },
    voice: { voices: [{ id: 'voice-half', name: '반쯤 만든 말투', made: false }] },
  })
  await waitFor(() =>
    expect(view.router.state.location.pathname).toBe('/voices/voice-half/materials'),
  )
  expect(view.router.state.location.search).toEqual({ post: 'saved' })
  expect(await frameReturn('글 작성')).toHaveAttribute('href', '/posts/saved')
})

// THEME-58: a voice names a post only when that post is the owner's; a deleted or another owner's
// post answers the read with a failure, and `new` names no stored post so nothing is read for it.
it('offers the post a voice was opened from only once it is read as the owners own', async () => {
  const calls: string[] = []
  renderAppAt('/voices/voice-default/materials?post=gone', {
    user: { id: 'alice' },
    calls,
    posts: { posts: [{ slug: 'saved', title: '내 글' }] },
  })
  // The same address with no post: the voice's own screen is the way back.
  expect(await frameReturn('말투 설정')).toHaveAttribute('href', '/voices/voice-default')
  await waitFor(() => expect(calls).toContain('GetPost'))
  expect(screen.queryByRole('link', { name: '글 작성' })).toBeNull()
})

it('reads no post for a voice opened from a draft not yet saved', async () => {
  const calls: string[] = []
  renderAppAt('/voices/voice-default/materials?post=new', {
    user: { id: 'alice' },
    calls,
  })
  expect(await frameReturn('글 작성')).toHaveAttribute('href', '/posts/new')
  expect(calls).not.toContain('GetPost')
})

it('drops the post a voice was opened from once a refetch of it fails over a cached read', async () => {
  const foreign: string[] = []
  const view = renderAppAt('/voices/voice-default/materials?post=saved', {
    user: { id: 'alice' },
    posts: { posts: [{ slug: 'saved', title: '내 글' }], foreign },
  })
  expect(await frameReturn('글 작성')).toHaveAttribute('href', '/posts/saved')
  // The post is gone from the owner's reach (deleted, say); the cached copy is still held.
  foreign.push('saved')
  await act(() => view.queryClient.invalidateQueries())
  await waitFor(() => expect(screen.queryByRole('link', { name: '글 작성' })).toBeNull())
  expect(await frameReturn('말투 설정')).toHaveAttribute('href', '/voices/voice-default')
})

// Pins the composition of the two return rules (THEME-58): an unmade voice whose post is not the owner's returns to the 말투 list.
it('returns an unmade voice to the 말투 list when the post it was opened from is not the owners', async () => {
  const calls: string[] = []
  renderAppAt('/voices/voice-half/materials?post=gone', {
    user: { id: 'alice' },
    calls,
    posts: { posts: [{ slug: 'saved', title: '내 글' }] },
    voice: { voices: [{ id: 'voice-half', name: '반쯤 만든 말투', made: false }] },
  })
  await waitFor(() => expect(calls).toContain('GetPost'))
  expect(screen.queryByRole('link', { name: '글 작성' })).toBeNull()
  expect(await frameReturn('말투')).toHaveAttribute('href', '/voices')
})
