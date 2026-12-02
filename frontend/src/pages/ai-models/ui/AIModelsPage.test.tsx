import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { initializeI18n } from '@/app/providers/i18n'
import {
  BlockType,
  ExperimentSource,
  PostCreditsBasis,
  ProtoPlan,
  Stage,
  WritingTestCandidateStatus,
  WritingTestFactor,
  WritingTestStage,
  WritingTestStatus,
  contentLanguageToProto,
} from '@/shared/api'
import { renderAppAt } from '@/test/app'
import type { FakeExperimentsOptions } from '@/test/experiments'
import { paidActions, renderLegacyModelRoute } from '@/test/legacy-model-routes'

beforeEach(() => sessionStorage.clear())

afterEach(() => initializeI18n('ko'))

/** Guide: each stage is a row whose 바꾸기 opens a picker sheet of radio cards; a tap saves. */
async function pick(user: ReturnType<typeof userEvent.setup>, stage: string, model: RegExp) {
  await user.click(screen.getByRole('button', { name: `바꾸기 · ${stage}` }))
  const sheet = within(await screen.findByRole('dialog', { name: `${stage} AI 고르기` }))
  await user.click(await sheet.findByRole('radio', { name: model }))
  return sheet
}

/** MODEL-71: the 추천 조합 open in one sheet from 추천으로 적용 beside 지금 쓰는 AI. */
async function openRecommendations(user: ReturnType<typeof userEvent.setup>) {
  const main = within(await screen.findByRole('main'))
  const inUse = within(main.getByRole('region', { name: '지금 쓰는 AI' }))
  await user.click(inUse.getByRole('button', { name: '추천으로 적용' }))
  return within(await screen.findByRole('dialog', { name: '추천 조합' }))
}

const destinations = [
  ['/ai-models', '/ai-models', 'AI 모델', 'AI models'],
  ['/ai-models/compare', '/tests', '글쓰기 테스트', 'Writing tests'],
  ['/ai-models/experiments', '/tests/history', '지난 비교', 'Past comparisons'],
  ['/ai-models/leaderboard', '/tests/history', '지난 비교', 'Past comparisons'],
] as const

it.each(['ko', 'en'] as const)(
  'keeps model settings separate and resolves retired entries into canonical tests without paid work in %s',
  async (locale) => {
    initializeI18n(locale)
    const { router, procedures } = renderLegacyModelRoute('/ai-models', {
      user: { id: 'alice', plan: ProtoPlan.FREE },
    })
    const main = within(await screen.findByRole('main'))
    // Four plain stage rows — 글 쓰기 · 사진 보기 · 말투 분석 · 썸네일 — each with its own 바꾸기.
    expect(
      main.getAllByRole('button', { name: locale === 'ko' ? /^바꾸기 · / : /^Change · / }),
    ).toHaveLength(4)
    expect(
      main.getByRole('button', {
        name: locale === 'ko' ? '바꾸기 · 썸네일' : 'Change · Thumbnail',
      }),
    ).toBeVisible()
    expect(
      main.getByRole('button', {
        name: locale === 'ko' ? '바꾸기 · 말투 분석' : 'Change · Learning your style',
      }),
    ).toBeVisible()
    // The 추천 조합 wait behind 추천으로 적용, in a sheet; none is listed at the page's foot.
    expect(
      main.queryByRole('heading', { name: locale === 'ko' ? '추천 조합' : 'Recommended sets' }),
    ).toBeNull()
    // 비교 lists the latest comparisons: a read, never a start.
    await waitFor(() => expect(procedures).toContain('ListWritingTests'))
    for (const [oldPath, canonical, ko, en] of destinations) {
      await act(() => router.navigate({ to: oldPath }))
      await waitFor(() => expect(router.state.location.pathname).toBe(canonical))
      await screen.findByRole('heading', { level: 1, name: locale === 'ko' ? ko : en })
      expect(
        screen.queryByRole('button', { name: locale === 'ko' ? '비교 시작' : 'Start comparison' }),
      ).toBeNull()
      expect(
        screen.queryByRole('button', {
          name: locale === 'ko' ? '추천으로 적용' : 'Apply a recommendation',
        }) !== null,
      ).toBe(canonical === '/ai-models')
    }
    expect(
      paidActions(procedures).filter((name) => name !== 'InitializeDefaultSelections'),
    ).toEqual([])
  },
)

