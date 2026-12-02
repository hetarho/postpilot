import { Code, ConnectError, type Transport } from '@connectrpc/connect'
import { afterEach, describe, expect, it } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProtoBlogField, ProtoGuidelineKind, ProtoGuidelineScope, Stage } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import { GUIDE, guideTo, resetEditorTest } from '@/test/editor'
import { createFakeAuthTransport } from '@/test/session'
import { publishAuthoringDraft } from '@/test/authoring-ui'
import type { FakeAuthoringOptions } from '@/test/authoring'
import type {
  FakeDefaultGuidelineRow,
  FakeGuidelineRow,
  FakeGuidelinesOptions,
} from '@/test/guidelines'
import type { FakeTemplateRow } from '@/test/templates'

const USER = { id: 'alice' }

const PURPOSES: FakeTemplateRow[] = [
  { id: 'template-review', name: '무인가게 리뷰' },
  { id: 'template-sponsored', name: '협찬 리뷰' },
]

const GUIDELINES: FakeGuidelineRow[] = [
  { id: 'guideline-global', text: '없는 사실을 쓰지 않기' },
  {
    id: 'guideline-scoped',
    text: 'CCTV를 언급하지 않기',
    templateRefs: [{ id: 'template-review', name: '무인가게 리뷰' }],
  },
  // Every template it named was deleted: a real state, not a missing value.
  { id: 'guideline-orphan', text: '주인 이야기를 쓰지 않기', scope: 'templates', templateRefs: [] },
]

function renderGuidelines(guidelines: FakeGuidelinesOptions = {}, calls: string[] = []) {
  return renderAppAt('/guidelines', {
    user: USER,
    calls,
    templates: { templates: PURPOSES },
    guidelines: { guidelines: GUIDELINES, ...guidelines },
  })
}

const section = async (name: string) => within(await screen.findByRole('region', { name }))

/** The sheet is mounted only while open, so every creation flow starts by opening it (GUIDE-20). */
async function openCreateSheet(user: ReturnType<typeof userEvent.setup>) {
  // 새 지침 is one menu docked under the list (THEME-67); 직접 쓰기 is one of its two ways.
  await user.click(await screen.findByRole('button', { name: '새 지침' }))
  await user.click(await screen.findByRole('menuitem', { name: /직접 쓰기/ }))
  const dialog = within(await screen.findByRole('dialog'))
  await dialog.findByLabelText('지침')
  return dialog
}

/** One row of the list, by what its closed line shows (GUIDE-20). Every row carries the same
 *  controls, so a query has to be scoped to a row to mean anything. */
async function row(label: string) {
  const list = await section('지침 목록')
  const found = list
    .getAllByRole('listitem')
    .find((item) => within(item).queryAllByText(label).length > 0)
  if (!found) throw new Error(`no row showing ${label}`)
  return within(found)
}

/** Rows start closed (GUIDE-47): every action on one starts by opening it. */
async function openRow(user: ReturnType<typeof userEvent.setup>, label: string) {
  const found = await row(label)
  await user.click(found.getByRole('button', { expanded: false }))
  return found
}

