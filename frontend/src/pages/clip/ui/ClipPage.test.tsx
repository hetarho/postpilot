import { clipGuideTo, clipGuideToActions } from '@/test/clip-preparation'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Code } from '@connectrpc/connect'
import { initializeI18n } from '@/app/providers/i18n'
import { connectAppError } from '@/test/app-error'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderAppAt } from '@/test/app'
import type { FakeClipProject, FakeClipsOptions } from '@/test/clips'
import { clipProjectsKey, type ClipProjectDraft } from '@/entities/clip-project'
import { readSourceManifest } from '@/features/upload-clip-sources'
import { discardClipDraftQueues } from '@/features/edit-clip-project'
import { clipDraftState } from '@/features/edit-clip-project/model/clip-draft-queue'
import { putBlobWithProgress } from '@/shared/lib/upload'
import { clipStep, findCurrentClipStep, rememberClipStep } from '@/test/clip-steps'

vi.mock('@/features/upload-clip-sources/model/manifest', async (original) => ({
  ...(await original<object>()),
  readSourceManifest: vi.fn(),
}))
vi.mock('@/shared/lib/upload', async (original) => ({
  ...(await original<object>()),
  putBlobWithProgress: vi.fn(),
}))
const PLACE_BODY =
  '<clip version="1"><field id="place" label="장소" required="true">어디인가요?</field>' +
  '<text id="hook" kind="fixed" role="hook" basis="output-start"/>' +
  '<text id="ending" kind="fixed" role="ending" basis="output-end"/></clip>'
const template = { id: 'template', name: '여행', compositionBody: PLACE_BODY }
const inputs = { values: { place: '제주도' }, items: {}, associations: [] }
const project: FakeClipProject = {
  id: 'project',
  title: '제주 여행',
  videoTemplateId: template.id,
  ratio: 'vertical',
  targetDurationMs: 30000,
  disclosure: 'ad',
  composition: {
    snapshot: { version: 1, body: PLACE_BODY, templateId: template.id },
    inputs,
  },
  compositionInputs: inputs,
}
const mount = (path: string, clips: FakeClipsOptions = {}) =>
  renderAppAt(path, {
    user: { id: 'alice' },
    clips: {
      templates: [{ ...template }],
      projects: [project],
      ...clips,
    },
  })
/** The settings autosave's answer has reached the form: the queue is dry and its last save
 *  landed. The status line no longer says 저장됨 (owner 2026-11-16), so this reads the queue. */
const saveLanded = (projectId = project.id) =>
  waitFor(() => expect(clipDraftState(projectId)).toBe('saved'), { timeout: 4000 })