it('saves an active model only after a model change, separately from comparison candidates', async () => {
  const user = userEvent.setup()
  const calls: string[] = []
  renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      calls,
      models: [
        {
          providerId: 'openrouter',
          modelId: 'vision-default',
          label: 'Recommended Vision',
          vision: true,
        },
        { providerId: 'openrouter', modelId: 'vision', label: 'Vision', vision: true },
      ],
    },
  })
  const main = within(await screen.findByRole('main'))
  const observeRow = () =>
    within(main.getByRole('button', { name: '바꾸기 · 사진 보기' }).parentElement!)
  await waitFor(() => expect(observeRow().getByText('Recommended Vision')).toBeInTheDocument())
  expect(calls).not.toContain('SaveSelection')
  const sheet = await pick(user, '사진 보기', /^(?!.*Recommended).*Vision/)
  await waitFor(() => expect(calls).toContain('SaveSelection'))
  expect(calls.filter((call) => call === 'SaveSelection')).toHaveLength(1)
  await waitFor(() =>
    expect(sheet.getByRole('radio', { name: /^(?!.*Recommended).*Vision/ })).toHaveAttribute(
      'aria-checked',
      'true',
    ),
  )
  await user.click(sheet.getByRole('button', { name: '완료' }))
  await waitFor(() => expect(observeRow().getByText('Vision')).toBeInTheDocument())
  expect(calls).not.toContain('SaveComparisonPair')
  expect(main.queryByRole('button', { name: '비교 시작' })).not.toBeInTheDocument()
})