describe('named owned guideline editing', () => {
  it('lists saved availability and injection order using one batch without fetching individual sessions', async () => {
    const calls: string[] = []
    renderGuidelines({}, calls)
    const list = await section('지침 목록')
    expect(list.getAllByRole('listitem')).toHaveLength(3)
    // A saved rule is simply in the stack: no row repeats that it was saved.
    expect(list.queryByText('저장되어 사용할 수 있어요')).not.toBeInTheDocument()
    await waitFor(() =>
      expect(calls.filter((call) => call === 'ListAuthoringSummaries')).toHaveLength(1),
    )
    expect(calls).not.toContain('GetLatestAuthoringSession')
    expect(calls).not.toContain('GetAuthoringSession')
    expect(calls).not.toContain('StartAuthoringOperation')
  })
  it('opens a saved named rule first and offers AI/direct methods without editable stock controls', async () => {
    const user = userEvent.setup()
    renderGuidelines()
    const saved = await openRow(user, '없는 사실을 쓰지 않기')
    expect(saved.getByRole('button', { name: /AI로 편집하기$/ })).toBeInTheDocument()
    expect(saved.getByRole('button', { name: /직접 편집하기$/ })).toBeInTheDocument()
    expect(saved.queryByLabelText('지침')).not.toBeInTheDocument()
  })
  it('creates a named global rule only after durable direct review and named publication', async () => {
    const user = userEvent.setup()
    const creates: NonNullable<FakeGuidelinesOptions['creates']> = []
    renderGuidelines({ guidelines: [], creates })
    const form = await openCreateSheet(user)
    await user.type(form.getByLabelText('제목'), '가격 표기')
    await user.type(form.getByLabelText('지침'), '가격은 원 단위까지 그대로')
    expect(form.getByRole('tab', { name: '전역' })).toHaveAttribute('aria-selected', 'true')
    expect(creates).toHaveLength(0)
    await publishAuthoringDraft(user)
    await waitFor(() => expect(creates).toHaveLength(1))
    expect(await screen.findByText('“가격 표기” 지침을 새로 저장했어요.')).toBeInTheDocument()
    expect(creates[0]).toMatchObject({
      title: '가격 표기',
      text: '가격은 원 단위까지 그대로',
      scope: ProtoGuidelineScope.GLOBAL,
      templateIds: [],
      fields: [],
    })
    expect(await screen.findByRole('button', { name: /가격 표기/ })).toBeInTheDocument()
  })
  it('edits title/text and explicitly changes template scope in one publication', async () => {
    const user = userEvent.setup()
    const updates: NonNullable<FakeGuidelinesOptions['updates']> = []
    renderGuidelines({ updates })
    const saved = await openRow(user, 'CCTV를 언급하지 않기')
    await user.click(saved.getByRole('button', { name: /직접 편집하기$/ }))
    const form = within(await screen.findByRole('dialog'))
    await form.findByLabelText('지침')
    expect(form.getByLabelText('무인가게 리뷰')).toBeChecked()
    await user.type(form.getByLabelText('제목'), '공간 설명')
    await user.clear(form.getByLabelText('지침'))
    await user.type(form.getByLabelText('지침'), '메모의 공간만 설명하기')
    await user.click(form.getByRole('tab', { name: '전역' }))
    await publishAuthoringDraft(user)
    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0]).toMatchObject({
      id: 'guideline-scoped',
      title: '공간 설명',
      text: '메모의 공간만 설명하기',
      scope: { scope: ProtoGuidelineScope.GLOBAL, templateIds: [], fields: [] },
    })
  })
  it('retains incomplete scope and overlong text/title without silently truncating or publishing', async () => {
    const user = userEvent.setup()
    const patches: NonNullable<FakeAuthoringOptions['patches']> = []
    const creates: NonNullable<FakeGuidelinesOptions['creates']> = []
    renderAppAt('/guidelines', {
      user: USER,
      templates: { templates: PURPOSES },
      guidelines: { guidelines: [], creates },
      authoring: { patches },
    })
    const form = await openCreateSheet(user)
    fireEvent.change(form.getByLabelText('지침'), { target: { value: '😀'.repeat(301) } })
    fireEvent.change(form.getByLabelText('제목'), { target: { value: '😀'.repeat(41) } })
    await user.click(form.getByRole('tab', { name: '특정 템플릿' }))
    await user.click(form.getByRole('button', { name: '편집 내용 보관하고 확인하기' }))
    await waitFor(() => expect(patches).toHaveLength(1))
    expect(Array.from(patches[0].body)).toHaveLength(301)
    expect(Array.from(patches[0].name)).toHaveLength(41)
    expect(patches[0]).toMatchObject({ scope: 'templates', templateIds: [] })
    expect(creates).toHaveLength(0)
    expect(screen.queryByRole('button', { name: '저장할 내용 확인하기' })).not.toBeInTheDocument()
  })
  it('changes an orphaned scope to fields and clears the previous kind’s link set', async () => {
    const user = userEvent.setup()
    const updates: NonNullable<FakeGuidelinesOptions['updates']> = []
    renderGuidelines({ updates })
    const saved = await openRow(user, '주인 이야기를 쓰지 않기')
    await user.click(saved.getByRole('button', { name: /직접 편집하기$/ }))
    const form = within(await screen.findByRole('dialog'))
    await form.findByLabelText('지침')
    await user.click(form.getByRole('tab', { name: '특정 분야' }))
    await user.click(form.getByLabelText('맛집'))
    await publishAuthoringDraft(user)
    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0].scope).toEqual({
      scope: ProtoGuidelineScope.FIELDS,
      templateIds: [],
      fields: [ProtoBlogField.RESTAURANT],
    })
  })
  it('preserves duplicate refusal and never adds generated rules to the revision candidate queue', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    renderGuidelines({ createDuplicates: true }, calls)
    const form = await openCreateSheet(user)
    await user.type(form.getByLabelText('지침'), '이미 있는 규칙')
    await publishAuthoringDraft(user)
    expect(await screen.findByText(/이미.*지침/)).toBeInTheDocument()
    expect(calls).not.toContain('StartAuthoringOperation')
    expect(calls).not.toContain('DismissGuidelineCandidate')
  })
  it('explains frozen admitted text before deletion and retries failed directory reads', async () => {
    const user = userEvent.setup()
    const rendered = renderGuidelines()
    const saved = await openRow(user, '없는 사실을 쓰지 않기')
    await user.click(saved.getByRole('button', { name: '지침 삭제' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent(/이미|진행|작업/)
    rendered.unmount()
    renderGuidelines({ listFails: true })
    expect(await screen.findByText('지침 목록을 불러오지 못했어요.')).toBeInTheDocument()
  })
})

const DEFAULTS: FakeDefaultGuidelineRow[] = [
  { key: 'facts', name: '재료에 있는 사실만', text: '메모와 사진 관찰에 없는 사실은 쓰지 마세요.' },
  { key: 'naming', name: '메모의 이름으로', text: '메모에 적힌 이름으로 쓰세요.', enabled: false },
  {
    key: 'natural_korean',
    name: '자연스러운 한국어 문체',
    text: '상투적인 대조를 줄이세요.',
    koreanTargetOnly: true,
  },
]

const PRINCIPLED_DEFAULTS: FakeDefaultGuidelineRow[] = [
  { key: 'facts', name: '재료에 있는 사실만', text: '없는 사실은 쓰지 마세요.', principle: true },
  {
    key: 'drawbacks',
    name: '아쉬운 점은 정중하게',
    text: '아쉬운 점은 남기세요.',
    principle: true,
  },
  { key: 'opening', name: '첫머리에 이유와 기대', text: '간 이유로 시작하세요.', enabled: false },
]

/** The page's 기본 지침 layer: one checkbox per 기본 지침 of the kind, named by the layer. */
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

/** GUIDE-20, GUIDE-43, GUIDE-48: on the page, the 기본 지침 layer holds every 기본 지침 but the 원칙
 *  as a checkbox, in product order and checked while in use. One press puts one in use or out of
 *  it and saves at once; there is no row to open, no 적용 안함 and no sheet to pick from. */
describe('the 기본 지침 on the page', () => {
  it('lists every one but the principles as a checkbox in product order, checked while in use', async () => {
    renderGuidelines({ defaults: DEFAULTS })

    const list = await section('지침 목록')
    const group = await list.findByRole('group', { name: '기본 지침' })
    // naming is out of use and still listed: the layer is the choice, not what is in use.
    expectChoices(within(group), [
      ['재료에 있는 사실만', true],
      ['메모의 이름으로', false],
      ['자연스러운 한국어 문체', true],
    ])
    // A 기본 지침 here is its checkbox alone: no row to open, no 적용 안함, no picker beside it.
    expect(list.queryByRole('button', { name: /재료에 있는 사실만/ })).toBeNull()
    expect(list.queryByText('메모와 사진 관찰에 없는 사실은 쓰지 마세요.')).toBeNull()
    expect(screen.queryByRole('button', { name: /적용 안함/ })).toBeNull()
    expect(screen.queryByRole('button', { name: '기본 지침 고르기' })).toBeNull()
    expect(screen.queryByRole('button', { name: '기본 지침' })).toBeNull()
    expect(screen.queryByRole('switch')).toBeNull()
    // The owner's own rows follow it in the same list, closed.
    const owned = list.getAllByRole('button', { expanded: false })
    expect(owned).toHaveLength(GUIDELINES.length)
    expect(group.compareDocumentPosition(owned[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('switches one at a press with no dialog, and the change survives a refetch', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const defaultSwitches: FakeGuidelinesOptions['defaultSwitches'] = []
    const { queryClient, transport } = renderGuidelines(
      { defaults: DEFAULTS, defaultSwitches },
      calls,
    )

    const choices = await defaultChoices()
    await user.click(choices.getByRole('checkbox', { name: '메모의 이름으로' }))
    await waitFor(() => expect(defaultSwitches).toHaveLength(1))
    await user.click(choices.getByRole('checkbox', { name: '재료에 있는 사실만' }))
    // No confirmation and no sheet: the press is the save.
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() =>
      expect(defaultSwitches).toEqual([
        { kind: ProtoGuidelineKind.POST, key: 'naming', enabled: true },
        { kind: ProtoGuidelineKind.POST, key: 'facts', enabled: false },
      ]),
    )
    // Switched off, it stays in its place, unchecked.
    await waitFor(() =>
      expectChoices(choices, [
        ['재료에 있는 사실만', false],
        ['메모의 이름으로', true],
        ['자연스러운 한국어 문체', true],
      ]),
    )

    const reads = calls.filter((call) => call === 'ListGuidelines').length
    await queryClient.invalidateQueries({ queryKey: ['guidelines', transport, USER.id] })
    await waitFor(() =>
      expect(calls.filter((call) => call === 'ListGuidelines').length).toBeGreaterThan(reads),
    )
    expectChoices(await defaultChoices(), [
      ['재료에 있는 사실만', false],
      ['메모의 이름으로', true],
      ['자연스러운 한국어 문체', true],
    ])
  })

  it('puts a refused switch back and says why under its own row', async () => {
    const user = userEvent.setup()
    renderGuidelines({ defaults: DEFAULTS, refuseDefaultSwitch: true })

    const choices = await defaultChoices()
    const facts = choices.getByRole('checkbox', { name: '재료에 있는 사실만' })
    await user.click(facts)
    expect(
      await within(facts.closest('li')!).findByText('기본 지침을 찾을 수 없어요.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(facts).toBeChecked())
    expect(screen.getAllByText('기본 지침을 찾을 수 없어요.')).toHaveLength(1)

    // Putting one in use is refused the same way, under its own row.
    const naming = choices.getByRole('checkbox', { name: '메모의 이름으로' })
    await user.click(naming)
    expect(
      await within(naming.closest('li')!).findByText('기본 지침을 찾을 수 없어요.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(naming).not.toBeChecked())
  })

  // GUIDE-53: the 원칙 sit read-only in their own closed card above the 기본 지침, never as a
  // checkbox.
  it('shows the principles read-only above the checkboxes and never as one', async () => {
    const user = userEvent.setup()
    renderGuidelines({ defaults: PRINCIPLED_DEFAULTS })

    const card = await screen.findByRole('button', { name: /Postpilot 원칙/ })
    expect(card).toHaveAttribute('aria-expanded', 'false')
    expect(card).toHaveTextContent('항상 적용돼요')
    const choices = await defaultChoices()
    expectChoices(choices, [['첫머리에 이유와 기대', false]])
    expect(
      card.compareDocumentPosition(screen.getByRole('group', { name: '기본 지침' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    await user.click(card)
    const principles = within(screen.getByRole('list', { name: 'Postpilot 원칙 목록' }))
    expect(principles.getByText('재료에 있는 사실만')).toBeInTheDocument()
    expect(principles.getByText('아쉬운 점은 남기세요.')).toBeInTheDocument()
    expect(principles.queryByRole('button')).toBeNull()
    expect(principles.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByRole('checkbox', { name: '재료에 있는 사실만' })).toBeNull()
  })

  // THEME-67: the page's one creation is docked at the bottom of the list, never in its header.
  it('docks 새 지침 under the list rather than in the page header', async () => {
    const user = userEvent.setup()
    renderGuidelines({ defaults: DEFAULTS })

    const create = await screen.findByRole('button', { name: '새 지침' })
    const dock = create.closest('[data-action-bar="list"]')
    expect(dock).not.toBeNull()
    const header = screen.getByRole('heading', { level: 1, name: '지침' }).closest('header')
    expect(header).not.toBeNull()
    expect(header).not.toContainElement(create)
    const list = await screen.findByRole('region', { name: '지침 목록' })
    expect(list.compareDocumentPosition(dock!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Its two ways are the menu's.
    await user.click(create)
    expect(await screen.findByRole('menuitem', { name: /AI와 대화로 만들기/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /직접 쓰기/ })).toBeInTheDocument()
  })
})

/** The post the editor's guideline Sheet is opened over (GUIDE-20): its 확인 screen's 지침 바꾸기. */
const EDITOR_POST = { slug: 'saved', title: '작성 중인 글', memo: '남겨 둔 경험' }

/** The editor's guideline Sheet, named 지침: the same directory, embedded in the 확인 screen. */
async function openGuidelineSheet(user: ReturnType<typeof userEvent.setup>) {
  await guideTo(user, GUIDE.review)
  await user.click(await screen.findByRole('button', { name: '지침 바꾸기' }))
  return screen.findByRole('dialog', { name: '지침' })
}

/** GUIDE-20, GUIDE-43, GUIDE-47, GUIDE-48: in the editor's guideline Sheet the 기본 지침 in use
 *  are rows of the one list, first and in registry order; one leaves it by 적용 안함 and comes back
 *  from the 기본 지침 sheet its 기본 지침 button opens over it. */
describe('the 기본 지침 in the editor’s guideline Sheet', () => {
  afterEach(() => {
    resetEditorTest()
    sessionStorage.clear()
  })

  function renderEditor(guidelines: FakeGuidelinesOptions = {}, calls: string[] = []) {
    return renderAppAt('/posts/saved', {
      user: USER,
      calls,
      posts: { posts: [EDITOR_POST] },
      guidelines: { guidelines: GUIDELINES, ...guidelines },
    })
  }

  it('lists the ones in use first, in registry order, in the same list as the owner’s rows', async () => {
    const user = userEvent.setup()
    renderEditor({ defaults: DEFAULTS })
    await openGuidelineSheet(user)

    const list = await section('지침 목록')
    const items = list.getAllByRole('listitem')
    // naming is out of use, so it is not a row at all.
    expect(items).toHaveLength(2 + GUIDELINES.length)
    // A closed row is its sentence alone; 추천 and the scope show once it is open (GUIDE-47).
    expect(within(items[0]).getByRole('button', { expanded: false })).toHaveTextContent(
      /^재료에 있는 사실만$/,
    )
    expect(list.queryByText('추천')).not.toBeInTheDocument()
    expect(list.queryByText('전역')).not.toBeInTheDocument()
    expect(list.queryByText('적용 대상 없음')).not.toBeInTheDocument()
    expect(within(items[1]).getByText('자연스러운 한국어 문체')).toBeInTheDocument()
    expect(within(items[2]).getByText('없는 사실을 쓰지 않기')).toBeInTheDocument()
    expect(list.queryByText('메모의 이름으로')).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(list.queryByRole('checkbox')).not.toBeInTheDocument()
    // Closed rows carry no text and no action.
    expect(list.queryByText('메모와 사진 관찰에 없는 사실은 쓰지 마세요.')).not.toBeInTheDocument()
    expect(list.queryByRole('button', { name: /적용 안함/ })).not.toBeInTheDocument()
  })

  it('opens rows independently, each showing what it says and its action', async () => {
    const user = userEvent.setup()
    renderEditor({ defaults: DEFAULTS })
    await openGuidelineSheet(user)

    const korean = await openRow(user, '자연스러운 한국어 문체')
    expect(korean.getByText('상투적인 대조를 줄이세요.')).toBeInTheDocument()
    expect(korean.getByText('추천')).toBeInTheDocument()
    expect(korean.getByText('한국어 글에만 적용돼요')).toBeInTheDocument()
    expect(
      korean.getByRole('button', { name: '자연스러운 한국어 문체 적용 안함' }),
    ).toBeInTheDocument()
    const owner = await openRow(user, '없는 사실을 쓰지 않기')
    expect(owner.getByText('전역')).toBeInTheDocument()
    expect(owner.getByRole('button', { name: /직접 편집하기$/ })).toBeInTheDocument()
    expect(owner.getByRole('button', { name: '지침 삭제' })).toBeInTheDocument()
    // Opening the second left the first open.
    expect(korean.getByText('상투적인 대조를 줄이세요.')).toBeInTheDocument()

    await user.click(korean.getByRole('button', { expanded: true }))
    expect(korean.queryByText('상투적인 대조를 줄이세요.')).not.toBeInTheDocument()
  })

  // The empty state is for a list with nothing in it; 기본 지침 in use are in the list.
  it('shows the list rather than the empty state while a 기본 지침 is in use', async () => {
    const user = userEvent.setup()
    renderEditor({ defaults: DEFAULTS, guidelines: [] })
    await openGuidelineSheet(user)

    expect(await section('지침 목록')).toBeTruthy()
    expect(screen.queryByRole('region', { name: '아직 적용 중인 지침이 없어요' })).toBeNull()
  })

  it('takes one out of use at once with 적용 안함, and the change survives a refetch', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const defaultSwitches: FakeGuidelinesOptions['defaultSwitches'] = []
    const { queryClient, transport } = renderEditor({ defaults: DEFAULTS, defaultSwitches }, calls)
    const sheet = await openGuidelineSheet(user)

    const facts = await openRow(user, '재료에 있는 사실만')
    await user.click(facts.getByRole('button', { name: '재료에 있는 사실만 적용 안함' }))
    // No dialog over the Sheet: putting it back is one press in the 기본 지침 sheet.
    const dialogs = screen.getAllByRole('dialog')
    expect(dialogs).toHaveLength(1)
    expect(dialogs[0]).toBe(sheet)
    await waitFor(() =>
      expect(defaultSwitches).toEqual([
        { kind: ProtoGuidelineKind.POST, key: 'facts', enabled: false },
      ]),
    )
    await waitFor(async () =>
      expect((await section('지침 목록')).queryByText('재료에 있는 사실만')).toBeNull(),
    )

    const reads = calls.filter((call) => call === 'ListGuidelines').length
    await queryClient.invalidateQueries({ queryKey: ['guidelines', transport, USER.id] })
    await waitFor(() =>
      expect(calls.filter((call) => call === 'ListGuidelines').length).toBeGreaterThan(reads),
    )
    expect((await section('지침 목록')).queryByText('재료에 있는 사실만')).toBeNull()
  })

  it('puts a refused 적용 안함 back and says why above the list', async () => {
    const user = userEvent.setup()
    renderEditor({ defaults: DEFAULTS, refuseDefaultSwitch: true })
    await openGuidelineSheet(user)

    const facts = await openRow(user, '재료에 있는 사실만')
    await user.click(facts.getByRole('button', { name: '재료에 있는 사실만 적용 안함' }))
    expect(await screen.findByText('기본 지침을 찾을 수 없어요.')).toBeInTheDocument()
    await waitFor(async () =>
      expect((await section('지침 목록')).getByText('재료에 있는 사실만')).toBeInTheDocument(),
    )
  })

  it('lists every one in the 기본 지침 sheet and adds one there without closing it', async () => {
    const user = userEvent.setup()
    const defaultSwitches: FakeGuidelinesOptions['defaultSwitches'] = []
    renderEditor({ defaults: DEFAULTS, defaultSwitches })
    const guidelines = await openGuidelineSheet(user)

    await user.click(await within(guidelines).findByRole('button', { name: '기본 지침' }))
    const sheet = within(await screen.findByRole('dialog', { name: '기본 지침' }))
    const options = sheet.getAllByRole('listitem')
    expect(options.map((option) => within(option).getByRole('heading').textContent)).toEqual([
      '재료에 있는 사실만',
      '메모의 이름으로',
      '자연스러운 한국어 문체',
    ])
    // Each with its text, so the choice is informed; the ones in use carry no control.
    expect(sheet.getByText('메모에 적힌 이름으로 쓰세요.')).toBeInTheDocument()
    expect(within(options[0]).getByText('적용 중')).toBeInTheDocument()
    expect(within(options[0]).queryByRole('button')).toBeNull()

    await user.click(sheet.getByRole('button', { name: '메모의 이름으로 추가' }))
    await waitFor(() =>
      expect(defaultSwitches).toEqual([
        { kind: ProtoGuidelineKind.POST, key: 'naming', enabled: true },
      ]),
    )
    expect(screen.getByRole('dialog', { name: '기본 지침' })).toBeInTheDocument()
    await waitFor(() => expect(within(options[1]).getByText('적용 중')).toBeInTheDocument())

    await user.click(sheet.getByRole('button', { name: '닫기' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '기본 지침' })).not.toBeInTheDocument(),
    )
    // Only the 기본 지침 sheet closed; the guideline Sheet under it stays.
    expect(guidelines).toBeInTheDocument()
    // In the list at its product position: after facts, before natural_korean.
    const items = (await section('지침 목록')).getAllByRole('listitem')
    expect(within(items[1]).getByText('메모의 이름으로')).toBeInTheDocument()
  })

  // GUIDE-53, GUIDE-48: the 원칙 sit read-only in their own closed card above the list, never as
  // a row with 적용 안함, and the 기본 지침 sheet offers only 기본 지침.
  it('shows the principles read-only above the list and keeps them out of the sheet', async () => {
    const user = userEvent.setup()
    renderEditor({ defaults: PRINCIPLED_DEFAULTS })
    const guidelines = within(await openGuidelineSheet(user))

    const card = await guidelines.findByRole('button', { name: /Postpilot 원칙/ })
    expect(card).toHaveAttribute('aria-expanded', 'false')
    expect(card).toHaveTextContent('항상 적용돼요')
    const list = await section('지침 목록')
    expect(list.queryByText('재료에 있는 사실만')).not.toBeInTheDocument()
    expect(list.queryByText('아쉬운 점은 정중하게')).not.toBeInTheDocument()

    await user.click(card)
    const principles = within(screen.getByRole('list', { name: 'Postpilot 원칙 목록' }))
    expect(principles.getByText('재료에 있는 사실만')).toBeInTheDocument()
    expect(principles.getByText('아쉬운 점은 남기세요.')).toBeInTheDocument()
    expect(principles.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('button', { name: /재료에 있는 사실만 적용 안함/ })).toBeNull()

    await user.click(guidelines.getByRole('button', { name: '기본 지침' }))
    const sheet = within(await screen.findByRole('dialog', { name: '기본 지침' }))
    expect(
      sheet
        .getAllByRole('listitem')
        .map((option) => within(option).getByRole('heading').textContent),
    ).toEqual(['첫머리에 이유와 기대'])
  })

  it('says why a refused 추가 failed under its row in the 기본 지침 sheet', async () => {
    const user = userEvent.setup()
    renderEditor({ defaults: DEFAULTS, refuseDefaultSwitch: true })
    const guidelines = await openGuidelineSheet(user)

    await user.click(await within(guidelines).findByRole('button', { name: '기본 지침' }))
    const sheet = within(await screen.findByRole('dialog', { name: '기본 지침' }))
    await user.click(sheet.getByRole('button', { name: '메모의 이름으로 추가' }))
    const naming = within(sheet.getAllByRole('listitem')[1])
    expect(await naming.findByText('기본 지침을 찾을 수 없어요.')).toBeInTheDocument()
    expect(naming.getByRole('button', { name: '메모의 이름으로 추가' })).toBeInTheDocument()
  })
})

/** The 후보 section (GUIDE-22). Every row is one instruction a completed revision recorded
 *  verbatim; nothing here is learned, and nothing reaches a prompt until it is approved. */
describe('the guideline candidate section', () => {
  const CANDIDATES = [
    // Given in the SERVER's review order: most-repeated first, then most recent.
    { id: 'candidate-repeated', text: '여기 너무 광고 같아', postSlug: 'post-1', occurrences: 5 },
    { id: 'candidate-once', text: '존댓말로 써줘', postSlug: 'post-2' },
    // The source post was deleted: the text survives, the link does not.
    { id: 'candidate-orphan', text: '문단을 짧게' },
  ]

  // Guide: the candidates wait behind a banner, and the review shows ONE at a time.
  const review = () => within(screen.getByRole('dialog', { name: '새 지침 후보' }))
  /** Where the review stands: the count beside its title, and the matching segment of its
   *  progress marked current, one segment per candidate. */
  const expectAt = (sheet: ReturnType<typeof review>, current: number, total: number) => {
    const text = `${current} / ${total}`
    const segments = sheet.getByRole('navigation', { name: '새 지침 후보' })
    expect(within(segments).getAllByRole('listitem')).toHaveLength(total)
    expect(within(segments).getByText(text).closest('[aria-current="step"]')).not.toBeNull()
    expect(sheet.getAllByText(text).filter((node) => !segments.contains(node))).toHaveLength(1)
  }
  const openReview = async (user: ReturnType<typeof userEvent.setup>) => {
    if (!screen.queryByRole('dialog', { name: '새 지침 후보' }))
      await user.click(await screen.findByRole('button', { name: '하나씩 보기' }))
    await screen.findByRole('dialog', { name: '새 지침 후보' })
    return review()
  }
  /** Opens the review and skips forward until the candidate with this text is on screen. */
  const reviewTo = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
    const sheet = await openReview(user)
    for (let step = 0; step < 10 && !sheet.queryByText(text); step++)
      await user.click(sheet.getByRole('button', { name: '넘기기' }))
    return sheet
  }
  /** The candidate on screen, as the review's one list item. */
  const candidateRow = async (text: string) => {
    const list = await section('후보 지침')
    const found = list
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText(text) !== null)
    if (!found) throw new Error(`no candidate row with text ${text}`)
    return within(found)
  }
  const approve = async (user: ReturnType<typeof userEvent.setup>, text: string) => {
    const sheet = await reviewTo(user, text)
    await user.click(sheet.getByRole('button', { name: '저장' }))
    return within(await screen.findByRole('dialog', { name: '지침으로 승인' }))
  }

  // Guide: the candidates are the one thing on this screen waiting on the owner, so a banner leads
  // the page with how many are waiting and one big way into the review.
  it('leads the page with a banner that counts the candidates and opens the review', async () => {
    const user = userEvent.setup()
    renderGuidelines({ candidates: CANDIDATES })

    const banner = await screen.findByRole('heading', { name: '새 지침 후보 3개' })
    const saved = await screen.findByRole('region', { name: '지침 목록' })
    // Above the list: the list FOLLOWS the banner.
    expect(banner.compareDocumentPosition(saved) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Nothing is listed until the owner asks for the review.
    expect(screen.queryByRole('region', { name: '후보 지침' })).toBeNull()
    const sheet = await openReview(user)
    expectAt(sheet, 1, 3)
  })

  // GUIDE-27: everything that passes is saved 전역, in one go.
  it('accepts the whole queue as 전역 guidelines', async () => {
    const user = userEvent.setup()
    const creates: FakeGuidelinesOptions['creates'] = []
    renderGuidelines({ candidates: CANDIDATES, creates })

    await user.click((await openReview(user)).getByRole('button', { name: '전부 수락' }))

    await waitFor(() => expect(creates).toHaveLength(3))
    expect(creates.map((call) => call.text)).toEqual([
      '여기 너무 광고 같아',
      '존댓말로 써줘',
      '문단을 짧게',
    ])
    // Each one carries its own row's id and the global scope, which takes no template ids.
    expect(creates.map((call) => call.fromCandidateId)).toEqual([
      'candidate-repeated',
      'candidate-once',
      'candidate-orphan',
    ])
    expect(creates.every((call) => call.scope === ProtoGuidelineScope.GLOBAL)).toBe(true)
    expect(creates.every((call) => call.templateIds.length === 0)).toBe(true)
    expect(creates.every((call) => call.fields.length === 0)).toBe(true)
    // A candidate has no title and the bulk path asks for none (GUIDE-46).
    expect(creates.every((call) => call.title === undefined)).toBe(true)
    expect(
      await screen.findByText('3개를 지침으로 저장했어요. 0개는 그대로 남았어요.'),
    ).toBeInTheDocument()
    const list = await section('지침 목록')
    await waitFor(() => expect(list.getByText('여기 너무 광고 같아')).toBeInTheDocument())
  })

  // GUIDE-27: one refusal must not hold back the rest, and it has to say which row it was.
  it('keeps a refused candidate with its reason and saves the rest', async () => {
    const user = userEvent.setup()
    const creates: FakeGuidelinesOptions['creates'] = []
    renderGuidelines({
      // The middle one is already a saved rule, so the server refuses exactly that create.
      candidates: [
        { id: 'candidate-fresh', text: '가격을 지어내지 않기' },
        { id: 'candidate-dupe', text: '없는 사실을 쓰지 않기' },
        { id: 'candidate-last', text: '문단을 짧게' },
      ],
      creates,
    })

    await user.click((await openReview(user)).getByRole('button', { name: '전부 수락' }))

    // The walk did not abort at the refusal: all three were attempted, two saved.
    await waitFor(() => expect(creates).toHaveLength(3))
    expect(
      await screen.findByText('2개를 지침으로 저장했어요. 1개는 그대로 남았어요.'),
    ).toBeInTheDocument()
    // The two that saved left the queue; the refused one is the only one left to review, with
    // its reason on it.
    await waitFor(() => expectAt(review(), 1, 1))
    const refused = await candidateRow('없는 사실을 쓰지 않기')
    expect(refused.getByText('이미 같은 지침이 있어요.')).toBeInTheDocument()
  })

  // GUIDE-27: fifty rows at once have no undo, so this one asks — unlike a single 무시.
  it('asks once before dismissing the whole queue and cancels cleanly', async () => {
    const user = userEvent.setup()
    const dismissals: string[] = []
    renderGuidelines({ candidates: CANDIDATES, dismissals })

    await user.click((await openReview(user)).getByRole('button', { name: '전부 거절' }))
    const confirm = () => screen.findByRole('dialog', { name: '후보 3개를 전부 거절할까요?' })
    const dialog = within(await confirm())
    await user.click(dialog.getByRole('button', { name: '취소' }))
    expect(dismissals).toEqual([])

    await user.click(review().getByRole('button', { name: '전부 거절' }))
    await user.click(within(await confirm()).getByRole('button', { name: '전부 거절' }))

    await waitFor(() => expect(dismissals).toHaveLength(3))
    expect(dismissals).toEqual(['candidate-repeated', 'candidate-once', 'candidate-orphan'])
    expect(await screen.findByText('3개를 거절했어요.')).toBeInTheDocument()
  })

  // A1/A2: the review order and the occurrence count, and nothing asked of a model. Guide: one
  // candidate per screen, a progress count, 넘기기 to the next and round again past the last.
  it('reviews the pending candidates one at a time in review order with their occurrence count', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    renderGuidelines({ candidates: CANDIDATES }, calls)

    const sheet = await openReview(user)
    const shown = async () => (await section('후보 지침')).getAllByRole('listitem')
    expect(await shown()).toHaveLength(1)
    expectAt(sheet, 1, 3)
    expect(within((await shown())[0]).getByText('여기 너무 광고 같아')).toBeInTheDocument()
    expect(within((await shown())[0]).getByText('5번 요청함')).toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: '넘기기' }))
    expectAt(sheet, 2, 3)
    expect(within((await shown())[0]).getByText('존댓말로 써줘')).toBeInTheDocument()
    // A single sighting shows no count: the count exists to mark a repeat.
    expect(within((await shown())[0]).queryByText('1번 요청함')).not.toBeInTheDocument()
    await user.click(sheet.getByRole('button', { name: '넘기기' }))
    await user.click(sheet.getByRole('button', { name: '넘기기' }))
    expectAt(sheet, 1, 3)

    // A12: reading the section calls no provider and enqueues nothing ([I5]).
    const allowed = [
      'InitializeDefaultSelections',
      'GetMe',
      'GetMyPlan',
      'ListGuidelines',
      'ListGuidelineCandidates',
      'ListAuthoringSummaries',
      'ListTemplates',
      // The page's header draws the 지침 ring 홈 draws, from the same reads 홈 makes.
      'ListVoices',
      'ListMemories',
      'ListModels',
      'GetSelections',
    ]
    expect(calls.filter((call) => !allowed.includes(call))).toEqual([])
  })

  // A11: a deleted post leaves the candidate listed with its text and no link.
  it('names the source post as a link, or says it is gone', async () => {
    const user = userEvent.setup()
    renderGuidelines({ candidates: CANDIDATES })

    await reviewTo(user, '여기 너무 광고 같아')
    const repeated = await candidateRow('여기 너무 광고 같아')
    expect(repeated.getByRole('link', { name: '요청한 글 보기' })).toHaveAttribute(
      'href',
      '/posts/post-1',
    )
    await reviewTo(user, '문단을 짧게')
    const orphan = await candidateRow('문단을 짧게')
    expect(orphan.queryByRole('link')).not.toBeInTheDocument()
    expect(orphan.getByText('요청한 글이 삭제됐어요')).toBeInTheDocument()
  })

  // A5: scope is chosen at APPROVAL, 전역 preselected, and the save goes through the standard
  // create RPC with exactly the chosen scope.
  it('approves through the create with the chosen scope and takes the row out of the section', async () => {
    const user = userEvent.setup()
    const creates: FakeGuidelinesOptions['creates'] = []
    renderGuidelines({ candidates: CANDIDATES, creates })

    const dialog = await approve(user, '여기 너무 광고 같아')
    expect(dialog.getByLabelText('지침')).toHaveValue('여기 너무 광고 같아')
    // 전역 is preselected: a rule applies everywhere unless the user narrows it — to templates or
    // to 분야, the shared control's three choices.
    expect(dialog.getByRole('tab', { name: '전역' })).toHaveAttribute('aria-selected', 'true')
    expect(dialog.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      '전역',
      '특정 템플릿',
      '특정 분야',
    ])
    // A candidate carries no title, so the approval's title field opens empty (GUIDE-46).
    expect(dialog.getByLabelText('제목')).toHaveValue('')
    await user.type(dialog.getByLabelText('제목'), '광고 같은 문장')
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))

    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toMatchObject({
      title: '광고 같은 문장',
      text: '여기 너무 광고 같아',
      scope: ProtoGuidelineScope.GLOBAL,
      templateIds: [],
    })
    // The approval names the row it approves rather than relying on the text match alone.
    expect(creates[0].fromCandidateId).toBe('candidate-repeated')
    // The approved candidate leaves the review — the same place now shows the next of the two
    // left — and the rule appears in the saved list: one create invalidated both, because an
    // approval moves a row from one to the other.
    await waitFor(() => expectAt(review(), 1, 2))
    expect(review().queryByText('여기 너무 광고 같아')).toBeNull()
    const saved = await section('지침 목록')
    expect(saved.getAllByRole('listitem')).toHaveLength(4)
    // The approval named it, so its closed row shows the title (GUIDE-46).
    expect(saved.getByText('광고 같은 문장')).toBeInTheDocument()
  })

  // A5 with a narrowed scope, and A7's edit path: an edited approval carries the candidate id,
  // because its text can no longer be matched.
  it('carries the candidate id and the narrowed scope when the text was edited first', async () => {
    const user = userEvent.setup()
    const creates: FakeGuidelinesOptions['creates'] = []
    renderGuidelines({ candidates: CANDIDATES, creates })

    const dialog = await approve(user, '여기 너무 광고 같아')
    await user.clear(dialog.getByLabelText('지침'))
    await user.type(dialog.getByLabelText('지침'), '광고처럼 읽히는 문장을 쓰지 않기')
    await user.click(dialog.getByRole('tab', { name: '특정 템플릿' }))
    await user.click(dialog.getByRole('checkbox', { name: '무인가게 리뷰' }))
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))

    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toMatchObject({
      text: '광고처럼 읽히는 문장을 쓰지 않기',
      scope: ProtoGuidelineScope.TEMPLATES,
      templateIds: ['template-review'],
      fromCandidateId: 'candidate-repeated',
    })
  })

  // A7: a candidate longer than the guideline bound opens for editing with the live remaining
  // count, and approving it unedited is REFUSED by the server rather than truncated.
  it('counts down on a candidate past the guideline bound and relays the refusal', async () => {
    const user = userEvent.setup()
    const long = '가'.repeat(340)
    const creates: FakeGuidelinesOptions['creates'] = []
    renderGuidelines({ candidates: [{ id: 'candidate-long', text: long }], creates })

    const dialog = await approve(user, long)
    // 340 - 300: the count goes negative rather than clamping, so it says how much to cut.
    expect(dialog.getByText('40자 초과')).toBeInTheDocument()
    // The recorded text was never truncated — it is all still here to shorten.
    expect(dialog.getByLabelText('지침')).toHaveValue(long)

    // Saving it unedited reaches no create at all: the client's own field rule stops it, and the
    // server's bound is the one that would refuse it if this check were bypassed.
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))
    expect(screen.getByRole('dialog', { name: '지침으로 승인' })).toBeInTheDocument()
    expect(creates).toHaveLength(0)

    // Shortened, it saves — the correction was kept rather than lost at recording time.
    await user.clear(dialog.getByLabelText('지침'))
    await user.type(dialog.getByLabelText('지침'), '문단을 짧게')
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))
    await waitFor(() => expect(creates).toHaveLength(1))
    expect(creates[0]).toMatchObject({ text: '문단을 짧게', fromCandidateId: 'candidate-long' })
  })

  // A8: the account cap refusal keeps the candidate pending, and the dialog stays open with the
  // draft so nothing typed is lost.
  it('keeps the candidate pending when the account guideline cap refuses the approval', async () => {
    const user = userEvent.setup()
    renderGuidelines({ candidates: CANDIDATES, createAtCap: true })

    const dialog = await approve(user, '존댓말로 써줘')
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))

    await waitFor(() => expect(dialog.getByText(/100/)).toBeInTheDocument())
    expect(screen.getByRole('dialog', { name: '지침으로 승인' })).toBeInTheDocument()
    // Still three waiting, and still on the one that was refused.
    expectAt(review(), 2, 3)
    expect(await candidateRow('존댓말로 써줘')).toBeTruthy()
  })

  // A6: 무시 marks the row and removes it from the section, with no confirmation — nothing is
  // destroyed, and the row is kept server-side to stop the instruction being recorded again.
  it('dismisses a candidate without a confirmation dialog', async () => {
    const user = userEvent.setup()
    const dismissals: string[] = []
    renderGuidelines({ candidates: CANDIDATES, dismissals })

    await reviewTo(user, '존댓말로 써줘')
    const once = await candidateRow('존댓말로 써줘')
    await user.click(once.getByRole('button', { name: '무시' }))

    await waitFor(() => expect(dismissals).toEqual(['candidate-once']))
    expect(screen.queryByRole('dialog', { name: '지침으로 승인' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('존댓말로 써줘')).not.toBeInTheDocument())
  })

  // A duplicate refusal is not silent: no create can ever succeed with that text, so the dialog
  // says why and re-reads the list — the usual way to reach this is another tab having saved it,
  // which also approved this candidate.
  it('says the rule already exists when the approval is refused as a duplicate', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    renderGuidelines({ candidates: CANDIDATES, createDuplicates: true }, calls)

    const dialog = await approve(user, '존댓말로 써줘')
    const before = calls.filter((call) => call === 'ListGuidelineCandidates').length
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))

    expect(await screen.findByText(/이미 같은 지침이 있어요/)).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: '지침으로 승인' })).toBeInTheDocument()
    await waitFor(() =>
      expect(calls.filter((call) => call === 'ListGuidelineCandidates').length).toBeGreaterThan(
        before,
      ),
    )
  })

  // The previous attempt's refusal goes with its draft: reopening must not show a "too long"
  // or cap message under text that no longer provoked it.
  it('clears a previous refusal when the approval dialog is reopened', async () => {
    const user = userEvent.setup()
    renderGuidelines({ candidates: CANDIDATES, createAtCap: true })

    let dialog = await approve(user, '존댓말로 써줘')
    await user.click(dialog.getByRole('button', { name: '지침으로 저장' }))
    await waitFor(() => expect(dialog.getByText(/100/)).toBeInTheDocument())
    await user.click(dialog.getByRole('button', { name: '취소' }))

    dialog = await approve(user, '존댓말로 써줘')
    expect(dialog.queryByText(/100/)).not.toBeInTheDocument()
  })

  // A9: the full queue is the one thing an empty result cannot say.
  it('says the queue is full even with no candidates listed', async () => {
    const user = userEvent.setup()
    renderGuidelines({ candidates: [], candidateQueueFull: true })

    await openReview(user)
    const list = await section('후보 지침')
    expect(list.getByText(/후보가 가득 차서/)).toBeInTheDocument()
    expect(list.queryAllByRole('listitem')).toHaveLength(0)
    // Nothing to accept or reject in bulk when there is no row to move.
    expect(list.queryByRole('button', { name: '전부 수락' })).not.toBeInTheDocument()
    expect(list.queryByRole('button', { name: '전부 거절' })).not.toBeInTheDocument()
  })

  // GUIDE-22, F3: the banner says the queue is full, so a full queue is seen without opening the
  // review.
  it('says the queue is full on the banner', async () => {
    renderGuidelines({ candidates: [], candidateQueueFull: true })

    expect(
      await screen.findByRole('heading', { name: '새 지침 후보 0개 · 가득 참' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: '새 지침 후보' })).toBeNull()
  })

  // Nothing waiting and room to record is the ordinary state: no banner, no words about it.
  it('renders no section when nothing is waiting', async () => {
    renderGuidelines({ candidates: [] })
    await screen.findByRole('heading', { level: 1, name: '지침' })
    expect(screen.queryByRole('button', { name: '하나씩 보기' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '후보 지침' })).not.toBeInTheDocument()
  })

  // The saved list above owns the page's error state; the candidates are an addition to this
  // screen, not its subject, so their failure adds no second error region.
  it('renders no section when the candidate list cannot be read', async () => {
    renderGuidelines({ candidateListFails: true })
    expect(await screen.findByRole('region', { name: '지침 목록' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '하나씩 보기' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '후보 지침' })).not.toBeInTheDocument()
  })

  // A candidate arrives from a revision the user ran in another tab, so a cached empty list is
  // the wrong answer to "what is waiting for me".
  it('re-reads the candidate list on mount rather than trusting a fresh cache entry', async () => {
    const calls: string[] = []
    const { queryClient, transport } = renderGuidelines({ candidates: CANDIDATES }, calls)
    await screen.findByRole('heading', { name: '새 지침 후보 3개' })
    await waitFor(() =>
      expect(calls.filter((call) => call === 'ListGuidelineCandidates')).toHaveLength(1),
    )
    expect(queryClient.getQueryData(['guideline-candidates', transport, USER.id])).toBeDefined()
  })
})

