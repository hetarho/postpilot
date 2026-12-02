import { Code, ConnectError, type Transport } from '@connectrpc/connect'
import { describe, expect, it } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProtoGuidelineKind, ProtoGuidelineScope } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import { createFakeAuthTransport } from '@/test/session'
import { publishAuthoringDraft } from '@/test/authoring-ui'
import type { FakeGuidelineRow, FakeGuidelinesOptions } from '@/test/guidelines'

const USER = { id: 'alice' }

const GUIDELINES: FakeGuidelineRow[] = [
  // A post's 지침 lives on /guidelines and never shows here (GUIDE-2).
  { id: 'post-guideline', text: '없는 사실을 쓰지 않기' },
  { id: 'clip-global', kind: 'clip', text: '자막에 가격을 적지 않기' },
  {
    id: 'clip-scoped',
    kind: 'clip',
    text: '첫 컷은 가게 외관으로',
    templateRefs: [{ id: 'video-template-store', name: '가게 소개' }],
  },
  // Its video template was deleted: 적용 대상 없음 (GUIDE-14).
  { id: 'clip-orphan', kind: 'clip', text: '음식은 가까이', scope: 'templates', templateRefs: [] },
]

function renderVideoGuidelines(guidelines: FakeGuidelinesOptions = {}, calls: string[] = []) {
  return renderAppAt('/video-guidelines', {
    user: USER,
    calls,
    clips: {
      templates: [
        { id: 'video-template-store', name: '가게 소개', compositionBody: '<clip version="1"/>' },
        { id: 'video-template-menu', name: '메뉴 소개', compositionBody: '<clip version="1"/>' },
      ],
    },
    guidelines: { guidelines: GUIDELINES, ...guidelines },
  })
}

const section = async (name: string) => within(await screen.findByRole('region', { name }))

async function openCreateSheet(user: ReturnType<typeof userEvent.setup>) {
  // 새 지침 is one menu docked under the list (THEME-67); 직접 쓰기 is one of its two ways.
  await user.click(await screen.findByRole('button', { name: '새 지침' }))
  await user.click(await screen.findByRole('menuitem', { name: /직접 쓰기/ }))
  const dialog = within(await screen.findByRole('dialog'))
  await dialog.findByLabelText('지침')
  return dialog
}

/** The page's 기본 지침 layer: one checkbox per clip 기본 지침, named by the layer. */
const defaultChoices = async () => within(await screen.findByRole('group', { name: '기본 지침' }))

/** Every checkbox of the layer, in order, by its name and whether it is on. */
function expectChoices(
  choices: Awaited<ReturnType<typeof defaultChoices>>,
  expected: Array<[name: string, checked: boolean]>,
) {
  const boxes = choices.getAllByRole<HTMLInputElement>('checkbox')
  expect(boxes.map((box) => box.checked)).toEqual(expected.map(([, checked]) => checked))
  boxes.forEach((box, index) => expect(box).toHaveAccessibleName(expected[index][0]))
}