// MODEL-44 →THEME-81: the tab opens on its large title, one line and its picture with no 새 비교
// menu; 지금 쓰는 AI comes first, its 글 쓰기 and 사진 보기 rows each starting their comparison
// from 모델 비교; AI 고르기 holds 모두 보기 and, before the first comparison, the empty state.
it('opens on its picture header and the AI in use, each comparison started from its stage row', async () => {
  const user = userEvent.setup()
  const calls: string[] = []
  const { router } = renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      calls,
      models: [
        { providerId: 'openrouter', modelId: 'a', label: 'Model A', vision: true },
        { providerId: 'openrouter', modelId: 'b', label: 'Model B', vision: true },
        { providerId: 'openrouter', modelId: 'legacy-c', label: 'Retained C', vision: true },
      ],
      comparisonPairs: [
        {
          stage: Stage.WRITE,
          candidateA: { providerId: 'openrouter', modelId: 'a' },
          candidateB: { providerId: 'openrouter', modelId: 'b' },
          extraCandidates: [{ providerId: 'openrouter', modelId: 'legacy-c' }],
        },
      ],
    },
  })
  const main = within(await screen.findByRole('main'))
  const header = within(main.getByRole('banner'))
  expect(header.getByRole('heading', { level: 1, name: 'AI 모델' })).toBeVisible()
  expect(
    header.getByText('지금 쓰는 AI를 확인하고, 두 AI를 겨루게 해 더 나은 AI를 골라요'),
  ).toBeVisible()
  // The tournament picture is decorative.
  const picture = main.getByRole('banner').querySelector('img')!
  expect(picture).toHaveAttribute('alt', '')
  expect(picture).toHaveAttribute('aria-hidden', 'true')
  expect(picture.getAttribute('src')).toMatch(/tournament/)
  const inUse = main.getByRole('region', { name: '지금 쓰는 AI' })
  const compareRegion = main.getByRole('region', { name: 'AI 고르기' })
  // The AI in use leads; the comparisons follow it.
  expect(
    inUse.compareDocumentPosition(compareRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  const compare = within(compareRegion)
  expect(compare.getByRole('link', { name: '모두 보기' })).toHaveAttribute(
    'href',
    '/tests/history?entry=%2Fai-models',
  )
  expect(await compare.findByText(/아직 비교가 없어요/)).toBeVisible()
  // The two cards and their help line are gone; the one menu is the way in.
  expect(main.queryByRole('link', { name: '비교하기' })).toBeNull()
  expect(main.queryByText(/비교를 열거나/)).toBeNull()
  expect(main.queryByRole('button', { name: '새 비교' })).toBeNull()
  expect(main.queryByRole('button', { name: '모델 비교 · 말투 분석' })).toBeNull()
  await user.click(main.getByRole('button', { name: '모델 비교 · 사진 보기' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/tests/photos'))
  expect(router.state.location.search).toMatchObject({ count: 2, entry: '/ai-models' })
  await act(() => router.history.back())
  const back = within(await screen.findByRole('main'))
  await user.click(await back.findByRole('button', { name: '모델 비교 · 글 쓰기' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/tests'))
  expect(router.state.location.search).toMatchObject({
    factor: 'model',
    stage: 'write',
    count: 2,
    entry: '/ai-models',
  })
  await act(() => router.history.back())
  const page = within(await screen.findByRole('main'))
  // The default candidates are a setting of their own, outside the comparisons.
  await page.findByRole('region', { name: 'AI 고르기' })
  expect(page.getAllByRole('button', { name: /^바꾸기 · / })).toHaveLength(4)
  await user.click(page.getByRole('button', { name: '두 모델 테스트의 기본 후보 (선택)' }))
  const pair = within(await page.findByRole('region', { name: '글 작성 두 모델 후보' }))
  await waitFor(() =>
    expect(pair.getByRole('combobox', { name: /^후보 A(?:\s|$)/ })).toHaveTextContent('Model A'),
  )
  expect(pair.getByRole('combobox', { name: /^후보 B(?:\s|$)/ })).toHaveTextContent('Model B')
  expect(page.queryByRole('combobox', { name: '후보 C' })).toBeNull()
  expect(page.queryByRole('link', { name: /리더보드/ })).toBeNull()
  expect(calls.filter((name) => /^(Save|Start|Estimate|Adopt|Apply)/.test(name))).toEqual([])
})

/** A comparison as the list returns it: a finished one revealed with its champion, a waiting
 *  one still blind with its match undecided. */
function wireComparison(id: string, createdAt: string, status: WritingTestStatus) {
  const done = status === WritingTestStatus.COMPLETED
  return {
    id,
    revision: 1,
    factor: WritingTestFactor.MODEL,
    modelStage: WritingTestStage.WRITE,
    count: 2,
    status,
    targetLanguage: contentLanguageToProto('ko'),
    createdAt,
    candidates: ['left', 'right'].map((side) => ({
      id: `${id}-${side}`,
      status: WritingTestCandidateStatus.SUCCEEDED,
      output: { title: id, blocks: [{ type: BlockType.TEXT, content: 'Stored post' }] },
      ...(done && {
        identity: {
          label: `${id} ${side}`,
          source: {
            source: {
              case: 'model' as const,
              value: { providerId: 'provider', modelId: `${id}-${side}` },
            },
          },
        },
      }),
    })),
    matches: [
      {
        id: `${id}-match`,
        round: 1,
        index: 0,
        leftCandidateId: `${id}-left`,
        rightCandidateId: `${id}-right`,
        winnerCandidateId: done ? `${id}-left` : '',
      },
    ],
    winnerCandidateId: done ? `${id}-left` : '',
    revealed: done,
  }
}

// MODEL-44 →THEME-83: 비교 is the latest five comparisons, newest first, each one work row that
// opens its test with this tab as its return — a waiting comparison is one tap away.
it('lists the latest five comparisons as one link each, opening the test with this tab as its return', async () => {
  const calls: string[] = []
  const pageSizes: number[] = []
  const tests = [1, 2, 3, 4, 5, 6, 7].map((day) =>
    wireComparison(
      `test-${day}`,
      `2026-11-0${day}T09:00:00Z`,
      day === 7 ? WritingTestStatus.REVIEW : WritingTestStatus.COMPLETED,
    ),
  )
  const { router } = renderAppAt('/ai-models', {
    user: { id: 'alice' },
    calls,
    writingTests: { tests, pageSizes },
  })
  const main = within(await screen.findByRole('main'))
  const list = within(await main.findByRole('list', { name: 'AI 고르기' }))
  const links = list.getAllByRole('link')
  expect(links).toHaveLength(5)
  expect(pageSizes).toContain(5)
  // Newest first; the two oldest are in 지난 비교.
  const ids = links.map((link) => new URL(link.getAttribute('href')!, 'http://localhost'))
  expect(ids.map((url) => url.pathname)).toEqual([
    '/tests/test-7',
    '/tests/test-6',
    '/tests/test-5',
    '/tests/test-4',
    '/tests/test-3',
  ])
  ids.forEach((url) => expect(url.searchParams.get('entry')).toBe('/ai-models'))
  // The waiting comparison says so on its row.
  expect(within(list.getAllByRole('listitem')[0]).getByText('고를 차례')).toBeVisible()
  expect(main.queryByText(/아직 비교가 없어요/)).toBeNull()
  // Opening the tab is a read only.
  expect(calls.filter((name) => /^(Save|Start|Estimate|Adopt|Apply|Decide)/.test(name))).toEqual([])
  expect(router.state.location.pathname).toBe('/ai-models')
})

// MODEL-96 →MODEL-57: the picker opens on the grade order — 무료, then 가성비 up to 최고, the
// unclassified last, the catalog's order inside a grade — with none of the named lenses on; 품질
// 먼저 reorders only once the owner picks it.
it('opens the stage picker free first and applies 품질 먼저 only when picked', async () => {
  const user = userEvent.setup()
  const graded = (modelId: string, level?: 'free' | 'value' | 'balanced' | 'premium' | 'top') => ({
    providerId: 'openrouter',
    modelId,
    label: modelId,
    levels: level ? { [Stage.WRITE]: level } : {},
  })
  renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      models: [
        graded('Top', 'top'),
        graded('Plain'),
        graded('Balanced', 'balanced'),
        graded('Value One', 'value'),
        graded('Free', 'free'),
        graded('Value Two', 'value'),
      ],
    },
  })
  const main = within(await screen.findByRole('main'))
  await waitFor(() => expect(main.getByRole('button', { name: '바꾸기 · 글 쓰기' })).toBeEnabled())
  await user.click(main.getByRole('button', { name: '바꾸기 · 글 쓰기' }))
  const sheet = within(await screen.findByRole('dialog', { name: '글 쓰기 AI 고르기' }))
  const order = () =>
    sheet
      .getAllByRole('radio')
      .map(
        (radio) => radio.textContent?.match(/(Free|Value One|Value Two|Balanced|Top|Plain)/)?.[0],
      )
  const headings = () =>
    sheet.queryAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
  await waitFor(() =>
    expect(order()).toEqual(['Free', 'Value One', 'Value Two', 'Balanced', 'Top', 'Plain']),
  )
  // Compact rows under one heading per grade (MODEL-96 →MODEL-98).
  expect(headings()).toEqual(['무료', '가성비', '밸런스', '최고', '등급 미정'])
  for (const lens of ['품질 먼저', '균형', '가격 먼저'])
    expect(sheet.getByRole('tab', { name: lens })).toHaveAttribute('aria-selected', 'false')
  await user.click(sheet.getByRole('tab', { name: '품질 먼저' }))
  expect(sheet.getByRole('tab', { name: '품질 먼저' })).toHaveAttribute('aria-selected', 'true')
  expect(order()).toEqual(['Top', 'Balanced', 'Value One', 'Value Two', 'Free', 'Plain'])
  expect(headings()).toEqual(['최고', '밸런스', '가성비', '무료', '등급 미정'])
  // 균형 puts the lower of two equally near grades first, so each grade keeps one heading.
  await user.click(sheet.getByRole('tab', { name: '균형' }))
  expect(order()).toEqual(['Balanced', 'Value One', 'Value Two', 'Free', 'Top', 'Plain'])
  expect(headings()).toEqual(['밸런스', '가성비', '무료', '최고', '등급 미정'])
  // 가격 먼저 mixes the grades: no headings, and each row names its own grade.
  await user.click(sheet.getByRole('tab', { name: '가격 먼저' }))
  expect(headings()).toEqual([])
  expect(sheet.getByRole('radio', { name: /Value One/ })).toHaveAccessibleName(
    /^Value One 가성비 · /,
  )
  expect(sheet.getByRole('radio', { name: /Free/ })).toHaveAccessibleName(/^Free 무료 · /)
})

// MODEL-24: a failed catalog read is a failure with a retry, never 고르지 않음 — that would read
// as the saved choice being gone.
it('shows a failed catalog read as a failure with a retry', async () => {
  const user = userEvent.setup()
  const calls: string[] = []
  renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      calls,
      listFails: true,
      models: [{ providerId: 'openrouter', modelId: 'pen', label: 'Pen' }],
      selections: [{ stage: Stage.WRITE, providerId: 'openrouter', modelId: 'pen' }],
    },
  })
  const main = within(await screen.findByRole('main'))
  // Four rows, 썸네일 beside the three stages: each reads its own stage from the same catalog.
  await waitFor(() => expect(main.getAllByText('쓰는 AI를 못 불러왔어요.')).toHaveLength(4))
  expect(main.queryByText('고르지 않음')).not.toBeInTheDocument()
  expect(main.queryByRole('button', { name: '바꾸기 · 글 쓰기' })).not.toBeInTheDocument()
  const reads = () => calls.filter((call) => call === 'ListModels').length
  const before = reads()
  await user.click(main.getByRole('button', { name: '다시 시도 · 글 쓰기' }))
  await waitFor(() => expect(reads()).toBeGreaterThan(before))
  expect(main.getAllByText('쓰는 AI를 못 불러왔어요.')).toHaveLength(4)
  expect(calls).not.toContain('SaveSelection')
})

