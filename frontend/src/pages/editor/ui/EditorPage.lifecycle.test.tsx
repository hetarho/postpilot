// The editor page's frame: opening a post, a new draft, the delete, the five steps and the one
// status line.
import { afterEach, describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Stage } from '@/shared/api'
import { renderAppAt } from '@/test/app'
import { createFakeAuthTransport } from '@/test/session'
import {
  GUIDE,
  USER,
  guideTo,
  openBrief,
  openStep,
  resetEditorTest,
  stubBrowserImagePipeline,
  currentStep,
  POST_STEPS,
  finalize,
} from '@/test/editor'
import {
  OBSERVATION_FIXTURE,
  OBSERVATIONS_FIXTURE,
  POST_CONTENT_FIXTURE,
  POST_IMAGES_FIXTURE,
} from '@/test/fixtures/postContent'
import { FAKE_STORAGE_ORIGIN, finalizedPostRow } from '@/test/posts'
import type { FakeGenerationStart } from '@/test/jobs'
import { clearCaret } from '@/features/edit-post-content/model/caret-handoff'

afterEach(() => {
  resetEditorTest()
  // Module state, so an unconsumed handoff would leak into the next test.
  clearCaret()
})

describe('opening a post', () => {
  it.each([
    ['/posts/pending', 'GetPost'],
    ['/posts/new', 'ListVoices'],
  ])('retains the named round return while %s waits for its first read', async (path, pending) => {
    const base = createFakeAuthTransport({ user: USER })
    const transport = new Proxy(base, {
      get(target, property) {
        if (property !== 'unary') return Reflect.get(target, property)
        return async (...args: unknown[]) => {
          if ((args[0] as { name: string }).name === pending) await new Promise(() => {})
          return Reflect.apply(target.unary, target, args)
        }
      },
    })
    renderAppAt(path, { transport })
    const back = await screen.findByRole('link', { name: '내 글로 돌아가기' })
    expect(back).toHaveAttribute('href', '/posts')
    expect(back).toHaveAttribute('title', '내 글로 돌아가기')
    expect(screen.getAllByRole('link', { name: '내 글로 돌아가기' })).toHaveLength(1)
  })

  it('restores the title and the memo', async () => {
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ slug: '20260820-jeju', title: '제주 3일', memo: '첫날은 비' }] },
    })

    expect(await screen.findByLabelText('제목')).toHaveValue('제주 3일')
    expect(screen.getByRole('heading', { level: 1, name: '제주 3일' })).toBeInTheDocument()
    expect(screen.getByLabelText('메모')).toHaveValue('첫날은 비')
    // Guide: the story is its screen's one task, written on a raised card.
    expect(screen.getByLabelText('메모')).toHaveClass('bg-card-bg')
    expect(screen.queryByRole('heading', { name: '내보내기' })).not.toBeInTheDocument()
  })

  it('retains a failed paid comparison as a separate result follow-up', async () => {
    const user = userEvent.setup()
    const draftMaterials: Array<{ slug: string; title: string; memo: string }> = []
    const failed = {
      id: 'comparison-job',
      kind: 'model_experiment',
      status: 'failed',
      failureReason: 'MODEL_OUTPUT_INVALID' as const,
    }
    const { router } = renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: {
        draftMaterials,
        posts: [
          {
            slug: '20260820-jeju',
            status: 'review',
            content: POST_CONTENT_FIXTURE,
            activeJob: failed,
            pendingExperimentId: 'experiment-pending',
          },
        ],
      },
      jobs: { jobs: [failed] },
    })

    await screen.findByRole('navigation', { name: POST_STEPS })
    // Independent tests are not an ordinary post job; their retained result stays reachable.
    expect(screen.queryByText('AI 결과 형식을 읽을 수 없어요.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument()

    await openStep(user, '생성')
    fireEvent.change(screen.getByLabelText('메모'), { target: { value: '마지막 기록' } })
    // The retained result rides with ②'s writing actions (POST-53).
    await openStep(user, '관찰')
    const retained = await screen.findByRole('link', { name: 'A/B 결과 확인' })
    expect(retained).toHaveAttribute(
      'href',
      '/tests/records/experiment-pending?source=20260820-jeju',
    )
    await user.click(retained)
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/tests/records/experiment-pending'),
    )
    expect(router.state.location.search.source).toBe('20260820-jeju')
    expect(draftMaterials.at(-1)?.memo).toBe('마지막 기록')
  })

  // Someone else's slug is 403, not 404 (POST-3).
  it('reports a slug that belongs to someone else as theirs, not as missing', async () => {
    renderAppAt('/posts/20260101-hers', {
      user: USER,
      posts: { foreign: ['20260101-hers'] },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('다른 사람의 글이에요')
    expect(screen.getByRole('link', { name: '내 글로 돌아가기' })).toHaveAttribute(
      'title',
      '내 글로 돌아가기',
    )
  })

  it('reports an unknown slug as missing', async () => {
    renderAppAt('/posts/20260101-ghost', { user: USER })

    expect(await screen.findByRole('alert')).toHaveTextContent('없는 글이에요')
    expect(screen.getByRole('link', { name: '내 글로 돌아가기' })).toHaveAttribute(
      'title',
      '내 글로 돌아가기',
    )
    // Only a failure that is not an answer is worth asking again.
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument()
  })
})