describe('/video-guidelines', () => {
  // GUIDE-44: the clip kind's own directory, in /guidelines' shape; reading it asks no model.
  it('lists the clip 기본 지침 as checkboxes and the owner’s 영상 지침 in one list, never a post’s', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    renderVideoGuidelines(
      {
        defaults: [{ key: 'post-default', name: '글 기본', text: '글에만' }],
        clipDefaults: [
          { key: 'clip-default', name: '과장 금지', text: '자막을 과장하지 않기' },
          { key: 'clip-off', name: '느린 컷 피하기', text: '컷을 길게 끌지 않기', enabled: false },
        ],
      },
      calls,
    )

    expect(await screen.findByRole('heading', { level: 1, name: '영상 지침' })).toBeInTheDocument()
    const list = await section('영상 지침 목록')
    // The clip 기본 지침 first, as checkboxes in product order — never a post's (GUIDE-44).
    const group = await list.findByRole('group', { name: '기본 지침' })
    expectChoices(within(group), [
      ['과장 금지', true],
      ['느린 컷 피하기', false],
    ])
    expect(list.queryByText('글 기본')).not.toBeInTheDocument()
    // Then the owner's, as closed rows of the same list.
    const rows = list.getAllByRole('button', { expanded: false })
    expect(rows).toHaveLength(3)
    expect(group.compareDocumentPosition(rows[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(rows[0]).toHaveTextContent('자막에 가격을 적지 않기')
    // A closed row is its sentence alone; the scope shows once it is open (GUIDE-47).
    for (const badge of ['전역', '영상 템플릿', '가게 소개', '적용 대상 없음'])
      expect(list.queryByText(badge)).not.toBeInTheDocument()
    const items = rows.map((row) => within(row.closest('li')!))
    for (const row of rows) await user.click(row)
    expect(items[0].getByText('전역')).toBeInTheDocument()
    expect(items[1].getByText('가게 소개')).toBeInTheDocument()
    expect(items[2].getByText('적용 대상 없음')).toBeInTheDocument()
    expect(screen.queryByText('없는 사실을 쓰지 않기')).not.toBeInTheDocument()

    const allowed = [
      'InitializeDefaultSelections',
      'GetMe',
      'GetMyPlan',
      'ListGuidelines',
      'ListGuidelineCandidates',
      'ListAuthoringSummaries',
    ]
    expect(calls.filter((call) => !allowed.includes(call))).toEqual([])
  })

  // GUIDE-52, GUIDE-53: the clip 원칙 sit read-only in their own card, never as a checkbox.
  it('shows the video principles read-only', async () => {
    const user = userEvent.setup()
    renderVideoGuidelines({
      clipDefaults: [
        {
          key: 'clip_facts',
          name: '입력한 사실만',
          text: '입력한 사실만 쓰세요.',
          principle: true,
        },
        { key: 'clip-default', name: '과장 금지', text: '자막을 과장하지 않기' },
      ],
    })

    const list = await section('영상 지침 목록')
    expect(list.queryByText('입력한 사실만')).not.toBeInTheDocument()
    expectChoices(await defaultChoices(), [['과장 금지', true]])
    await user.click(screen.getByRole('button', { name: /Postpilot 원칙/ }))
    const principles = within(screen.getByRole('list', { name: 'Postpilot 원칙 목록' }))
    expect(principles.getByText('입력한 사실만 쓰세요.')).toBeInTheDocument()
    expect(principles.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('checkbox', { name: '입력한 사실만' })).toBeNull()
  })

  it('takes a clip 기본 지침 out of use for the clip kind at one press', async () => {
    const user = userEvent.setup()
    const defaultSwitches: NonNullable<FakeGuidelinesOptions['defaultSwitches']> = []
    renderVideoGuidelines({
      clipDefaults: [{ key: 'clip-default', name: '과장 금지', text: '자막을 과장하지 않기' }],
      defaultSwitches,
    })

    const choices = await defaultChoices()
    await user.click(choices.getByRole('checkbox', { name: '과장 금지' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(defaultSwitches).toHaveLength(1))
    expect(defaultSwitches[0]).toEqual({
      kind: ProtoGuidelineKind.CLIP,
      key: 'clip-default',
      enabled: false,
    })
    // Switched off, it stays listed, unchecked.
    await waitFor(() => expectChoices(choices, [['과장 금지', false]]))
  })

  it('creates a 전역 영상 지침', async () => {
    const user = userEvent.setup()
    const creates: NonNullable<FakeGuidelinesOptions['creates']> = []
    renderVideoGuidelines({ guidelines: [], creates })
    const form = await openCreateSheet(user)

    // 전역 or 특정 영상 템플릿: a 영상 지침 has no 분야 (GUIDE-5).
    const scope = within(form.getByRole('tablist', { name: '적용 범위' }))
    expect(scope.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '전역',
      '특정 영상 템플릿',
    ])
    await user.type(form.getByLabelText('지침'), '자막은 두 줄까지')
    await publishAuthoringDraft(user)

    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toEqual({
      kind: 'clip',
      text: '자막은 두 줄까지',
      scope: ProtoGuidelineScope.GLOBAL,
      templateIds: [],
      fields: [],
    })
    const list = await section('영상 지침 목록')
    await waitFor(() => expect(list.getByText('자막은 두 줄까지')).toBeInTheDocument())
  })

  // GUIDE-48: one out of use comes back from its own checkbox; there is no sheet to pick from.
  it('puts a clip 기본 지침 back in use from its checkbox, with no sheet to pick from', async () => {
    const user = userEvent.setup()
    const defaultSwitches: NonNullable<FakeGuidelinesOptions['defaultSwitches']> = []
    renderVideoGuidelines({
      defaults: [{ key: 'post-default', name: '글 기본', text: '글에만' }],
      clipDefaults: [
        { key: 'clip-default', name: '과장 금지', text: '자막을 과장하지 않기', enabled: false },
      ],
      defaultSwitches,
    })

    const choices = await defaultChoices()
    expectChoices(choices, [['과장 금지', false]])
    expect(screen.queryByRole('button', { name: '기본 지침 고르기' })).toBeNull()
    expect(screen.queryByRole('button', { name: '기본 지침' })).toBeNull()
    await user.click(choices.getByRole('checkbox', { name: '과장 금지' }))
    await waitFor(() =>
      expect(defaultSwitches).toEqual([
        { kind: ProtoGuidelineKind.CLIP, key: 'clip-default', enabled: true },
      ]),
    )
    await waitFor(() => expectChoices(choices, [['과장 금지', true]]))
  })

  // THEME-67: the page's one creation is docked at the bottom of the list, never in its header.
  it('docks 새 지침 under the list rather than in the page header', async () => {
    renderVideoGuidelines()

    const create = await screen.findByRole('button', { name: '새 지침' })
    const dock = create.closest('[data-action-bar="list"]')
    expect(dock).not.toBeNull()
    const header = screen.getByRole('heading', { level: 1, name: '영상 지침' }).closest('header')
    expect(header).not.toBeNull()
    expect(header).not.toContainElement(create)
    const list = await screen.findByRole('region', { name: '영상 지침 목록' })
    expect(list.compareDocumentPosition(dock!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('creates a 영상 지침 scoped to a video template', async () => {
    const user = userEvent.setup()
    const creates: NonNullable<FakeGuidelinesOptions['creates']> = []
    renderVideoGuidelines({ guidelines: [], creates })
    const form = await openCreateSheet(user)

    await user.type(form.getByLabelText('지침'), '메뉴판을 먼저')
    await user.click(form.getByRole('tab', { name: '특정 영상 템플릿' }))
    expect(form.getByRole('tab', { name: '특정 영상 템플릿' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(await form.findByLabelText('메뉴 소개'))
    await publishAuthoringDraft(user)

    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toEqual({
      kind: 'clip',
      text: '메뉴판을 먼저',
      scope: ProtoGuidelineScope.TEMPLATES,
      templateIds: ['video-template-menu'],
      fields: [],
    })
  })
})

describe('the 영상 지침 후보 section', () => {
  const CANDIDATES: NonNullable<FakeGuidelinesOptions['candidates']> = [
    { id: 'clip-repeated', kind: 'clip', text: '자막 더 짧게', clipId: 'clip-1', occurrences: 3 },
    // The clip project was deleted: the text survives, the link does not.
    { id: 'clip-orphan', kind: 'clip', text: '음악은 조용하게' },
    // A post's candidate waits on /guidelines, not here.
    { id: 'post-candidate', text: '존댓말로 써줘', postSlug: 'post-1' },
  ]

  // Guide: a banner opens a one-at-a-time review.
  const review = () => within(screen.getByRole('dialog', { name: '새 영상 지침 후보' }))
  /** Where the review stands: the count beside its title, and the matching segment of its
   *  progress marked current, one segment per clip candidate. */
  const expectAt = (sheet: ReturnType<typeof review>, current: number, total: number) => {
    const text = `${current} / ${total}`
    const segments = sheet.getByRole('navigation', { name: '새 영상 지침 후보' })
    expect(within(segments).getAllByRole('listitem')).toHaveLength(total)
    expect(within(segments).getByText(text).closest('[aria-current="step"]')).not.toBeNull()
    expect(sheet.getAllByText(text).filter((node) => !segments.contains(node))).toHaveLength(1)
  }
  const reviewTo = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
    if (!screen.queryByRole('dialog', { name: '새 영상 지침 후보' }))
      await user.click(await screen.findByRole('button', { name: '하나씩 보기' }))
    const sheet = within(await screen.findByRole('dialog', { name: '새 영상 지침 후보' }))
    for (let step = 0; step < 10 && !sheet.queryByText(text); step++)
      await user.click(sheet.getByRole('button', { name: '넘기기' }))
    return sheet
  }
  const candidateRow = async (text: string) => {
    const list = await section('후보 지침')
    const found = list
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText(text) !== null)
    if (!found) throw new Error(`no candidate row with text ${text}`)
    return within(found)
  }

  it('counts only the clip candidates and links each to its clip, or says it is gone', async () => {
    const user = userEvent.setup()
    renderVideoGuidelines({ candidates: CANDIDATES })

    expect(
      await screen.findByRole('heading', { name: '새 영상 지침 후보 2개' }),
    ).toBeInTheDocument()
    const sheet = await reviewTo(user, '자막 더 짧게')
    expectAt(sheet, 1, 2)
    expect(sheet.queryByText('존댓말로 써줘')).not.toBeInTheDocument()
    const repeated = await candidateRow('자막 더 짧게')
    expect(repeated.getByText('3번 요청함')).toBeInTheDocument()
    expect(repeated.getByRole('link', { name: '요청한 영상 보기' })).toHaveAttribute(
      'href',
      '/clips/clip-1',
    )
    await reviewTo(user, '음악은 조용하게')
    expect(sheet.queryByText('존댓말로 써줘')).not.toBeInTheDocument()
    const orphan = await candidateRow('음악은 조용하게')
    expect(orphan.queryByRole('link')).not.toBeInTheDocument()
    expect(orphan.getByText('요청한 영상이 삭제됐어요')).toBeInTheDocument()
  })

  it('approves a candidate as a 영상 지침 with the video-template scope control', async () => {
    const user = userEvent.setup()
    const creates: NonNullable<FakeGuidelinesOptions['creates']> = []
    renderVideoGuidelines({ candidates: CANDIDATES, creates })

    await user.click((await reviewTo(user, '자막 더 짧게')).getByRole('button', { name: '저장' }))
    const dialog = within(await screen.findByRole('dialog', { name: '지침으로 승인' }))
    expect(dialog.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '전역',
      '특정 영상 템플릿',
    ])
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))

    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toMatchObject({
      kind: 'clip',
      text: '자막 더 짧게',
      scope: ProtoGuidelineScope.GLOBAL,
      fromCandidateId: 'clip-repeated',
    })
    const saved = await section('영상 지침 목록')
    await waitFor(() => expect(saved.getByText('자막 더 짧게')).toBeInTheDocument())
    await waitFor(() => expectAt(review(), 1, 1))
    expect(await candidateRow('음악은 조용하게')).toBeTruthy()
  })

  it('dismisses one candidate, and accepts or dismisses the whole clip queue', async () => {
    const user = userEvent.setup()
    const dismissals: string[] = []
    const creates: NonNullable<FakeGuidelinesOptions['creates']> = []
    renderVideoGuidelines({ candidates: CANDIDATES, dismissals, creates })

    await reviewTo(user, '음악은 조용하게')
    await user.click((await candidateRow('음악은 조용하게')).getByRole('button', { name: '무시' }))
    await waitFor(() => expect(dismissals).toEqual(['clip-orphan']))

    await user.click(review().getByRole('button', { name: '전부 수락' }))
    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toMatchObject({ kind: 'clip', fromCandidateId: 'clip-repeated' })
    expect(
      await screen.findByText('1개를 지침으로 저장했어요. 0개는 그대로 남았어요.'),
    ).toBeInTheDocument()
  })

  it('dismisses the whole clip queue after asking once', async () => {
    const user = userEvent.setup()
    const dismissals: string[] = []
    renderVideoGuidelines({ candidates: CANDIDATES, dismissals })

    await user.click(
      (await reviewTo(user, '자막 더 짧게')).getByRole('button', { name: '전부 거절' }),
    )
    await user.click(
      within(await screen.findByRole('dialog', { name: /전부 거절할까요/ })).getByRole('button', {
        name: '전부 거절',
      }),
    )
    await waitFor(() => expect(dismissals).toEqual(['clip-repeated', 'clip-orphan']))
  })
})

describe('directory removal keyboard focus', () => {
  const owned: FakeGuidelineRow[] = ['First', 'Middle', 'Last'].map((name) => ({
    id: `focus-${name.toLowerCase()}`,
    text: `Owned ${name}`,
    kind: 'clip',
  }))
  const defaultRows = ['First', 'Last'].map((name) => ({
    key: `focus-${name.toLowerCase()}`,
    name: `Default ${name}`,
    text: `Rule ${name}`,
  }))

  function mountFocusDirectory({
    guidelines = owned,
    defaults = [] as NonNullable<FakeGuidelinesOptions['defaults']>,
    holdReread = false,
    refuseDelete = false,
    holdSwitch = false,
    refuseSwitch = false,
  } = {}) {
    let deleting = false
    let releaseReread = () => {}
    let releaseSwitch = () => {}
    const reread = new Promise<void>((resolve) => {
      releaseReread = resolve
    })
    const switchGate = new Promise<void>((resolve) => {
      releaseSwitch = resolve
    })
    const base = createFakeAuthTransport({
      user: USER,
      existingSetup: true,
      guidelines: { guidelines, clipDefaults: defaults, refuseDefaultSwitch: refuseSwitch },
    })
    const transport: Transport = {
      ...base,
      unary: async (...args) => {
        const method = args[0].name
        if (method === 'DeleteGuideline') {
          if (refuseDelete) throw new ConnectError('refused', Code.PermissionDenied)
          deleting = true
        }
        if (method === 'SetDefaultGuidelineEnabled' && holdSwitch) await switchGate
        const response = await base.unary(...args)
        if (method === 'ListGuidelines' && deleting && holdReread) await reread
        return response
      },
    }
    return { ...renderAppAt('/video-guidelines', { transport }), releaseReread, releaseSwitch }
  }

  async function focusRow(user: ReturnType<typeof userEvent.setup>, name: string) {
    const disclosure = await screen.findByRole('button', {
      name: new RegExp(`^${name}`),
      expanded: false,
    })
    disclosure.focus()
    await user.keyboard('{Enter}')
    return within(disclosure.closest('li')!)
  }

  async function openFocusDelete(user: ReturnType<typeof userEvent.setup>, name: string) {
    const target = await focusRow(user, name)
    target.getByRole('button', { name: '지침 삭제' }).focus()
    await user.keyboard('{Enter}')
    return within(await screen.findByRole('dialog'))
  }

  async function confirmFocusDelete(user: ReturnType<typeof userEvent.setup>, name: string) {
    const dialog = await openFocusDelete(user, name)
    dialog.getByRole('button', { name: '삭제' }).focus()
    await user.keyboard('{Enter}')
  }

  const queryDisclosure = (name: string) =>
    screen.queryByRole('button', { name: new RegExp(`^${name}`), expanded: undefined })
  const getDisclosure = (name: string) =>
    screen.getByRole('button', { name: new RegExp(`^${name}`), expanded: false })
  /** The page's docked creation: where focus lands when no row and no 기본 지침 is left. */
  const getCreate = () => screen.getByRole('button', { name: '새 지침' })

  it.each([
    { name: 'Owned Middle', next: 'Owned Last' },
    { name: 'Owned Last', next: 'Owned Middle' },
  ])('recovers the keyboard position after deleting $name', async ({ name, next }) => {
    const user = userEvent.setup()
    mountFocusDirectory()
    await confirmFocusDelete(user, name)
    await waitFor(() => expect(queryDisclosure(name)).toBeNull())
    expect(getDisclosure(next)).toHaveFocus()
  })

  // With no row left, focus falls to the first 기본 지침 checkbox, or to the docked 새 지침 when
  // the kind has none to show.
  it.each([
    {
      fallback: 'the first 기본 지침 checkbox',
      defaults: defaultRows,
      target: () => screen.getByRole('checkbox', { name: 'Default First' }),
    },
    { fallback: 'the docked 새 지침', defaults: [], target: getCreate },
  ])('falls back to $fallback after deleting the last owned rule', async ({ defaults, target }) => {
    const user = userEvent.setup()
    mountFocusDirectory({ guidelines: [owned[0]], defaults })
    await confirmFocusDelete(user, 'Owned First')
    await waitFor(() => expect(queryDisclosure('Owned First')).toBeNull())
    expect(target()).toHaveFocus()
  })

  // GUIDE-20: a 기본 지침 switched off stays where it was, so its checkbox keeps the keyboard
  // while the switch is saved, and after it — refused or not, with the refusal under its row.
  it.each([
    { outcome: 'saved', refuseSwitch: false, checked: false },
    { outcome: 'refused', refuseSwitch: true, checked: true },
  ])(
    'keeps a 기본 지침 checkbox and its focus through a $outcome switch',
    async ({ refuseSwitch, checked }) => {
      const user = userEvent.setup()
      const { queryClient, releaseSwitch } = mountFocusDirectory({
        guidelines: [owned[0]],
        defaults: [defaultRows[0]],
        holdSwitch: true,
        refuseSwitch,
      })
      const box = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Default First' })
      box.focus()
      await user.keyboard(' ')
      await waitFor(() => expect(box).not.toBeChecked())
      expect(box).toHaveFocus()
      await act(async () => releaseSwitch())
      await act(() => queryClient.invalidateQueries())
      if (refuseSwitch)
        expect(
          await within(box.closest('li')!).findByText('기본 지침을 찾을 수 없어요.'),
        ).toBeInTheDocument()
      await waitFor(() => expect(box.checked).toBe(checked))
      expect(box).toBeInTheDocument()
      expect(box).toHaveFocus()
    },
  )

  it('cancels a delete without leaving a stale recovery on a later reread', async () => {
    const user = userEvent.setup()
    const { queryClient } = mountFocusDirectory()
    const dialog = await openFocusDelete(user, 'Owned Middle')
    dialog.getByRole('button', { name: '취소' }).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const target = getDisclosure('Owned First')
    target.focus()
    await act(() => queryClient.invalidateQueries())
    expect(target).toHaveFocus()
  })

  it('keeps a refused delete visible and never reclaims focus on an unrelated reread', async () => {
    const user = userEvent.setup()
    const { queryClient } = mountFocusDirectory({ refuseDelete: true })
    await confirmFocusDelete(user, 'Owned Middle')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(queryDisclosure('Owned Middle')).toBeInTheDocument()
    const target = getCreate()
    target.focus()
    await act(() => queryClient.invalidateQueries())
    expect(target).toHaveFocus()
  })

  it('waits for a delayed delete reread before recovering the next disclosure', async () => {
    const user = userEvent.setup()
    const { releaseReread } = mountFocusDirectory({ holdReread: true })
    await confirmFocusDelete(user, 'Owned Middle')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(queryDisclosure('Owned Middle')).toBeInTheDocument()
    await act(async () => releaseReread())
    await waitFor(() => expect(queryDisclosure('Owned Middle')).toBeNull())
    expect(getDisclosure('Owned Last')).toHaveFocus()
  })

  it('preserves focus moved during a delayed reread and settles the recovery once', async () => {
    const user = userEvent.setup()
    const { queryClient, releaseReread } = mountFocusDirectory({ holdReread: true })
    await confirmFocusDelete(user, 'Owned Middle')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const target = getDisclosure('Owned First')
    target.focus()
    await act(async () => releaseReread())
    await waitFor(() => expect(queryDisclosure('Owned Middle')).toBeNull())
    expect(target).toHaveFocus()
    target.blur()
    await act(() => queryClient.invalidateQueries())
    expect(document.body).toHaveFocus()
  })
})