// QUOTA-66, MODEL-27: the chosen model's row and its picker card never show a supplier price.
it('describes a chosen model without any price', async () => {
  const user = userEvent.setup()
  renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      models: [{ providerId: 'openrouter', modelId: 'vision', label: 'Vision', vision: true }],
    },
  })
  const main = within(await screen.findByRole('main'))
  await waitFor(() =>
    expect(
      within(main.getByRole('button', { name: '바꾸기 · 사진 보기' }).parentElement!).getByText(
        'Vision',
      ),
    ).toBeInTheDocument(),
  )
  expect(main.queryByText(/\$|1M 토큰|가격 미확인/)).not.toBeInTheDocument()
  await user.click(main.getByRole('button', { name: '바꾸기 · 사진 보기' }))
  const sheet = await screen.findByRole('dialog', { name: '사진 보기 AI 고르기' })
  expect(await within(sheet).findByRole('radio', { name: /Vision/ })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  expect(within(sheet).queryByText(/\$|1M 토큰|가격 미확인/)).not.toBeInTheDocument()
})

// QUOTA-64: under each stage the chosen model says what one post costs that stage in credits,
// and the page prices the saved pair and how many posts the balance covers.
it('shows per-post credits for the chosen model and the saved pair', async () => {
  const user = userEvent.setup()
  renderAppAt('/ai-models', {
    user: { id: 'alice', plan: ProtoPlan.BASIC },
    plans: { plan: ProtoPlan.BASIC, balance: { credits: 90, unlimited: false } },
    providers: {
      models: [
        {
          providerId: 'openrouter',
          modelId: 'eyes',
          label: 'Eyes',
          vision: true,
          postCredits: [
            { stage: Stage.OBSERVE, credits: 20, basis: PostCreditsBasis.RECENT_USAGE },
          ],
        },
        {
          providerId: 'openrouter',
          modelId: 'pen',
          label: 'Pen',
          postCredits: [{ stage: Stage.WRITE, credits: 10, basis: PostCreditsBasis.ESTIMATE }],
        },
      ],
      selections: [{ stage: Stage.OBSERVE, providerId: 'openrouter', modelId: 'eyes' }],
    },
  })
  const main = within(await screen.findByRole('main'))
  expect(await main.findByText('최근 사용량 기준 글 1개당 약 20크레딧')).toBeInTheDocument()
  // With no write model yet there is no post to price.
  expect(main.queryByText(/남은 크레딧으로/)).not.toBeInTheDocument()
  const sheet = await pick(user, '글 쓰기', /Pen/)
  // The picker card names what one post costs, in credits.
  expect(sheet.getByRole('radio', { name: /Pen/ })).toHaveTextContent('예상 글 1개당 약 10크레딧')
  await user.click(sheet.getByRole('button', { name: '완료' }))
  expect(await main.findByText('예상 글 1개당 약 10크레딧')).toBeInTheDocument()
  expect(await main.findByText('남은 크레딧으로 약 3편 쓸 수 있어요')).toBeInTheDocument()
  expect(main.getByText(/예상 글 1개당 약 30크레딧/)).toBeInTheDocument()
})