// TMPL-61: the template request's 지침 만들기 lands here with `?new=1`, which opens an empty new
// guideline at once; closing it drops the parameter so a reload does not open it again.
describe('/guidelines?new=1', () => {
  it('opens the AI guideline draft without generating work and drops the parameter on close', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const { router } = renderAppAt('/guidelines?new=1', {
      user: USER,
      calls,
      providers: {
        models: [
          { providerId: 'stub', modelId: 'recommended', label: '추천 AI', stages: [Stage.WRITE] },
        ],
        selections: [{ stage: Stage.WRITE, providerId: 'stub', modelId: 'recommended' }],
      },
    })
    const sheet = await screen.findByRole('dialog', {
      name: '마음에 드는 지침, 함께 만들어요',
    })
    expect(within(sheet).queryByLabelText('지침')).not.toBeInTheDocument()
    expect(await within(sheet).findByRole('button', { name: '8가지 추천받기' })).toBeEnabled()
    await waitFor(() => expect(calls).toContain('ListAuthoringSummaries'))
    expect(calls.filter((call) => /^(Start|Analyze|Create|SaveAuthoring)/.test(call))).toEqual([])

    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: '마음에 드는 지침, 함께 만들어요' }),
      ).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(router.state.location.search).toEqual({}))
  })
})