// Real timers on template: these walk the whole flow through the router, and
// @testing-library's async helpers look for jest's fake-timer API, so vitest's is
// invisible to them and every `waitFor` would spin on a clock nothing advances. The
// debounce window itself is covered by features/save-draft's own tests.
describe('the delete control', () => {
  // POST-27: an existing post is deleted from its own editor, a row of the top row's ⋯ menu.
  it('offers the delete row in the menu on a saved post', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ slug: '20260820-jeju', title: '제주 3일' }] },
    })

    await user.click(await screen.findByRole('button', { name: '글 메뉴' }))
    const row = await screen.findByRole('menuitem', { name: '글 삭제하기' })
    expect(row).not.toHaveAttribute('aria-disabled')
  })

  // A draft with no slug has nothing to delete: the row stands disabled and says why.
  it('holds the delete row on /posts/new', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/new', { user: USER })

    expect(await screen.findByLabelText('제목')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '글 메뉴' }))
    const row = await screen.findByRole('menuitem', { name: '글 삭제하기' })
    expect(row).toHaveAttribute('aria-disabled', 'true')
    expect(row).toHaveAccessibleDescription('아직 저장되지 않아 지울 글이 없어요.')
  })
})

describe('a new draft', () => {
  /** The debounce plus room for the create round trip. */
  const AUTOSAVED = { timeout: 4_000 }

  // A3: the first autosave creates the post and the URL follows, with no reload.
  it('creates the post on the first autosave and moves the URL to the minted slug', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/posts/new', { user: USER })

    await user.type(await screen.findByLabelText('제목'), '제주 3일')

    await waitFor(
      () => expect(router.state.location.pathname).toBe('/posts/20260828-제주-3일'),
      AUTOSAVED,
    )
    // The text is what the editor came up with, not something refetched later.
    expect(screen.getByLabelText('제목')).toHaveValue('제주 3일')
    // …and the caret is still where the user left it, so the next keystroke lands.
    expect(screen.getByLabelText('제목')).toHaveFocus()
  })

  // POST-7, POST-34 through the editor: the first photo of a new draft creates the post,
  // then CreateUpload → PUT to the storage host → ConfirmUpload, and the photo lands in
  // the strip of the editor the mint navigation mounted.
  it('creates the post on the first photo, uploads it straight to storage, and shows it', async () => {
    const { put } = stubBrowserImagePipeline()
    const calls: string[] = []
    const user = userEvent.setup()
    const { router } = renderAppAt('/posts/new', { user: USER, posts: { calls } })

    // A JPEG, so the stubbed native decoder is the path taken; the HEIC worker path is
    // covered by shared/lib/image's own tests (jsdom has no Worker). Photos are 글 생성's
    // second screen.
    await guideTo(user, GUIDE.photos)
    await user.upload(
      await screen.findByLabelText('사진·영상 추가'),
      new File(['jpeg'], 'IMG_1.JPG', { type: 'image/jpeg' }),
    )

    // Shown from the local copy until a GetPost brings a presigned URL.
    expect(await screen.findByRole('img', { name: 'IMG_1.jpg' })).toHaveAttribute(
      'src',
      expect.stringMatching(new RegExp(`^(blob:preview|${FAKE_STORAGE_ORIGIN})`)),
    )
    expect(router.state.location.pathname).toBe('/posts/20260828-untitled')
    const handshake = new Set(['SavePostDraft', 'CreateUpload', 'ConfirmUpload'])
    expect(calls.filter((call) => handshake.has(call))).toEqual([
      'SavePostDraft',
      'CreateUpload',
      'ConfirmUpload',
    ])
    // The bytes went to the storage host with the signed Content-Type, never to the API.
    expect(put).toHaveBeenCalledWith(
      expect.stringContaining(FAKE_STORAGE_ORIGIN),
      expect.objectContaining({ method: 'PUT', headers: { 'Content-Type': 'image/jpeg' } }),
    )
    // The confirmed photo is part of the post now: it can be deleted like any other.
    expect(screen.getByRole('button', { name: 'IMG_1.jpg 삭제' })).toBeInTheDocument()
  })

  it('says the post is being created while the first save is retried, then uploads', async () => {
    stubBrowserImagePipeline()
    const user = userEvent.setup()
    renderAppAt('/posts/new', { user: USER, posts: { failSaves: 1 } })

    await guideTo(user, GUIDE.photos)
    await user.upload(await screen.findByLabelText('사진·영상 추가'), new File(['x'], 'IMG_1.jpg'))

    expect(await screen.findByText('글을 만드는 중…')).toBeInTheDocument()
    // The retry lands after the backoff and the photo goes on to upload.
    await waitFor(
      () => expect(screen.getByRole('img', { name: 'IMG_1.jpg' })).toBeInTheDocument(),
      { timeout: 4_000 },
    )
  })

  // POST-7: a pick with nothing to upload is reported and creates no post.
  it('lists a pick made only of skipped files without creating a post', async () => {
    const calls: string[] = []
    // The input's `accept` would hide an .exe in a real picker too; some pickers ignore
    // it, which is what the filter is for.
    const user = userEvent.setup({ applyAccept: false })
    const { router } = renderAppAt('/posts/new', { user: USER, posts: { calls } })

    await guideTo(user, GUIDE.photos)
    await user.upload(await screen.findByLabelText('사진·영상 추가'), new File(['x'], 'setup.exe'))

    expect(await screen.findByRole('heading', { name: '건너뜀' })).toBeInTheDocument()
    expect(screen.getByText('setup.exe')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/posts/new')
    expect(calls).not.toContain('SavePostDraft')
  })

  it('keeps typing in the same post rather than creating another', async () => {
    const calls: string[] = []
    const user = userEvent.setup()
    const { router } = renderAppAt('/posts/new', { user: USER, posts: { calls } })

    await user.type(await screen.findByLabelText('제목'), '제주')
    await waitFor(
      () => expect(router.state.location.pathname).toBe('/posts/20260828-제주'),
      AUTOSAVED,
    )

    await user.type(screen.getByLabelText('메모'), '첫날은 비')
    await waitFor(
      () => expect(calls.filter((call) => call === 'SavePostDraft')).toHaveLength(2),
      AUTOSAVED,
    )
    expect(screen.getByLabelText('메모')).toHaveValue('첫날은 비')
  })
})