// The operator is exempt from credits, so the page names what a post costs everyone else and
// counts no posts against a balance it never spends.
it('shows the operator the per-post figure without a posts count', async () => {
  renderAppAt('/ai-models', {
    user: { id: 'root', plan: ProtoPlan.MASTER },
    plans: { plan: ProtoPlan.MASTER, balance: { credits: 0, unlimited: true } },
    providers: {
      models: [
        {
          providerId: 'openrouter',
          modelId: 'pen',
          label: 'Pen',
          postCredits: [{ stage: Stage.WRITE, credits: 10, basis: PostCreditsBasis.RECENT_USAGE }],
        },
      ],
      selections: [{ stage: Stage.WRITE, providerId: 'openrouter', modelId: 'pen' }],
    },
  })
  const main = within(await screen.findByRole('main'))
  // The 글 쓰기 row and the page's estimate both name the per-post figure.
  expect(await main.findAllByText('최근 사용량 기준 글 1개당 약 10크레딧')).not.toHaveLength(0)
  expect(main.queryByText(/남은 크레딧으로/)).not.toBeInTheDocument()
})

it('preserves stage/source in canonical history, browser Back and retained paid detail without a new comparison', async () => {
  const reads: NonNullable<FakeExperimentsOptions['reads']> = []
  const { router, procedures } = renderLegacyModelRoute(
    '/ai-models/experiments?stage=write&source=first-post',
    {
      user: { id: 'alice' },
      experiments: {
        reads,
        history: [{ id: 'writing-1', stage: Stage.WRITE, postSlug: 'first-post' }],
      },
    },
  )
  await screen.findByRole('heading', { level: 1, name: '지난 비교' })
  expect(router.state.location.pathname).toBe('/tests/history')
  expect(router.state.location.search).toMatchObject({ stage: 'write', source: 'first-post' })
  const legacy = within(await screen.findByRole('list', { name: '이전 기록' }))
  const href = (await legacy.findByRole('link', { name: '계속 보기' })).getAttribute('href')!
  const url = new URL(href, 'http://localhost')
  expect(url.pathname).toBe('/tests/records/writing-1')
  expect(url.searchParams.get('entry')).toBe('/tests/history?stage=write&source=first-post')
  await act(() => router.navigate({ href }))
  expect(
    await within(screen.getByRole('main')).findByRole('link', { name: '지난 비교' }),
  ).toHaveAttribute('href', '/tests/history?stage=write&source=first-post')
  await act(() => router.history.back())
  await screen.findByRole('heading', { level: 1, name: '지난 비교' })
  expect(router.state.location.search).toMatchObject({ stage: 'write', source: 'first-post' })
  expect(reads).toContainEqual(
    expect.objectContaining({ kind: 'history', stage: Stage.WRITE, source: ExperimentSource.POST }),
  )
  expect(paidActions(procedures)).toEqual([])
})