afterEach(() => {
  vi.restoreAllMocks()
  // The settings autosave queue is module state that outlives its form on purpose (CLIP-39), so
  // an unsent draft would leak into the next test the way it would leak into the next session.
  discardClipDraftQueues()
  sessionStorage.clear()
  initializeI18n('ko')
})
describe('clip directory and setup', () => {
  it('asks for another template only when the one it names is gone', async () => {
    // CLIP-146: 없음 is the normal selection, and the detached message belongs
    // to a project whose named template was deleted.
    const view = mount('/clips/project', {
      projects: [{ ...project, videoTemplateId: '' }],
    })
    await clipGuideTo('template')
    expect(await screen.findByRole('button', { name: /^없음/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.queryByText(/연결된 영상 템플릿이 없어요/)).not.toBeInTheDocument()
    view.unmount()
    mount('/clips/project', { projects: [{ ...project, videoTemplateId: 'deleted' }] })
    await clipGuideTo('template')
    expect(await screen.findByText(/연결된 영상 템플릿이 없어요/)).toBeInTheDocument()
  })

  it('autosaves disclosure visibility independently and restores it after reopening', async () => {
    const user = userEvent.setup()
    const updates: ClipProjectDraft[] = []
    // The retained disclosure is offered on a project with no outline snapshot.
    // It names no template: an unanswered required field would hold 내용 and the way to 스타일.
    const bare = { ...project, composition: undefined, videoTemplateId: '' }
    const { router } = mount('/clips/project', { projectWrites: updates, projects: [bare] })
    await clipGuideTo('style')
    const toggle = await screen.findByRole('checkbox', { name: '영상에 광고·협찬 표시' })
    expect(toggle).toBeChecked()
    await user.click(toggle)
    await waitFor(() =>
      expect(updates).toContainEqual(
        expect.objectContaining({ hideDisclosure: true, disclosure: 'ad' }),
      ),
    )
    await router.navigate({ to: '/clips' })
    await router.navigate({ to: '/clips/$clipId', params: { clipId: 'project' } })
    await clipGuideTo('style')
    expect(await screen.findByRole('checkbox', { name: '영상에 광고·협찬 표시' })).not.toBeChecked()
    await clipGuideTo('style')
    await user.click(screen.getByRole('checkbox', { name: '영상에 광고·협찬 표시' }))
    await waitFor(() =>
      expect(updates).toContainEqual(
        expect.objectContaining({ hideDisclosure: false, disclosure: 'ad' }),
      ),
    )
  })
  it('guards authenticated routes and does not load clips without a session', async () => {
    const calls: string[] = []
    const { router } = renderAppAt('/clips', { calls })
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(calls).not.toContain('ListClipProjects')
  })
  it('lists the persisted metadata and navigates to a ratio-immutable project', async () => {
    const user = userEvent.setup()
    mount('/clips')
    // Guide: the directory is one region holding 이어서 쓰기 and the status groups.
    const list = within(await screen.findByRole('region', { name: '저장된 클립' }))
    const link = await list.findByRole('link', { name: /제주 여행/ })
    // The row carries the badge, the template and a relative time; a 9:16 project names no
    // ratio, since every new clip is vertical (CLIP-41). The target duration lives on the
    // project's own screen.
    expect(link).toHaveTextContent('초안')
    expect(link).not.toHaveTextContent('9:16')
    await waitFor(() => expect(link).toHaveTextContent('여행'))
    expect(screen.queryByRole('link', { name: '새 클립' })).not.toBeInTheDocument()
    await user.click(link)
    await clipGuideTo('content')
    expect(await screen.findByLabelText('클립 제목')).toHaveValue('제주 여행')
    expect(screen.queryByRole('combobox', { name: /^화면 비율/ })).not.toBeInTheDocument()
    await clipGuideTo('style')
    expect(screen.getByText(/화면 비율은 바꿀 수 없어요/)).toBeInTheDocument()
  })
  it('handles empty and failed directories', async () => {
    const empty = mount('/clips', { projects: [] })
    expect(
      await screen.findByText('아직 영상이 없어요. 아래 + 새 영상에서 만들 수 있어요.'),
    ).toBeInTheDocument()
    empty.unmount()
    mount('/clips', { projectListFails: true })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument()
  })
  it('mints the clip on its first save with no channel, keeping the screen and caret', async () => {
    const calls: string[] = []
    const projectWrites: ClipProjectDraft[] = []
    const { router } = mount('/clips/new', { calls, projectWrites })
    // The same guide as a saved project, opening on 영상 종류, with nothing that creates it.
    const progress = await screen.findByRole('navigation', { name: '클립 단계' })
    expect(within(progress).getByRole('button', { name: '영상 종류' })).toHaveAttribute(
      'aria-current',
      'step',
    )
    expect(screen.queryByRole('button', { name: '클립 만들기' })).not.toBeInTheDocument()
    expect(calls).not.toContain('CreateClipProject')
    const user = userEvent.setup()
    await clipGuideTo('content')
    const title = await screen.findByLabelText('클립 제목')
    await user.type(title, '새 경험')
    await waitFor(() => expect(router.state.location.pathname).toBe('/clips/clip-1'), {
      timeout: 4000,
    })
    expect(calls.filter((c) => c === 'CreateClipProject')).toHaveLength(1)
    expect(projectWrites[0]).toMatchObject({
      title: '새 경험',
      ratio: 'vertical',
      targetDurationMs: 0,
    })
    // The address change keeps the guide screen in use and the caret where it was (CLIP-130).
    const minted = await screen.findByLabelText('클립 제목')
    expect(minted).toHaveValue('새 경험')
    await waitFor(() => expect(minted).toHaveFocus())
    expect(
      within(screen.getByRole('navigation', { name: '클립 단계' })).getByRole('button', {
        name: '내용',
      }),
    ).toHaveAttribute('aria-current', 'step')
    await user.type(minted, '들')
    expect(minted).toHaveValue('새 경험들')
    // Back returns to where the creation started, never to an unminted page.
    router.history.back()
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/clips/new'))
  })
  it('sends edits made while the mint is in flight as the next update, never a second create', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const calls: string[] = []
    const projectWrites: ClipProjectDraft[] = []
    const { router } = mount('/clips/new', {
      calls,
      projectWrites,
      projectCreateGate: () => held,
    })
    const user = userEvent.setup()
    await clipGuideTo('content')
    const title = await screen.findByLabelText('클립 제목')
    await user.type(title, '첫')
    await waitFor(() => expect(calls).toContain('CreateClipProject'), { timeout: 4000 })
    await user.type(title, ' 기록')
    // The edit made during the flight waits for the create rather than racing it.
    await new Promise((resolve) => setTimeout(resolve, 1200))
    expect(calls.filter((c) => c === 'CreateClipProject')).toHaveLength(1)
    release()
    await waitFor(() => expect(router.state.location.pathname).toBe('/clips/clip-1'))
    await waitFor(() => expect(calls).toContain('UpdateClipProject'), { timeout: 4000 })
    expect(calls.filter((c) => c === 'CreateClipProject')).toHaveLength(1)
    expect(await screen.findByLabelText('클립 제목')).toHaveValue('첫 기록')
  })
  it('keeps directory and workspace free of group chrome and gives direct records a named history return', async () => {
    const directory = mount('/clips')
    await screen.findByRole('region', { name: '저장된 클립' })
    expect(screen.queryByRole('navigation', { name: '영상 메뉴' })).toBeNull()
    expect(document.querySelector('aside')).toBeNull()
    directory.unmount()
    mount('/clips/project')
    await clipGuideTo('content')
    await screen.findByLabelText('클립 제목')
    expect(screen.queryByRole('navigation', { name: '영상 메뉴' })).toBeNull()
    expect(document.querySelector('aside')).toBeNull()
    // One chrome group (CLIP-37) holding no step control; the guided row stands under it
    // (CLIP-36, THEME-39).
    const back = screen.getByRole('link', { name: '영상으로 돌아가기' })
    expect(back).toHaveAttribute('href', '/clips')
    const steps = screen.getByRole('navigation', { name: '클립 단계' })
    // The row's one secondary action is the ⋯ menu, never a bare delete button (CLIP-37).
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument()
    const menu = screen.getByRole('button', { name: '영상 메뉴' })
    expect(back.parentElement).toBe(menu.parentElement!.parentElement!.parentElement)
    expect(back.parentElement!.contains(steps)).toBe(false)
    expect(menu.compareDocumentPosition(steps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await userEvent.click(menu)
    await userEvent.click(await screen.findByRole('menuitem', { name: '영상 삭제하기' }))
    expect(await screen.findByRole('dialog')).toBeVisible()
  })
  it('gives /clips/new the workspace top row and no lifecycle', async () => {
    mount('/clips/new')
    expect(await screen.findByRole('link', { name: '영상으로 돌아가기' })).toHaveAttribute(
      'href',
      '/clips',
    )
    // The guide follows the template directory read (CLIP-223); a draft with no lifecycle shows
    // no step bar and nothing to delete, and the page's ONE status region is already mounted.
    expect(await screen.findByRole('navigation', { name: '클립 단계' })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: '클립 상태' })).toBeInTheDocument()
    // Its stations after ① are never reached, so none is a control (CLIP-36).
    for (const station of ['관찰', '스토리라인', '다듬기', '완성'])
      expect(
        within(screen.getByRole('navigation', { name: '클립 단계' })).queryByRole('button', {
          name: station,
        }),
      ).not.toBeInTheDocument()
    // The same ⋯ row stands, its delete row disabled saying nothing is saved yet (CLIP-37).
    await userEvent.click(screen.getByRole('button', { name: '영상 메뉴' }))
    const remove = await screen.findByRole('menuitem', { name: /영상 삭제하기/ })
    expect(remove).toHaveAttribute('aria-disabled', 'true')
    expect(remove).toHaveTextContent('아직 저장된 것이 없어요')
    expect(screen.queryByRole('button', { name: '클립 만들기' })).not.toBeInTheDocument()
  })
  it('keeps every local value after a refused mint and offers the save again', async () => {
    const calls: string[] = []
    const { router } = mount('/clips/new', { projectSaveFails: true, calls })
    const user = userEvent.setup()
    await clipGuideTo('kind')
    await user.click(await screen.findByRole('button', { name: /내돈내산이에요/ }))
    await clipGuideTo('content')
    await user.type(await screen.findByLabelText('클립 제목'), '새 경험')
    expect(
      (
        await screen.findAllByText(
          '클립 또는 영상 템플릿의 입력값과 제한을 확인해 주세요.',
          undefined,
          {
            timeout: 4000,
          },
        )
      ).length,
    ).toBeGreaterThan(0)
    expect(screen.getByLabelText('클립 제목')).toHaveValue('새 경험')
    await clipGuideTo('kind')
    expect(screen.getByRole('button', { name: /내돈내산이에요/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const creates = calls.filter((c) => c === 'CreateClipProject').length
    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    await waitFor(() =>
      expect(calls.filter((c) => c === 'CreateClipProject').length).toBeGreaterThan(creates),
    )
    expect(router.state.location.pathname).toBe('/clips/new')
  })
  // A video is one kind of work whichever channel it goes to: the settings no longer offer to
  // move a clip to the other channel (owner 2026-11-16).
  it('offers no channel move in the clip settings', async () => {
    const user = userEvent.setup()
    mount('/clips')
    await user.click(await screen.findByRole('link', { name: /제주 여행/ }))
    await clipGuideTo('sources')
    expect(screen.queryByRole('button', { name: /클립으로 옮기기/ })).not.toBeInTheDocument()
  })
  it('offers no channel move on a completed clip', async () => {
    const delivered = {
      id: 'delivered',
      contentType: 'video/mp4',
      bytes: 5,
      durationMs: 30000,
      createdAt: '2026-10-01T00:00:00Z',
      viewUrl: 'https://test.local/confirmed.mp4',
      downloadUrl: 'https://test.local/confirmed-download.mp4',
    }
    const final = { at: '2026-10-01T00:00:00Z', planRevision: 1, resultId: 'delivered' }
    mount('/clips/project', {
      projects: [
        {
          ...project,
          finalized: final,
          result: delivered,
          editPlanRevision: 1,
          renderedPlanRevision: 1,
        },
      ],
    })
    await screen.findByRole('link', { name: /렌더 \d+ 다운로드/ })
    await clipGuideTo('sources')
    expect(screen.queryByRole('button', { name: /클립으로 옮기기/ })).not.toBeInTheDocument()
  })
  // Once held behind a channel move; with no move left, the save that is held is the typing's own.
  it('keeps setup clean while typing during a held save, so a re-read lands', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    let first = true
    let canonicalTitle = ''
    const writes: ClipProjectDraft[] = []
    const gate = vi.fn(async () => {
      if (first) {
        first = false
        await held
      }
    })
    const view = mount('/clips/project', {
      projectWrites: writes,
      projectSaveGate: gate,
      readProject: (p) => (canonicalTitle ? { ...p, title: canonicalTitle } : p),
    })
    const user = userEvent.setup()
    await clipGuideTo('content')
    const title = await screen.findByLabelText('클립 제목')
    await user.type(title, ' 기록')
    await waitFor(() => expect(gate).toHaveBeenCalled(), { timeout: 4000 })
    await user.type(title, '들')
    release()
    await waitFor(
      () => expect(writes).toContainEqual(expect.objectContaining({ title: '제주 여행 기록들' })),
      { timeout: 4000 },
    )
    await saveLanded()
    canonicalTitle = '서버에서 다시 읽은 제목'
    await view.queryClient.invalidateQueries({
      queryKey: [...clipProjectsKey(view.transport, 'alice'), 'detail', 'project'],
    })
    await waitFor(() => expect(title).toHaveValue(canonicalTitle), { timeout: 3000 })
  })
  it('keeps a legacy square project editable and its rendered download', async () => {
    const writes: ClipProjectDraft[] = []
    // ⑤ was shown last on this browser, so the project opens there (CLIP-36).
    rememberClipStep('project', 'finish')
    mount('/clips/project', {
      projectWrites: writes,
      projects: [
        {
          ...project,
          ratio: 'square',
          result: {
            contentType: 'video/mp4',
            bytes: 5,
            durationMs: 30000,
            createdAt: '2026-10-01T00:00:00Z',
            downloadUrl: 'https://test.local/legacy.mp4',
          },
        },
      ],
    })
    const user = userEvent.setup()
    // ④ carries no download; ⑤ keeps the earlier render's (CLIP-149, CLIP-229).
    expect(await findCurrentClipStep()).toBe('완성')
    expect(await screen.findByRole('link', { name: /다운로드/ })).toHaveAttribute(
      'href',
      'https://test.local/legacy.mp4',
    )
    await user.click(clipStep('생성'))
    await clipGuideTo('content')
    await user.type(await screen.findByLabelText('클립 제목'), ' 기록')
    await clipGuideTo('style')
    expect(screen.getByText('정방형 1:1')).toBeVisible()
    expect(screen.queryByRole('combobox', { name: /^화면 비율/ })).not.toBeInTheDocument()
    await waitFor(() =>
      expect(writes).toContainEqual(
        expect.objectContaining({ ratio: 'square', title: '제주 여행 기록' }),
      ),
    )
  })
  it('updates the title without changing the ratio', async () => {
    const projectWrites: ClipProjectDraft[] = []
    mount('/clips/project', { projectWrites })
    const user = userEvent.setup()
    await clipGuideTo('content')
    const title = await screen.findByLabelText('클립 제목')
    // A project minted before this opens ① with the length it already had (CLIP-130).
    await clipGuideTo('style')
    expect(screen.getByLabelText('목표 길이 (초)')).toHaveValue(30)
    await clipGuideTo('content')
    await user.type(title, ' 기록')
    // Nothing is pressed: the settings save themselves a beat after the typing stops, and the
    // picker does not wait for them (CLIP-39).
    expect(screen.queryByRole('button', { name: '설정 저장' })).not.toBeInTheDocument()
    await clipGuideTo('sources')
    expect(screen.getByLabelText('원본 영상 선택')).toBeEnabled()
    await waitFor(
      () => expect(projectWrites[0]).toMatchObject({ title: '제주 여행 기록', ratio: 'vertical' }),
      { timeout: 4000 },
    )
    await clipGuideTo('sources')
    expect(screen.getByLabelText('원본 영상 선택')).toBeEnabled()
  })
  it('keeps the field usable and focused while its own autosave is in flight', async () => {
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const gate = vi.fn(() => held)
    const writes: ClipProjectDraft[] = []
    mount('/clips/project', { projectSaveGate: gate, projectWrites: writes })
    const user = userEvent.setup()
    await clipGuideTo('content')
    const title = await screen.findByLabelText('클립 제목')
    await user.type(title, ' 기록')
    // The save is on the wire. Disabling the form here would disable the field the owner is
    // typing in, and a browser blurs a control it disables — so a beat after every pause the
    // typing landed nowhere (CLIP-39).
    await waitFor(() => expect(gate).toHaveBeenCalled(), { timeout: 4000 })
    expect(title).toBeEnabled()
    expect(title).toHaveFocus()
    await user.type(title, '들')
    release()
    await waitFor(
      () => expect(writes).toContainEqual(expect.objectContaining({ title: '제주 여행 기록들' })),
      { timeout: 4000 },
    )
    await saveLanded()
    // The keystrokes made during the flight are kept and go out after it, not lost to a refresh
    // from the answer that was already on its way.
    expect(title).toHaveValue('제주 여행 기록들')
    expect(title).toHaveFocus()
  })
  it('lets the owner leave an autosaved project and an unminted one without a dialog', async () => {
    const user = userEvent.setup()
    const { router, unmount } = mount('/clips/project')
    await clipGuideTo('content')
    await user.type(await screen.findByLabelText('클립 제목'), ' 기록')
    // No dialog: there is nothing to lose by leaving a project that saves itself (CLIP-39).
    await user.click(screen.getByRole('link', { name: '영상으로 돌아가기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/clips'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    unmount()

    // Nor on `/clips/new`: its first change is already queued to mint the clip (CLIP-130).
    const created = mount('/clips/new')
    await clipGuideTo('content')
    await user.type(await screen.findByLabelText('클립 제목'), '새 클립')
    await user.click(screen.getByRole('link', { name: '영상으로 돌아가기' }))
    await waitFor(() => expect(created.router.state.location.pathname).toBe('/clips'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it.each(['unknown', 'foreign'])('does not expose %s project metadata', async (id) => {
    mount(`/clips/${id}`, { projects: [{ ...project, id: 'foreign', ownerId: 'bob' }] })
    expect(await screen.findByText('클립 또는 영상 템플릿을 찾을 수 없어요.')).toBeInTheDocument()
    expect(screen.queryByLabelText('클립 제목')).not.toBeInTheDocument()
  })
})
describe('clip page local upload lifecycle', () => {
  async function uploadFixture(options: FakeClipsOptions = {}) {
    const file = new File(['clip'], 'clip.mp4', { type: 'video/mp4' })
    vi.mocked(readSourceManifest).mockResolvedValue([
      {
        filename: file.name,
        contentType: file.type,
        bytes: file.size,
        width: 1920,
        height: 1080,
        durationMs: 1000,
        fingerprint: 'a'.repeat(64),
      },
    ])
    vi.mocked(putBlobWithProgress).mockImplementation(async (_u, _h, _b, progress) => {
      progress(50)
    })
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local-clip')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const view = mount('/clips/project', options)
    await clipGuideTo('sources')
    const input = await screen.findByLabelText('원본 영상 선택')
    await waitFor(() => expect(input).toBeEnabled())
    const disclosure = screen.getByText(/선택한 영상과 들리는 말이 담긴 압축 사본을 OpenRouter/)
    expect(
      disclosure.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const user = userEvent.setup()
    await user.upload(input, file)
    return { ...view, revoke, user, file }
  }
  it('uploads directly, keeps cache byte-free, discards on cancel and revokes previews', async () => {
    const calls: string[] = []
    const sourceRequests: unknown[] = []
    // ② holds 바로 만들기 (CLIP-40); it was shown before, so the row offers it (CLIP-36).
    rememberClipStep('project', 'observe')
    const { queryClient, user, revoke, file } = await uploadFixture({ calls, sourceRequests })
    await waitFor(() => expect(calls).toContain('ConfirmClipSource'))
    // A finished upload is a state, not an event: the status line says nothing about it.
    expect(screen.queryByText('업로드 준비 완료')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: '선택 취소' })).toBeEnabled())
    expect(putBlobWithProgress).toHaveBeenCalledWith(
      expect.stringContaining('https://storage.test/'),
      { 'Content-Type': 'video/mp4', 'If-None-Match': '*' },
      file,
      expect.any(Function),
      expect.any(AbortSignal),
    )
    const json = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
      (_, value: unknown) => (typeof value === 'bigint' ? value.toString() : value),
    )
    expect(json).not.toMatch(/blob:|clip.mp4|storage.test/)
    expect(calls.filter((c) => c === 'CreateClipSourceBatch')).toHaveLength(1)
    expect(calls.filter((c) => c === 'ConfirmClipSource')).toHaveLength(1)
    await clipGuideToActions()
    expect(screen.getByRole('button', { name: '바로 만들기' })).toBeDisabled()
    await userEvent.click(clipStep('생성'))
    await clipGuideTo('sources')
    await user.click(screen.getByRole('button', { name: '선택 취소' }))
    // Back to idle: the status line falls silent and the picker asks for a fresh selection
    // rather than a replacement.
    await waitFor(() =>
      expect(screen.getByRole('status', { name: '클립 상태' })).toHaveTextContent(''),
    )
    await clipGuideTo('sources')
    expect(screen.getByLabelText('원본 영상 선택')).toBeInTheDocument()
    expect(calls).toContain('DiscardClipSourceBatch')
    expect(revoke).toHaveBeenCalledWith('blob:local-clip')
  })
  it('preserves saved settings after confirmation failure and clears the transient batch', async () => {
    const calls: string[] = []
    const { revoke } = await uploadFixture({ confirmFails: true, calls })
    await screen.findByRole('alert')
    await clipGuideTo('content')
    expect(screen.getByLabelText('클립 제목')).toHaveValue(project.title)
    await clipGuideTo('content')
    expect(screen.getByLabelText('장소')).toHaveValue('제주도')
    expect(calls).toContain('DiscardClipSourceBatch')
    expect(revoke).toHaveBeenCalledWith('blob:local-clip')
  })
  it('shows reselection after remount and never deletes asynchronously on unload', async () => {
    const calls: string[] = []
    const { unmount, revoke } = await uploadFixture({ calls })
    await waitFor(() => expect(calls).toContain('ConfirmClipSource'))
    unmount()
    expect(revoke).toHaveBeenCalledWith('blob:local-clip')
    expect(calls).not.toContain('DiscardClipSourceBatch')
    mount('/clips/project')
    expect(await screen.findByRole('status', { name: '클립 상태' })).toHaveTextContent('')
    expect(screen.queryByText('clip.mp4')).not.toBeInTheDocument()
  })
})

it.each(['ko', 'en'] as const)(
  'keeps the refused save and the input to fix on the page after leaving settings in %s',
  async (language) => {
    initializeI18n(language)
    const user = userEvent.setup()
    // ④ was shown last on this browser, so the row offers it from ① (CLIP-36).
    rememberClipStep('project', 'refine')
    mount('/clips/project', {
      projectSaveError: connectAppError('CLIP_COMPOSITION_INVALID', Code.InvalidArgument, {
        element_id: 'menu',
        line: '8',
        reason: 'items_required',
      }),
    })
    const titleLabel = language === 'ko' ? '클립 제목' : 'Clip title'
    await clipGuideTo('content')
    await user.type(await screen.findByRole('textbox', { name: titleLabel }), ' changed')
    await user.click(clipStep(language === 'ko' ? '다듬기' : 'Refine'))
    expect(screen.queryByRole('textbox', { name: titleLabel })).not.toBeInTheDocument()
    const status = screen.getByRole('status', {
      name: language === 'ko' ? '클립 상태' : 'Clip status',
    })
    await waitFor(() =>
      expect(status).toHaveTextContent(language === 'ko' ? '저장이 거절됐어요' : 'Save refused'),
    )
    expect(status).toHaveTextContent('menu')
    expect(status).toHaveTextContent(language === 'ko' ? /항목/ : /item/i)
    expect(status).not.toHaveTextContent(language === 'ko' ? '다시 시도 중' : 'retrying')
    expect(status).not.toHaveClass('truncate')
    expect(status).toHaveClass('text-notice-danger-fg')
    expect(status).not.toHaveTextContent('private backend prose')
    await user.click(clipStep(language === 'ko' ? '관찰' : 'Observe'))
    expect(status).toHaveTextContent('menu')
    await user.click(clipStep(language === 'ko' ? '생성' : 'Create'))
    await clipGuideTo('content')
    expect(await screen.findByRole('textbox', { name: titleLabel })).toHaveValue(
      '제주 여행 changed',
    )
  },
)

it.each(['ko', 'en'] as const)(
  'reports an unavailable autosave as retrying on the page in %s',
  async (language) => {
    initializeI18n(language)
    const user = userEvent.setup()
    // ④ was shown last on this browser, so the row offers it from ① (CLIP-36).
    rememberClipStep('project', 'refine')
    mount('/clips/project', {
      projectSaveError: connectAppError('NETWORK_UNAVAILABLE', Code.Unavailable),
    })
    await clipGuideTo('content')
    await user.type(
      await screen.findByLabelText(language === 'ko' ? '클립 제목' : 'Clip title'),
      ' changed',
    )
    const status = screen.getByRole('status', {
      name: language === 'ko' ? '클립 상태' : 'Clip status',
    })
    await waitFor(() =>
      expect(status).toHaveTextContent(
        language === 'ko' ? '저장하지 못했어요 · 다시 시도 중' : 'Could not save · retrying',
      ),
    )
    expect(status).not.toHaveTextContent(language === 'ko' ? '거절' : 'refused')
    expect(status).toHaveClass('text-notice-danger-fg')
  },
)