describe('the editor lifecycle steps', () => {
  const reviewPost = {
    slug: '20260820-jeju',
    status: 'review',
    content: POST_CONTENT_FIXTURE,
    images: POST_IMAGES_FIXTURE,
    contentRevision: 1n,
    machineBaselineRevision: 1n,
  }

  // POST-44. The mapping is pages/editor/model/steps.test.ts and useDraftSteps.test.ts; one
  // row pins that the page follows it, and 'published' is "lands on 글 완성…".
  it.each([['review', '다듬기']])('opens a %s post on %s', async (status, label) => {
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, status, canFinalize: true }] },
    })

    await waitFor(() => expect(currentStep()).toBe(label))
  })

  // POST-44: the step derives from persisted facts — observations, a storyline, the status.
  it.each([
    ['a bare draft', { status: 'draft', content: undefined }, '생성'],
    [
      'a draft holding observations only',
      { status: 'draft', content: undefined, observations: [OBSERVATION_FIXTURE] },
      '관찰',
    ],
    [
      'a draft holding a storyline',
      {
        status: 'draft',
        content: undefined,
        observations: [OBSERVATION_FIXTURE],
        storyline: { paragraphs: [{ text: '노포에 간 이유를 보여줍니다.' }] },
      },
      '스토리라인',
    ],
    ['a finalized post', { status: 'finalized' }, '완성'],
  ])('opens %s on its step', async (_, fields, label) => {
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, ...fields }] },
    })

    // ① 생성 is its screens on the row: a bare draft opens on one of them.
    if (label === '생성')
      await waitFor(() =>
        expect(['글 종류', '사진', '템플릿', '내용', '덧붙임', '확인']).toContain(currentStep()),
      )
    else await waitFor(() => expect(currentStep()).toBe(label))
    // ONE row: ① 생성's screens, then the four stations under their short names (POST-44).
    expect(
      within(screen.getByRole('navigation', { name: POST_STEPS }))
        .getAllByRole('listitem')
        .map((step) => step.textContent),
    ).toEqual([
      '글 종류',
      '사진',
      '템플릿',
      '내용',
      '덧붙임',
      '확인',
      '관찰',
      '스토리라인',
      '다듬기',
      '완성',
    ])
  })

  // POST-54: each step renders its own panel and none of the others'.
  it('scopes the generation controls, the block surface, and finalize to their own steps', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, canFinalize: true }] },
    })

    // ② is where a review post opens: the draft, and the dock that carries the revision and the
    // one way out, 확정하기, which finalizes at once and opens nothing (POST-56). No 가제, no
    // writing brief, no generation control.
    expect(await screen.findByRole('heading', { name: '글 다듬기' })).toBeInTheDocument()
    expect(screen.queryByLabelText('제목')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /옵션/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '바로 글 쓰기' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '내보내기' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('수정 요청을 입력하세요')).toBeInTheDocument()
    const finalize = screen.getByRole('button', { name: '확정하기' })
    expect(finalize).not.toHaveAttribute('aria-haspopup')
    expect(screen.queryByRole('button', { name: '확정하고 말투 학습' })).not.toBeInTheDocument()

    await openStep(user, '생성')
    expect(await screen.findByLabelText('제목')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '글 다듬기' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('수정 요청을 입력하세요')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '확정하기' })).not.toBeInTheDocument()
    const brief = await openBrief(user)
    expect(within(brief).queryByRole('combobox', { name: /후보 A/ })).toBeNull()
    await user.keyboard('{Escape}')

    // ③ carries 기억으로 저장, the manual export and the 발행 URL field, and nothing that would
    // teach a voice (POST-54). 완성 opens once the post is finalized (POST-44).
    await openStep(user, '다듬기')
    await user.click(screen.getByRole('button', { name: '확정하기' }))
    await waitFor(() => expect(currentStep()).toBe('완성'))
    expect(await screen.findByRole('heading', { name: '내보내기' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '기억으로 저장' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '말투 학습' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '말투 학습' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '확정하기' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('제목')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '바로 글 쓰기' })).not.toBeInTheDocument()
  })

  // POST-44: a station never reached is no control on the row; the step the post was last shown
  // on, kept on this browser, still opens, says what it waits for and offers the way back.
  it('opens an empty step without touching the post', async () => {
    const calls: string[] = []
    const user = userEvent.setup()
    window.localStorage.setItem(`postpilot:editor-step:${USER.id}:20260820-jeju`, 'refine')
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      calls,
      posts: { posts: [{ slug: '20260820-jeju', status: 'draft', title: '제주 3일' }] },
    })

    expect(await screen.findByText(/아직 다듬을 글이 없어요/)).toBeInTheDocument()
    await waitFor(() => expect(currentStep()).toBe('다듬기'))
    const row = within(screen.getByRole('navigation', { name: POST_STEPS }))
    expect(row.queryByRole('button', { name: '완성' })).toBeNull()
    calls.length = 0

    // ④ waits for 이 스토리로 글 쓰기 and offers the way to ③, which waits for ②'s actions.
    await user.click(screen.getByRole('button', { name: '스토리라인으로 가기' }))
    expect(await screen.findByText(/아직 스토리라인이 없어요/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '관찰로 가기' }))
    await waitFor(() => expect(currentStep()).toBe('관찰'))

    // Opening a step is not an action: no status change, no job, no provider call.
    expect(calls).not.toContain('SavePostDraft')
    expect(calls).not.toContain('GeneratePost')
    expect(calls).not.toContain('SavePostContent')
    window.localStorage.removeItem(`postpilot:editor-step:${USER.id}:20260820-jeju`)
  })

  // POST-44: steps are panels, so a save started before a step change still completes.
  // The 가제 now belongs to 글 생성 alone (POST-50), so this also proves that unmounting the
  // FIELD cannot strand the queued save — the value and its queue live above the panels.
  it('completes a title save started before the step changed', async () => {
    const calls: string[] = []
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      calls,
      posts: { posts: [{ ...reviewPost, title: '제주 3일' }] },
    })

    await openStep(user, '생성')
    const title = await screen.findByLabelText('제목')
    await user.type(title, ' 여행기')
    await openStep(user, '다듬기')
    expect(screen.queryByLabelText('제목')).not.toBeInTheDocument()

    await waitFor(() => expect(calls).toContain('SavePostDraft'), { timeout: 4_000 })
    await openStep(user, '생성')
    expect(await screen.findByLabelText('제목')).toHaveValue('제주 3일 여행기')
  })

  // POST-47, POST-57: ① and ② both always dock — 생성 ends the first step and
  // 확정 the second — while ③ still docks only when there is something to report. There is
  // exactly ONE bar in the scroller on every step (THEME-24).
  it('docks the step-ending actions on ① and ②, and nothing on a quiet ③', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, canFinalize: true }] },
      // ① only offers 생성 once the models it needs have been chosen — this post has photos, so
      // that is a vision 관찰 model as well as a 작성 model. With none of them chosen the bar
      // renders the way to go and choose them instead, which is a different test.
      providers: {
        models: [
          { providerId: 'openrouter', modelId: 'seer', vision: true },
          { providerId: 'openrouter', modelId: 'writer' },
        ],
        selections: [
          { stage: Stage.OBSERVE, providerId: 'openrouter', modelId: 'seer' },
          { stage: Stage.WRITE, providerId: 'openrouter', modelId: 'writer' },
        ],
      },
    })

    const dock = await screen.findByLabelText('글 작업')
    expect(screen.getAllByLabelText('글 작업')).toHaveLength(1)
    // ONE surface: the revision instruction with its icon send button, and 확정하기 in its
    // heading. Neither section is rendered in the panel any more.
    expect(within(dock).getByLabelText('수정 요청을 입력하세요')).toBeInTheDocument()
    expect(within(dock).getByRole('button', { name: '수정' })).toBeInTheDocument()
    expect(within(dock).getByRole('button', { name: '확정하기' })).toBeInTheDocument()

    await openStep(user, '생성')
    await guideTo(user, GUIDE.review)
    const generateDock = await screen.findByLabelText('글 작업')
    expect(screen.getAllByLabelText('글 작업')).toHaveLength(1)
    // ①'s 확인 ends on 이전 and 관찰하기 while a photo lacks an observation; the writing actions
    // are ②'s (POST-123, POST-53).
    expect(
      within(generateDock)
        .getAllByRole('button')
        .map((b) => b.textContent || b.getAttribute('aria-label')),
    ).toEqual(['이전', '관찰하기'])
    // Guide: the brief is a row of the 확인 summary the bar ends, not a glyph in the bar.
    expect(screen.getByRole('button', { name: '글쓰기 옵션' })).toBeInTheDocument()

    await openStep(user, '관찰')
    await waitFor(() => expect(currentStep()).toBe('관찰'))
    const observeDock = await screen.findByLabelText('글 작업')
    expect(screen.getAllByLabelText('글 작업')).toHaveLength(1)
    expect(within(observeDock).getByRole('button', { name: '이전' })).toBeInTheDocument()
    expect(within(observeDock).getByRole('button', { name: '스토리라인 먼저' })).toBeInTheDocument()
    expect(within(observeDock).getByRole('button', { name: '바로 글 쓰기' })).toBeInTheDocument()
    expect(within(observeDock).queryByRole('button', { name: '확정하기' })).not.toBeInTheDocument()
    // The contact sheet moved off ①'s 사진 screen onto ② (POST-125), its heading row carrying
    // 다시 관찰하기.
    expect(screen.getByRole('heading', { name: '사진 관찰' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다시 관찰하기' })).toBeInTheDocument()

    await openStep(user, '다듬기')
    await finalize(user)
    await waitFor(() => expect(currentStep()).toBe('완성'))
    expect(await screen.findByRole('button', { name: '기억으로 저장' })).toBeInTheDocument()
    expect(screen.queryByLabelText('글 작업')).not.toBeInTheDocument()
  })

  // POST-123: every attachment observed, ① 확인's big action is 다음 and moves without a call;
  // with one lacking an observation it is 관찰하기, which starts the observation job with the
  // EMPTY selection and carries the owner to ②.
  it('reads 다음 on an observed post and 관찰하기 on one that lacks an observation', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    const observationStarts: FakeGenerationStart[] = []
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, status: 'draft', content: undefined }] },
      jobs: { calls, observationStarts },
      providers: {
        models: [
          { providerId: 'openrouter', modelId: 'seer', vision: true },
          { providerId: 'openrouter', modelId: 'writer' },
        ],
        selections: [
          { stage: Stage.OBSERVE, providerId: 'openrouter', modelId: 'seer' },
          { stage: Stage.WRITE, providerId: 'openrouter', modelId: 'writer' },
        ],
      },
    })

    await guideTo(user, GUIDE.review)
    const dock = await screen.findByLabelText('글 작업')
    await user.click(await within(dock).findByRole('button', { name: '관찰하기' }))
    await waitFor(() => expect(observationStarts).toHaveLength(1))
    expect(observationStarts[0]).toMatchObject({
      postSlug: '20260820-jeju',
      observeModel: { providerId: 'openrouter', modelId: 'seer' },
      reobserveFiles: [],
    })
    await waitFor(() => expect(currentStep()).toBe('관찰'))
  })

  it('moves with 다음 and no call once every photo is observed', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: {
        posts: [
          {
            ...reviewPost,
            status: 'draft',
            content: undefined,
            observations: OBSERVATIONS_FIXTURE,
          },
        ],
      },
      jobs: { calls },
    })

    await openStep(user, '생성')
    await guideTo(user, GUIDE.review)
    const dock = await screen.findByLabelText('글 작업')
    expect(within(dock).queryByRole('button', { name: '관찰하기' })).not.toBeInTheDocument()
    await user.click(within(dock).getByRole('button', { name: '다음' }))
    await waitFor(() => expect(currentStep()).toBe('관찰'))
    expect(calls).not.toContain('StartObservation')
  })

  // A step whose models were never chosen keeps its two actions: a press is what takes the user to
  // the brief, with what that run is missing marked there (owner decision 2026-09-25).
  it('opens the brief on the missing model when a press finds nothing chosen', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, status: 'draft', images: [] }] },
    })

    const WRITE = '활성 작성 모델을 선택하세요.'
    await openStep(user, '관찰')
    const dock = await screen.findByLabelText('글 작업')
    const generate = await within(dock).findByRole('button', { name: '바로 글 쓰기' })
    await waitFor(() => expect(generate).toBeEnabled())
    expect(within(dock).getByRole('button', { name: '스토리라인 먼저' })).toBeEnabled()
    expect(within(dock).queryByRole('button', { name: '다른 방법으로 쓰기' })).toBeNull()
    // Nothing is written under the row, and there is no second route out of the bar.
    expect(within(dock).queryByText(WRITE)).not.toBeInTheDocument()
    expect(within(dock).queryByRole('link')).not.toBeInTheDocument()

    await user.click(generate)
    const brief = await screen.findByRole('dialog', { name: '글쓰기 옵션' })
    const writer = within(brief).getByRole('combobox', { name: /^작성 모델/ })
    expect(within(brief).getByText(WRITE)).toBeInTheDocument()
    expect(writer).toHaveAttribute('aria-invalid', 'true')
    expect(writer).toHaveAccessibleDescription(expect.stringContaining(WRITE))
    // It shakes once, and focus lands on it.
    expect(writer.closest('.animate-shake')).not.toBeNull()
    await waitFor(() => expect(writer).toHaveFocus())
    // A post with no photo needs no observe model, and 생성 asks nothing of the A/B pair.
    expect(within(brief).getByRole('combobox', { name: /^관찰 모델/ })).not.toHaveAttribute(
      'aria-invalid',
    )
    expect(within(brief).queryByText('작성 A/B 모델 두 개를 선택하세요.')).toBeNull()

    // The marks answer that press: closed and reopened from its own glyph, the brief is plain.
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '글쓰기 옵션' })).toBeNull())
    const reopened = await openBrief(user)
    expect(within(reopened).queryByText(WRITE)).toBeNull()
  })

  // The memo is what 글 생성 works from, so it lives there rather than above every step.
  it('shows the memo on 글 생성 only, without losing what was typed', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, memo: '비 오는 제주' }] },
    })

    await screen.findByRole('heading', { name: '글 다듬기' })
    expect(screen.queryByLabelText('메모')).not.toBeInTheDocument()

    await openStep(user, '생성')
    const memo = await screen.findByLabelText('메모')
    expect(memo).toHaveValue('비 오는 제주')
    await user.type(memo, ' 산책')

    await openStep(user, '다듬기')
    await openStep(user, '생성')
    expect(await screen.findByLabelText('메모')).toHaveValue('비 오는 제주 산책')
  })

  // The step bar is the first thing on the screen, above the 가제 that 글 생성 now owns.
  it('puts the step bar above the title', async () => {
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, status: 'draft' }] },
    })

    const tab = await screen.findByRole('navigation', { name: POST_STEPS })
    const title = await screen.findByLabelText('제목')
    expect(tab.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  // Campaign context leads; photos precede writing inputs, and optional notes come last.
  it('puts campaign context before photos, then template inputs and closing notes', async () => {
    const following = (first: Node, second: Node) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
    const expectPhotoBeforeWriting = async () => {
      const picker = await screen.findByLabelText('사진·영상 추가')
      const memo = screen.getByLabelText('메모')
      const title = screen.getByLabelText('제목')
      expect(following(title, memo)).toBe(true)
      expect(following(picker, title)).toBe(true)
      const progress = screen.getByRole('navigation', { name: POST_STEPS })
      expect(
        within(progress)
          .getAllByRole('listitem')
          .map((step) => step.textContent)
          .slice(0, 7),
      ).toEqual(['글 종류', '요청', '사진', '템플릿', '내용', '덧붙임', '확인'])
    }

    const saved = renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ ...reviewPost, status: 'draft', campaign: true }] },
    })
    await expectPhotoBeforeWriting()
    saved.unmount()

    renderAppAt('/posts/new', { user: USER })
    await expectPhotoBeforeWriting()
    // A new draft opens on its two plain post-type choices.
    expect(screen.getByRole('heading', { name: '어떤 글을 쓰시나요?' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: '메모' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: '제목' })).toBeNull()
    expect(screen.getByRole('button', { name: '글 종류' })).toHaveAttribute('aria-current', 'step')
  })

  // POST-100: ①'s strip opens a saved attachment large and walks it in the strip's order.
  it('opens a ① photo large and walks the strip, photos then clips', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: {
        posts: [
          {
            ...reviewPost,
            status: 'draft',
            images: [
              { id: 'img-1', filename: 'IMG_1.jpg', viewUrl: 'https://storage.test/IMG_1.jpg' },
              { id: 'img-2', filename: 'IMG_2.jpg', viewUrl: 'https://storage.test/IMG_2.jpg' },
            ],
            videos: [
              {
                id: 'video-1',
                filename: 'clip.mp4',
                viewUrl: 'https://storage.test/clip.mp4',
                contentType: 'video/mp4',
                durationMs: 5_000n,
              },
            ],
          },
        ],
      },
    })

    await guideTo(user, GUIDE.photos)
    const tile = await screen.findByRole('button', { name: 'IMG_1.jpg 크게 보기' })
    await user.click(tile)
    const first = screen.getByRole('dialog', { name: 'IMG_1.jpg' })
    expect(within(first).getByRole('img', { name: 'IMG_1.jpg' })).toHaveAttribute(
      'src',
      'https://storage.test/IMG_1.jpg',
    )
    expect(within(first).getByText('1 / 3')).toBeInTheDocument()

    await user.click(within(first).getByRole('button', { name: '다음' }))
    const second = screen.getByRole('dialog', { name: 'IMG_2.jpg' })
    await user.click(within(second).getByRole('button', { name: '다음' }))
    const clip = screen.getByRole('dialog', { name: 'clip.mp4' })
    expect(clip.querySelector('video')).toHaveAttribute('controls')
    expect(within(clip).getByText('3 / 3')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(tile).toHaveFocus()
  })
})