it.each([
  '/ai-models/experiments?stage=invalid',
  '/ai-models/leaderboard?stage=invalid',
  '/ai-models/experiments?stage=analyze',
  '/ai-models/leaderboard?stage=analyze',
])(
  'drops unsupported history stages at %s without querying the retired analysis comparison',
  async (path) => {
    const reads: NonNullable<FakeExperimentsOptions['reads']> = []
    const { router, procedures } = renderLegacyModelRoute(path, {
      user: { id: 'alice' },
      experiments: { reads },
    })
    await screen.findByRole('heading', { level: 1, name: '지난 비교' })
    expect(router.state.location.pathname).toBe('/tests/history')
    expect(router.state.location.search.stage).toBeUndefined()
    await waitFor(() =>
      expect(reads).toContainEqual(
        expect.objectContaining({ kind: 'history', stage: Stage.UNSPECIFIED }),
      ),
    )
    expect(reads.map((read) => read.stage)).not.toContain(Stage.ANALYZE)
    expect(procedures).not.toContain('GetLeaderboard')
    expect(paidActions(procedures)).toEqual([])
  },
)

it.each(['/ai-models/experiments', '/ai-models/leaderboard'])(
  'keeps loading and failed paid reads distinct from empty canonical history at %s',
  async (path) => {
    let release!: () => void
    const readGate = new Promise<void>((resolve) => {
      release = resolve
    })
    const { procedures } = renderLegacyModelRoute(
      path,
      {
        user: { id: 'alice' },
        experiments: { readGate, listFails: true },
      },
      { readGate, listFails: true },
    )
    expect(await screen.findAllByRole('status')).not.toHaveLength(0)
    await waitFor(() =>
      expect(
        screen
          .getAllByRole('status')
          .some((node) => node.textContent?.includes('내용을 확인하고 있어요')),
      ).toBe(true),
    )
    expect(screen.queryByText('아직 테스트 기록이 없어요.')).toBeNull()
    await act(async () => release())
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2))
    screen
      .getAllByRole('alert')
      .forEach((node) => expect(node).toHaveTextContent('요청을 완료하지 못했어요'))
    expect(screen.queryByText('아직 테스트 기록이 없어요.')).toBeNull()
    expect(screen.queryByRole('button', { name: '현재 결과 확인' })).toBeNull()
    expect(paidActions(procedures)).toEqual([])
  },
)