describe('directory removal keyboard focus', () => {
  const owned: FakeGuidelineRow[] = ['First', 'Middle', 'Last'].map((name) => ({
    id: `focus-${name.toLowerCase()}`,
    text: `Owned ${name}`,
  }))
  const defaultRows = ['First', 'Last'].map((name) => ({
    key: `focus-${name.toLowerCase()}`,
    name: `Default ${name}`,
    text: `Rule ${name}`,
  }))

  /** The page, or with `inEditor` the editor over a saved post, whose guideline Sheet embeds the
   *  same directory. */
  function mountFocusDirectory({
    guidelines = owned,
    defaults = [] as NonNullable<FakeGuidelinesOptions['defaults']>,
    holdReread = false,
    refuseDelete = false,
    holdSwitch = false,
    refuseSwitch = false,
    inEditor = false,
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
      guidelines: { guidelines, defaults: defaults, refuseDefaultSwitch: refuseSwitch },
      ...(inEditor ? { posts: { posts: [EDITOR_POST] } } : {}),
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
    return {
      ...renderAppAt(inEditor ? '/posts/saved' : '/guidelines', { transport }),
      releaseReread,
      releaseSwitch,
    }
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

  async function stopByKeyboard(user: ReturnType<typeof userEvent.setup>, name: string) {
    const target = await focusRow(user, name)
    target.getByRole('button', { name: `${name} 적용 안함` }).focus()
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

  // On the page, with no row left, focus falls to the first 기본 지침 checkbox, or to the docked
  // 새 지침 when the kind has none to show.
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

  // GUIDE-20: on the page a 기본 지침 switched off stays where it was, so its checkbox keeps the
  // keyboard while the switch is saved, and after it — refused or not.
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

  /** In the editor's guideline Sheet the 기본 지침 in use are rows, so 적용 안함 removes one and
   *  focus is recovered as for a deleted rule; with no row left it lands on the Sheet's 기본 지침. */
  describe('in the editor’s guideline Sheet', () => {
    afterEach(() => {
      resetEditorTest()
      sessionStorage.clear()
    })

    it.each([
      {
        name: 'Default First',
        defaults: [defaultRows[0]],
        guidelines: [owned[0]],
        next: 'Owned First',
      },
      { name: 'Default Last', defaults: defaultRows, guidelines: [], next: 'Default First' },
      { name: 'Default First', defaults: [defaultRows[0]], guidelines: [], next: null },
    ])(
      'recovers the keyboard position after disabling $name with next $next',
      async ({ name, defaults, guidelines, next }) => {
        const user = userEvent.setup()
        mountFocusDirectory({ guidelines, defaults, inEditor: true })
        const sheet = within(await openGuidelineSheet(user))
        await stopByKeyboard(user, name)
        await waitFor(() => expect(queryDisclosure(name)).toBeNull())
        expect(
          next ? getDisclosure(next) : sheet.getByRole('button', { name: '기본 지침' }),
        ).toHaveFocus()
      },
    )

    it('recovers on optimistic removal before the switch settles and preserves moved focus', async () => {
      const user = userEvent.setup()
      const { queryClient, releaseSwitch } = mountFocusDirectory({
        guidelines: [owned[0]],
        defaults: [defaultRows[0]],
        holdSwitch: true,
        inEditor: true,
      })
      const sheet = within(await openGuidelineSheet(user))
      await stopByKeyboard(user, 'Default First')
      await waitFor(() => expect(queryDisclosure('Default First')).toBeNull())
      expect(getDisclosure('Owned First')).toHaveFocus()
      const target = sheet.getByRole('button', { name: '기본 지침' })
      target.focus()
      await act(async () => releaseSwitch())
      await act(() => queryClient.invalidateQueries())
      expect(target).toHaveFocus()
      target.blur()
      await act(() => queryClient.invalidateQueries())
      expect(document.body).toHaveFocus()
    })

    it('keeps optimistic refusal rollback/messages and cancels any later stale move', async () => {
      const user = userEvent.setup()
      const { queryClient, releaseSwitch } = mountFocusDirectory({
        guidelines: [owned[0]],
        defaults: [defaultRows[0]],
        holdSwitch: true,
        refuseSwitch: true,
        inEditor: true,
      })
      const sheet = within(await openGuidelineSheet(user))
      await stopByKeyboard(user, 'Default First')
      await waitFor(() => expect(queryDisclosure('Default First')).toBeNull())
      expect(getDisclosure('Owned First')).toHaveFocus()
      const target = sheet.getByRole('button', { name: '기본 지침' })
      target.focus()
      await act(async () => releaseSwitch())
      expect(await screen.findByText('기본 지침을 찾을 수 없어요.')).toBeInTheDocument()
      expect(queryDisclosure('Default First')).toBeInTheDocument()
      expect(target).toHaveFocus()
      target.blur()
      await act(() => queryClient.invalidateQueries())
      expect(document.body).toHaveFocus()
    })
  })
})