// POST-45: everything the editor has to SAY about its own state is one 2px bar plus one line at
// the top of the page, and the dock below it holds only controls and the reason one is refused.
describe('the editor status region', () => {
  const statusLine = () => screen.getByRole('status', { name: '글 상태' })

  it('reports the post status on the line when nothing else is happening', async () => {
    renderAppAt('/posts/20260820-final', {
      user: USER,
      posts: {
        posts: [finalizedPostRow({ slug: '20260820-final' })],
      },
    })

    // A7: the status IS the report. The 이 revision을 확정했어요 notice that used to stand on
    // 글 완성 said the same thing as an event that nothing ever took down.
    await waitFor(() => expect(statusLine()).toHaveTextContent('확정'))
    // The editor's one word on where the post is reads at the label step, not as a 13px caption.
    expect(statusLine()).toHaveClass('font-semibold')
    expect(statusLine()).not.toHaveClass('text-meta')
    expect(screen.queryByText('이 revision을 확정했어요.')).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  // A2: 작업 준비 중 is not a stage and is never shown; a job with no reportable ratio is the same
  // 2px track without a value.
  it('renders the top bar indeterminate for a stage that reports no ratio', async () => {
    const active = { id: 'job-1', kind: 'generate', status: 'running', stage: 'write' }
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: { posts: [{ slug: '20260820-jeju', activeJob: active }] },
      jobs: { jobs: [active] },
    })

    const bar = await screen.findByRole('progressbar', { name: '작업 진행률' })
    expect(bar).not.toHaveAttribute('aria-valuenow')
    await waitFor(() => expect(statusLine()).toHaveTextContent('작성 중'))
    expect(screen.queryByText('작업 준비 중')).not.toBeInTheDocument()
  })

  // A4 kept the status reachable by letting 저장됨 go quiet; now a waiting, running or done save
  // says nothing at all (owner 2026-11-16), so the line holds the post's status throughout.
  it('keeps the post status on the line while an autosave waits, runs and lands', async () => {
    const user = userEvent.setup()
    const materials: Array<{ slug: string; title: string; memo: string }> = []
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: {
        posts: [{ slug: '20260820-jeju', status: 'draft', title: '제주' }],
        draftMaterials: materials,
      },
    })

    const title = await screen.findByLabelText('제목')
    const said: string[] = []
    const observer = new MutationObserver(() => said.push(statusLine().textContent ?? ''))
    observer.observe(statusLine(), { childList: true, subtree: true, characterData: true })
    await user.type(title, ' 여행')
    await waitFor(
      () => expect(materials).toContainEqual(expect.objectContaining({ title: '제주 여행' })),
      { timeout: 5_000 },
    )
    // A beat for that save's answer to land, which is when 저장됨 used to appear.
    await new Promise((resolve) => setTimeout(resolve, 100))
    observer.disconnect()
    expect(said.filter((text) => /저장/.test(text))).toEqual([])
    expect(statusLine()).toHaveTextContent('초안')
  })

  // A5: one statement of what to do, and it is the control that resolves it.
  it('retains the paid comparison link without blocking ordinary writing', async () => {
    const user = userEvent.setup()
    renderAppAt('/posts/20260820-jeju', {
      user: USER,
      posts: {
        posts: [
          {
            slug: '20260820-jeju',
            status: 'draft',
            images: [],
            pendingExperimentId: 'experiment-pending',
          },
        ],
      },
      providers: {
        models: [{ providerId: 'openrouter', modelId: 'writer' }],
        selections: [{ stage: Stage.WRITE, providerId: 'openrouter', modelId: 'writer' }],
      },
    })

    await openStep(user, '관찰')
    expect(await screen.findByRole('link', { name: 'A/B 결과 확인' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: '바로 글 쓰기' })).toBeEnabled())
    expect(screen.getByRole('button', { name: '스토리라인 먼저' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: '다른 방법으로 쓰기' })).toBeNull()
    expect(screen.queryByText('먼저 대기 중인 A/B 결과를 확인해 주세요.')).not.toBeInTheDocument()
    expect(screen.queryByText(/^생성:/)).not.toBeInTheDocument()
  })
})