it.each(destinations)(
  'guards direct access to %s before canonical data or paid work is requested',
  async (path) => {
    const { router, procedures } = renderLegacyModelRoute(path)
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    const redirect = new URL(String(router.state.location.search.redirect), 'http://localhost')
    expect(redirect.pathname).toBe(path)
    expect(procedures).not.toContain('ListWritingTests')
    expect(procedures).not.toContain('ListExperiments')
    expect(paidActions(procedures)).toEqual([])
  },
)

it('filters legacy voice and post sources in canonical history, keeping owner reads and browser Back', async () => {
  const reads: NonNullable<FakeExperimentsOptions['reads']> = []
  const { router, procedures } = renderLegacyModelRoute(
    '/ai-models/experiments?stage=voice&voiceId=voice-default',
    {
      user: { id: 'alice' },
      experiments: {
        reads,
        history: [
          { id: 'writing-1', stage: Stage.WRITE, postSlug: 'first-post' },
          {
            id: 'reflection-1',
            stage: Stage.WRITE,
            voiceId: 'voice-default',
            source: ExperimentSource.VOICE,
          },
        ],
      },
    },
  )
  await screen.findByRole('heading', { level: 1, name: '지난 비교' })
  const legacy = within(await screen.findByRole('list', { name: '이전 기록' }))
  await waitFor(() => expect(legacy.getAllByRole('link', { name: '계속 보기' })).toHaveLength(1))
  expect(legacy.getByRole('link', { name: '계속 보기' })).toHaveAttribute(
    'href',
    expect.stringContaining('/reflection-1?entry='),
  )
  expect(reads).toContainEqual(
    expect.objectContaining({
      kind: 'history',
      stage: Stage.WRITE,
      source: ExperimentSource.VOICE,
    }),
  )
  await act(() =>
    router.navigate({ to: '/tests/history', search: { stage: 'write', source: 'first-post' } }),
  )
  await waitFor(() =>
    expect(
      within(screen.getByRole('list', { name: '이전 기록' })).getByRole('link', {
        name: '계속 보기',
      }),
    ).toHaveAttribute('href', expect.stringContaining('/writing-1?entry=')),
  )
  expect(reads).toContainEqual(
    expect.objectContaining({ kind: 'history', stage: Stage.WRITE, source: ExperimentSource.POST }),
  )
  await act(() => router.history.back())
  await waitFor(() =>
    expect(router.state.location.search).toMatchObject({
      stage: 'voice',
      voiceId: 'voice-default',
    }),
  )
  await waitFor(() =>
    expect(
      within(screen.getByRole('list', { name: '이전 기록' })).getByRole('link', {
        name: '계속 보기',
      }),
    ).toHaveAttribute('href', expect.stringContaining('/reflection-1?entry=')),
  )
  expect(paidActions(procedures)).toEqual([])
})

it('keeps a voice-context leaderboard alias in voice-filtered paid history rather than requesting ranks', async () => {
  const reads: NonNullable<FakeExperimentsOptions['reads']> = []
  const { router, procedures } = renderLegacyModelRoute('/ai-models/leaderboard?stage=voice', {
    user: { id: 'alice' },
    experiments: { reads },
  })
  await screen.findByRole('heading', { level: 1, name: '지난 비교' })
  expect(router.state.location.search.stage).toBe('voice')
  await waitFor(() =>
    expect(reads).toContainEqual(
      expect.objectContaining({
        kind: 'history',
        stage: Stage.WRITE,
        source: ExperimentSource.VOICE,
      }),
    ),
  )
  expect(procedures).not.toContain('GetLeaderboard')
  expect(screen.queryByRole('tab', { name: '주간' })).toBeNull()
  expect(paidActions(procedures)).toEqual([])
})

// MODEL-71: every set the operator curated is offered, in their order, each with its own apply
// control; the set id is the server's handle and is never shown.
it('offers every recommended set in the operator order', async () => {
  const user = userEvent.setup()
  renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      recommendationSets: [
        {
          id: 'set-free',
          label: 'Free start',
          selections: [
            { stage: Stage.ANALYZE, active: { providerId: 'openrouter', modelId: 'a' } },
          ],
        },
        {
          id: 'set-top',
          label: 'Best quality',
          selections: [
            { stage: Stage.ANALYZE, active: { providerId: 'openrouter', modelId: 'b' } },
          ],
        },
      ],
    },
  })
  const section = await openRecommendations(user)
  const items = await section.findAllByRole('listitem')
  // The sets live in the sheet alone; the page itself lists none.
  const main = within(screen.getByRole('main'))
  expect(main.queryByText('Free start')).not.toBeInTheDocument()
  expect(main.queryByRole('button', { name: '추천 조합 적용' })).not.toBeInTheDocument()
  expect(
    items.map((item) => within(item).getByText(/Free start|Best quality/).textContent),
  ).toEqual(['Free start', 'Best quality'])
  expect(section.getAllByRole('button', { name: '추천 조합 적용' })).toHaveLength(2)
  expect(section.queryByText('set-free')).not.toBeInTheDocument()
})

it('says there is no recommended set rather than loading forever', async () => {
  const user = userEvent.setup()
  renderAppAt('/ai-models', { user: { id: 'alice' }, providers: { recommendationSets: [] } })
  const sheet = await openRecommendations(user)
  expect(await sheet.findByText('아직 추천 조합이 없어요.')).toBeInTheDocument()
  expect(sheet.queryByText('추천 조합을 불러오는 중…')).not.toBeInTheDocument()
})

it('reports a failed recommendations read as a failure', async () => {
  const user = userEvent.setup()
  renderAppAt('/ai-models', { user: { id: 'alice' }, providers: { recommendationsFail: true } })
  const sheet = await openRecommendations(user)
  expect(await sheet.findByText('추천 조합을 불러오지 못했어요.')).toBeInTheDocument()
  expect(sheet.queryByText('아직 추천 조합이 없어요.')).not.toBeInTheDocument()
})

// THUMB-9, MODEL-96: the 썸네일 row is the thumbnail stage's own — its models, its grade and its
// per-image credits come from the catalog, and a tap saves the choice to that stage.
it('reads the thumbnail row from the thumbnail stage and saves a pick there', async () => {
  const user = userEvent.setup()
  const calls: string[] = []
  renderAppAt('/ai-models', {
    user: { id: 'alice' },
    providers: {
      calls,
      models: [
        {
          providerId: 'openrouter',
          modelId: 'banana',
          label: 'Nano Banana',
          stages: [Stage.THUMBNAIL],
          levels: { [Stage.THUMBNAIL]: 'value' },
          postCredits: [{ stage: Stage.THUMBNAIL, credits: 8, basis: PostCreditsBasis.ESTIMATE }],
        },
        {
          providerId: 'openrouter',
          modelId: 'flux',
          label: 'FLUX Kontext',
          stages: [Stage.THUMBNAIL],
          levels: { [Stage.THUMBNAIL]: 'balanced' },
          postCredits: [
            { stage: Stage.THUMBNAIL, credits: 12, basis: PostCreditsBasis.RECENT_USAGE },
          ],
        },
        { providerId: 'openrouter', modelId: 'pen', label: 'Pen' },
      ],
      selections: [{ stage: Stage.THUMBNAIL, providerId: 'openrouter', modelId: 'banana' }],
    },
  })
  const main = within(await screen.findByRole('main'))
  expect(await main.findByText('Nano Banana')).toBeVisible()
  expect(main.getByText('장당 예상 8 크레딧')).toBeVisible()

  const sheet = await pick(user, '썸네일', /FLUX Kontext/)
  // Only the stage's own models are offered: a text model is not.
  expect(sheet.queryByRole('radio', { name: /Pen/ })).toBeNull()
  await waitFor(() => expect(calls).toContain('SaveSelection'))
  expect(await main.findByText('최근 사용량 기준 장당 약 12 크레딧')).toBeVisible()
})
