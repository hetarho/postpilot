import { discardClipDraftQueues } from '@/features/edit-clip-project'
import { clipGuideTo, clipGuideToActions } from '@/test/clip-preparation'
import { afterEach, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { create } from '@bufbuild/protobuf'
import { createConnectQueryKey } from '@connectrpc/connect-query'
import { initializeI18n } from '@/app/providers/i18n'
import { endSession } from '@/app/model/end-session'
import { discardClipStorylineQueues } from '@/features/edit-clip-storyline'
import { readSourceManifest } from '@/features/upload-clip-sources'
import { putBlobWithProgress } from '@/shared/lib/upload'
import { ClipSourceBatchSchema, GenerationService, Stage, ProtoPlan } from '@/shared/api'
import {
  clipProjectsKey,
  type ClipAccounting,
  type ClipProjectDraft,
} from '@/entities/clip-project'
import { renderAppAt } from '@/test/app'
import type { FakeClipProject, FakeClipsOptions } from '@/test/clips'
import { clipObservationsFixture } from '@/test/clip-observations'
import { clipTimelineFixture } from '@/test/clip-editing'
import type { FakeGenerationJobRow, FakeJobsOptions } from '@/test/jobs'
import type { FakeProvidersOptions } from '@/test/providers'
import type { FakePlansOptions } from '@/test/plans'
import { findClipStep, rememberClipStep } from '@/test/clip-steps'

/** ①'s 바로 만들기 opens its own quote and approval (CLIP-177): open it, then the approve button. */
async function openApproval(amount: number) {
  await clipGuideToActions()
  const trigger = await screen.findByRole('button', { name: '바로 만들기' })
  await waitFor(() => expect(trigger).toBeEnabled())
  if (trigger.getAttribute('aria-expanded') !== 'true') await userEvent.click(trigger)
  return screen.findByRole('button', { name: `최대 ${amount} 크레딧 · 승인하고 생성` })
}

const preparationFixture = vi.hoisted(() => ({
  unsupported: false,
  refused: false,
  runs: 0,
  qualified: true,
  profile: 'clip-browser-analysis-v2',
}))

// Qualified test readiness exercises the browser port without qualifying production.
vi.mock('@/entities/clip-design', async (original) => ({
  ...(await original<object>()),
  CLIP_BROWSER_ANALYSIS_PREPARATION: {
    get qualified() {
      return preparationFixture.qualified
    },
    get profile() {
      return preparationFixture.profile
    },
  },
}))

// The codec path has separate real-browser fixtures. These page tests exercise
// quote and durable ownership transitions through the preparation port.
vi.mock('@/features/prepare-clip-browser', async (original) => ({
  ...(await original<object>()),
  usePrepareClipBrowser: () => ({
    preparation: {
      run: async (_input: unknown, startParent: (id: string) => Promise<{ jobId: string }>) => {
        preparationFixture.runs++
        if (preparationFixture.unsupported) {
          preparationFixture.refused = true
          throw new Error('CLIP_ANALYSIS_ENCODER_UNSUPPORTED')
        }
        return startParent('preparation-fixture')
      },
    },
    busy: false,
    progress: undefined,
    refusal: preparationFixture.refused ? 'codec' : undefined,
    jobId: undefined,
    cancel: vi.fn(),
  }),
}))

vi.mock('@/features/upload-clip-sources/model/manifest', async (original) => ({
  ...(await original<object>()),
  readSourceManifest: vi.fn(),
}))
vi.mock('@/shared/lib/upload', async (original) => ({
  ...(await original<object>()),
  putBlobWithProgress: vi.fn(),
}))
afterEach(() => {
  vi.restoreAllMocks()
  preparationFixture.unsupported = false
  preparationFixture.refused = false
  preparationFixture.runs = 0
  preparationFixture.qualified = true
  preparationFixture.profile = 'clip-browser-analysis-v2'
  discardClipStorylineQueues()
  discardClipDraftQueues()
  initializeI18n('ko')
})

const project: FakeClipProject = {
  id: 'clip',
  title: '제주',
  videoTemplateId: 'template',
  ratio: 'vertical',
  targetDurationMs: 15000,
  disclosure: 'ad',
}
const result = {
  contentType: 'video/mp4',
  bytes: 5,
  durationMs: 15000,
  createdAt: '2026-09-10T00:00:00Z',
  viewUrl: 'https://private.test/view',
  downloadUrl: 'https://private.test/download',
}
const models: FakeProvidersOptions = {
  models: [
    {
      providerId: 'p',
      modelId: 'o',
      label: 'Video observer',
      vision: true,
      videoInput: true,
      inlineStaticVideo: true,
      stages: [Stage.OBSERVE],
    },
    { providerId: 'p', modelId: 'w', label: 'Writer', stages: [Stage.WRITE] },
  ],
  selections: [
    { stage: Stage.OBSERVE, providerId: 'p', modelId: 'o' },
    { stage: Stage.WRITE, providerId: 'p', modelId: 'w' },
  ],
}
function mount(
  clips: FakeClipsOptions = {},
  jobs: FakeJobsOptions = {},
  providers: FakeProvidersOptions = models,
  plans?: FakePlansOptions,
) {
  // ②'s step bar holds the generation actions (CLIP-40); these cases had it shown before, so
  // the row offers it whatever the sources' observations (CLIP-36).
  if (!window.localStorage.getItem('postpilot:clip-step:alice:clip'))
    rememberClipStep('clip', 'observe')
  return renderAppAt('/clips/clip', {
    user: { id: 'alice' },
    providers,
    plans,
    jobs,
    clips: {
      templates: [
        {
          id: 'template',
          name: '여행',
          compositionBody: '<clip version="1"/>',
        },
      ],
      projects: [project],
      // T111's live answer: the fixture observer is eligible unless a test says otherwise.
      eligibility: [{ providerId: 'p', modelId: 'o', status: 'eligible' }],
      ...clips,
    },
  })
}
/** The workspace is three panels behind one tab row now (CLIP-36), so a test that asserts across
 *  steps has to say which one it is looking at. */
async function goToStep(name: '생성' | '관찰' | '스토리라인' | '다듬기' | '완성') {
  await userEvent.setup().click(await findClipStep(name))
}

it('reopens a waiting media job, keeps its focused controls through recovery, and shows cancellation until done', async () => {
  const job: FakeGenerationJobRow = {
    id: 'media',
    kind: 'render_clip',
    clipProjectId: 'clip',
    status: 'running',
    stage: 'render_wait',
    canCancel: true,
    progressDone: 0,
    progressTotal: 0,
  }
  const starts: unknown[] = []
  const view = mount(
    {
      projects: [{ ...project, result, latestJob: job }],
      generationStarts: starts,
      readProject: (p) => ({ ...p, latestJob: job }),
    },
    { jobs: [job] },
  )
  const refetch = () =>
    act(() =>
      view.queryClient.refetchQueries({
        queryKey: createConnectQueryKey({
          schema: GenerationService.method.getGeneration,
          input: { id: job.id },
          transport: view.transport,
          cardinality: 'finite',
        }),
      }),
    )
  await screen.findByRole('progressbar', { name: '영상 렌더링 대기 중' })
  expect(screen.getByRole('button', { name: '취소' })).toBeEnabled()
  expect(screen.queryByRole('textbox', { name: '클립 제목' })).not.toBeInTheDocument()
  for (const [stage, label] of [
    ['render', '영상 렌더링'],
    ['render_retry', '영상 렌더링 재시도 대기 중'],
  ]) {
    job.stage = stage
    await refetch()
    expect(await screen.findByRole('progressbar', { name: label })).not.toHaveAttribute(
      'aria-valuenow',
    )
  }
  job.cancelRequestedAt = '2026-09-25T00:00:00Z'
  job.canCancel = false
  await refetch()
  expect(await screen.findByRole('progressbar', { name: '취소 중' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '취소 중' })).toBeDisabled()
  job.status = 'done'
  await refetch()
  expect(await screen.findByLabelText('클립 미리보기')).toHaveAttribute('src', result.viewUrl)
  expect(starts).toHaveLength(0)
})

it.each(['CLIP_MEDIA_UNAVAILABLE', 'CLIP_MEDIA_RETRY_EXHAUSTED', 'CLIP_MEDIA_TIMEOUT'] as const)(
  'offers explicit continuation after %s while preserving the previous result',
  async (failureReason) => {
    const job: FakeGenerationJobRow = {
      id: 'media',
      kind: 'generate_clip',
      status: 'failed',
      stage: 'prepare_wait',
      failureReason,
    }
    const starts: unknown[] = []
    mount(
      { projects: [{ ...project, result, latestJob: job }], generationStarts: starts },
      { jobs: [job] },
    )
    await goToStep('생성')
    await clipGuideToActions()
    expect(
      await screen.findByText(/잠시 후 다시 시도하세요\. 완료된 분석과 이전 결과는 유지됩니다/),
    ).toBeVisible()
    await clipGuideToActions()
    expect(screen.getByRole('button', { name: '바로 만들기' })).toBeDisabled()
    expect(starts).toHaveLength(0)
    await goToStep('다듬기')
    expect(await screen.findByLabelText('클립 미리보기')).toHaveAttribute('src', result.viewUrl)
    await goToStep('생성')
    await selectSource()
    expect(await openApproval(20)).toBeEnabled()
    expect(starts).toHaveLength(0)
  },
)
async function selectSource() {
  const file = new File(['clip'], 'clip.mp4', { type: 'video/mp4' })
  vi.mocked(readSourceManifest).mockResolvedValue([
    {
      filename: file.name,
      contentType: file.type,
      bytes: file.size,
      width: 1920,
      height: 1080,
      durationMs: 15000,
      fingerprint: 'a'.repeat(64),
    },
  ])
  vi.mocked(putBlobWithProgress).mockResolvedValue()
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:clip-source')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  await clipGuideTo('sources')
  const input = await screen.findByLabelText(/^원본 영상 (다시 )?선택$/)
  await waitFor(() => expect(input).toBeEnabled())
  const user = userEvent.setup()
  await user.upload(input, file)
  await clipGuideTo('sources')
  // The tile opens once its upload is confirmed (THEME-84).
  await screen.findByRole('button', { name: 'clip.mp4 선택' })
  await clipGuideToActions()
  return { user, revoke }
}
// CDS-81: the approval says what the frame-by-frame captions add to the render
// before the owner approves the work that will draw them — and refuses nothing
// for the count (CLIP-145).
it('states the sequence-rendered captions on the approval surface', async () => {
  mount({
    sequenceCost: {
      fromPlan: true,
      captions: 2,
      frames: 90,
      addedRenderMs: 2700,
      selectedStyles: 1,
    },
  })
  await selectSource()
  const approve = await openApproval(20)
  expect(screen.getByText(/^효과 자막 2개.*서버 예상 추가 시간 약 3초/)).toBeVisible()
  await waitFor(() => expect(approve).toBeEnabled())
})
it('approves once, retains local previews after terminal and refetches the result', async () => {
  const calls: string[] = []
  const starts: unknown[] = []
  const job: FakeGenerationJobRow = {
    id: 'clip-job',
    kind: 'generate_clip',
    clipProjectId: 'clip',
    status: 'running',
    stage: 'analyze',
    progressDone: 1,
    progressTotal: 3,
  }
  let finished = false
  const view = mount(
    {
      calls,
      generationStarts: starts,
      // The finished project holds a confirmed plan and its render, so ⑤ is reached (CLIP-36).
      readProject: (p) =>
        finished
          ? {
              ...p,
              result,
              latestJob: job,
              editPlanRevision: 1,
              confirmed: { planRevision: 1, at: '2026-09-10T00:00:00Z' },
            }
          : p,
    },
    {
      jobs: [job],
      onRead: (j) => {
        finished = j.status === 'done'
      },
    },
  )
  const { user, revoke } = await selectSource()
  const generate = await openApproval(20)
  await waitFor(() => expect(generate).toBeEnabled())
  // The owner approves TWO writing calls: the footage flow, then the narration. The breakdown
  // folds away by default so the docked panel does not cover the step behind it; the ceiling
  // stays on the action and the cancellation rule beside it (CLIP-19, CLIP-81).
  await user.click(screen.getByRole('button', { name: '요금 자세히' }))
  const writing = screen.getByRole('list', { name: '작성 호출' })
  expect(
    within(writing)
      .getAllByRole('listitem')
      .map((row) => row.textContent),
  ).toEqual(['컷 구성 1회', '자막 작성 1회'])
  await user.dblClick(generate)
  await screen.findByText('영상 분석')
  expect(starts).toHaveLength(1)
  expect(starts[0]).toMatchObject({
    projectId: 'clip',
    observeModel: { providerId: 'p', modelId: 'o' },
    writeModel: { providerId: 'p', modelId: 'w' },
    quoteId: 'quote-1',
    analysisPreparationId: 'preparation-fixture',
    approvedMaxCredits: 20,
    cancellationPolicyVersion: 1,
  })
  expect(revoke).not.toHaveBeenCalled()
  expect(
    within(screen.getByRole('region', { name: '클립 작업 진행' })).getByLabelText('clip.mp4', {
      selector: 'video',
    }),
  ).toHaveAttribute('src', 'blob:clip-source')
  expect(screen.queryByRole('textbox', { name: '클립 제목' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: /관찰/ })).not.toBeInTheDocument()
  expect(screen.getAllByRole('progressbar')).toHaveLength(1)
  // The focused run owns the screen: ①'s retained panel leaves no empty step panel exposed.
  expect(
    screen.queryByRole('group', { name: /^(생성|관찰|스토리라인|다듬기|완성)$/ }),
  ).not.toBeInTheDocument()
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '3')
  job.status = 'done'
  job.stage = 'cleanup'
  await act(async () => {
    await view.queryClient.refetchQueries({
      queryKey: createConnectQueryKey({
        schema: GenerationService.method.getGeneration,
        input: { id: 'clip-job' },
        transport: view.transport,
        cardinality: 'finite',
      }),
    })
  })
  // A successful render stays unfinalized in correction.
  const video = await screen.findByLabelText('클립 미리보기')
  expect(revoke).not.toHaveBeenCalled()
  for (const local of screen.queryAllByLabelText('clip.mp4')) expect(local).not.toBeVisible()
  expect(video).toHaveAttribute('src', result.viewUrl)
  expect(video).toHaveAttribute('controls')
  expect(video).toHaveAttribute('preload', 'metadata')
  // ④ carries no download; ⑤ downloads the render under the video it delivers (CLIP-149).
  await goToStep('다듬기')
  expect(screen.queryByRole('link', { name: /렌더 \d+ 다운로드/ })).not.toBeInTheDocument()
  await goToStep('완성')
  expect(await screen.findByRole('link', { name: /렌더 \d+ 다운로드/ })).toHaveAttribute(
    'href',
    result.downloadUrl,
  )
  expect(calls.filter((c) => c === 'GetClipProject').length).toBeGreaterThan(1)
  expect(calls).not.toContain('DiscardClipSourceBatch')
  // The consumed selection's summary stays with the picker that made it, on ①.
  await goToStep('생성')
  expect(screen.getByText('clip.mp4 · 처리 완료')).toBeInTheDocument()
  // A new selection after completion must not be mistaken for the consumed batch.
  await selectSource()
  expect(await openApproval(20)).toBeEnabled()
})

it.each(['done', 'failed', 'cancelled'])(
  'reuses retained originals after %s with a fresh approval and no upload',
  async (status) => {
    const starts: unknown[] = [],
      quotes: unknown[] = [],
      calls: string[] = []
    const job: FakeGenerationJobRow = {
      id: 'clip-job',
      kind: 'generate_clip',
      clipProjectId: 'clip',
      status: 'running',
      stage: 'analyze',
    }
    const view = mount(
      {
        generationStarts: starts,
        quoteRequests: quotes,
        calls,
        readProject: (p) => (p.latestJob ? { ...p, latestJob: job } : p),
        sourceJobStatus: () => job.status,
      },
      { jobs: [job] },
    )
    const { user } = await selectSource()
    await user.click(await openApproval(20))
    await screen.findByRole('progressbar', { name: '영상 분석' })
    job.status = status
    await act(() =>
      view.queryClient.refetchQueries({
        queryKey: createConnectQueryKey({
          schema: GenerationService.method.getGeneration,
          input: { id: job.id },
          transport: view.transport,
          cardinality: 'finite',
        }),
      }),
    )
    // A successful generation carries the workspace to ② so its result shows there; the next run
    // starts from ① again. A failed or cancelled run never moves it.
    if (status === 'done') await goToStep('생성')
    const approve = await openApproval(20)
    await waitFor(() => expect(approve).toBeEnabled())
    expect(starts).toHaveLength(1)
    expect(quotes).toHaveLength(2)
    await user.click(approve)
    await waitFor(() => expect(starts).toHaveLength(2))
    expect(starts[0]).toMatchObject({ batchId: 'batch-1', quoteId: 'quote-1' })
    expect(starts[1]).toMatchObject({
      batchId: 'batch-1',
      quoteId: 'quote-2',
      cancellationPolicyVersion: 1,
    })
    expect(calls.filter((c) => c === 'CreateClipSourceBatch')).toHaveLength(1)
  },
)
it('keeps an older result visible on a durable credit refusal and requires a new batch', async () => {
  const job: FakeGenerationJobRow = {
    id: 'clip-job',
    kind: 'generate_clip',
    status: 'failed',
    stage: 'prepare',
    failureReason: 'INSUFFICIENT_CREDITS',
    failureParams: { required: '79', balance: '12', renews_at: '2026-09-30T15:00:00Z' },
  }
  mount({ projects: [{ ...project, result, latestJob: job }] }, { jobs: [job] })
  await goToStep('생성')
  // Explicit AI retry is on review; the previous render stays in correction.
  await clipGuideToActions()
  expect(await screen.findByText(/크레딧이 79 필요한데 12만 남았어요/)).toBeInTheDocument()
  expect(screen.getByText('원본 준비 중 단계에서 실패했어요')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '크레딧·요금제 확인' })).toHaveAttribute('href', '/plans')
  await clipGuideToActions()
  expect(screen.getByRole('button', { name: '바로 만들기' })).toBeDisabled()
  // The previous successful result is untouched, one tab away (CLIP-26).
  await goToStep('다듬기')
  expect(await screen.findByLabelText('클립 미리보기')).toHaveAttribute('src', result.viewUrl)
  await goToStep('생성')
  await selectSource()
  expect(await openApproval(20)).toBeEnabled()
})
// F64, CLIP-21/23: reselection is asked for only once the retained originals are gone; inside the
// retention window the retained batch is what the next generation uses.
it.each([
  ['available', false],
  ['expired', true],
  ['missing', true],
] as const)(
  'asks to reselect the originals only when they are gone (%s)',
  async (availability, asked) => {
    const batch = create(ClipSourceBatchSchema, {
      id: 'retained',
      projectId: project.id,
      state: 'ready',
      current: true,
      expiresAt: '2099-01-01T00:00:00Z',
      sources: [
        {
          id: 'source',
          state: 'ready',
          // A ready retained source carries the bytes the server verified on upload.
          actualBytes: 5n,
          availability,
          retentionExpiresAt:
            availability === 'available' ? '2099-01-01T00:00:00Z' : '2020-01-01T00:00:00Z',
          metadata: {
            filename: 'clip.mp4',
            contentType: 'video/mp4',
            bytes: 5n,
            width: 1920,
            height: 1080,
            durationMs: 15000,
            fingerprint: 'a'.repeat(64),
          },
        },
      ],
    })
    mount({ projects: [{ ...project, result }], retainedBatches: [batch] })
    await goToStep('생성')
    await screen.findByRole('list', { name: '선택한 원본 영상', hidden: true })
    const line =
      '보관 기간이 지나 원본 영상이 없어요. 다시 만들려면 원본 영상을 새로 선택해 주세요.'
    if (asked) expect(await screen.findByText(line)).toBeInTheDocument()
    else {
      await clipGuideToActions()
      await waitFor(() => expect(screen.getByRole('button', { name: '바로 만들기' })).toBeEnabled())
      expect(screen.queryByText(line)).not.toBeInTheDocument()
    }
  },
)
it('reloads saved results without originals and refreshes an expired preview only once automatically', async () => {
  let reads = 0
  const view = mount({
    projects: [{ ...project, result }],
    readProject: (p) => ({
      ...p,
      result: { ...result, viewUrl: `https://private.test/view-${++reads}` },
    }),
  })
  const video = await screen.findByLabelText('클립 미리보기')
  expect(screen.queryByText('clip.mp4')).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /렌더 \d+ 다운로드/ })).not.toBeInTheDocument()
  const initial = reads
  fireEvent.error(video)
  await waitFor(() => expect(reads).toBe(initial + 1))
  await waitFor(() =>
    expect(screen.queryByText('미리보기 링크를 새로 불러오는 중이에요')).not.toBeInTheDocument(),
  )
  fireEvent.error(screen.getByLabelText('클립 미리보기'))
  await screen.findByText('영상을 불러오지 못했어요. 다시 불러오거나 다운로드해 주세요.')
  expect(reads).toBe(initial + 1)
  expect(view.queryClient.getMutationCache().getAll()).toHaveLength(0)
})
it('blocks an observer the server refuses, says why, and never substitutes another model', async () => {
  const starts: unknown[] = []
  const calls: string[] = []
  mount({
    generationStarts: starts,
    calls,
    eligibility: [{ providerId: 'p', modelId: 'o', status: 'video_input_absent' }],
  })
  await selectSource()
  await clipGuideToActions()
  expect(screen.getByRole('button', { name: '바로 만들기' })).toBeDisabled()
  expect(starts).toHaveLength(0)
  expect(calls).not.toContain('QuoteClipGeneration')
  // The saved choice stays selected and the reason sits beside the field and in the
  // action's readiness line; nothing was saved over it.
  await clipGuideTo('review')
  const observe = screen.getByRole('combobox', { name: /관찰 모델/ })
  expect(observe).toHaveTextContent('Video observer')
  expect(screen.getAllByText('영상 입력을 받지 않는 모델이에요').length).toBeGreaterThanOrEqual(1)
  expect(observe).toHaveAccessibleDescription(/영상 입력을 받지 않는 모델이에요/)
  expect(calls).not.toContain('SaveSelection')
})
it('enables a non-Google observer the server qualified even without static processing', async () => {
  const qwen: FakeProvidersOptions = {
    ...models,
    models: [
      {
        providerId: 'p',
        modelId: 'qwen/vl',
        label: 'Qwen VL',
        vision: true,
        videoInput: true,
        inlineStaticVideo: false,
        stages: [Stage.OBSERVE],
      },
      models.models![1],
    ],
    selections: [
      { stage: Stage.OBSERVE, providerId: 'p', modelId: 'qwen/vl' },
      { stage: Stage.WRITE, providerId: 'p', modelId: 'w' },
    ],
  }
  const quotes: unknown[] = []
  mount(
    {
      quoteRequests: quotes,
      eligibility: [{ providerId: 'p', modelId: 'qwen/vl', status: 'eligible' }],
    },
    {},
    qwen,
  )
  await selectSource()
  await openApproval(20)
  expect(quotes[0]).toMatchObject({ observeModel: { providerId: 'p', modelId: 'qwen/vl' } })
})
it('greys every ineligible observer with its one reason and keeps the refused saved choice', async () => {
  const observers = [
    ['o', 'price_ceiling_unavailable', '요금 상한을 확인할 수 없는 경로예요'],
    ['absent', 'video_input_absent', '영상 입력을 받지 않는 모델이에요'],
    ['route', 'inline_endpoint_unavailable', '지금 클립 영상을 그대로 받을 수 있는 경로가 없어요'],
    [
      'params',
      'required_parameters_unsupported',
      '클립 분석 요청에 필요한 설정을 지원하지 않는 경로예요',
    ],
    ['fine', 'eligible', ''],
  ] as const
  const many: FakeProvidersOptions = {
    ...models,
    models: [
      ...observers.map(([id]) => ({
        providerId: 'p',
        modelId: id,
        label: `Observer ${id}`,
        vision: true,
        videoInput: id !== 'absent',
        stages: [Stage.OBSERVE],
      })),
      models.models![1],
    ],
  }
  const calls: string[] = []
  mount(
    {
      calls,
      eligibility: observers.map(([id, status]) => ({ providerId: 'p', modelId: id, status })),
    },
    {},
    many,
  )
  const user = userEvent.setup()
  await clipGuideTo('review')
  const observe = await screen.findByRole('combobox', { name: /관찰 모델/ })
  await waitFor(() => expect(observe).toBeEnabled())
  // The refused saved choice is still the field's value, with its reason described.
  expect(observe).toHaveTextContent('Observer o')
  await waitFor(() =>
    expect(observe).toHaveAccessibleDescription(/요금 상한을 확인할 수 없는 경로예요/),
  )
  await user.click(observe)
  for (const [id, , reason] of observers) {
    const option = screen.getByRole('option', { name: new RegExp(`Observer ${id}`) })
    if (reason) {
      expect(option).toHaveAttribute('aria-disabled', 'true')
      expect(option).toHaveTextContent(reason)
    } else {
      expect(option).not.toHaveAttribute('aria-disabled')
    }
  }
  // Picking a refused model saves nothing; the eligible one is not chosen for the user.
  await user.click(screen.getByRole('option', { name: /Observer params/ }))
  expect(calls).not.toContain('SaveSelection')
  expect(observe).toHaveTextContent('Observer o')
})
it('fails the clip action closed while eligibility loads or cannot be read, and retries on request', async () => {
  let down = true
  const calls: string[] = []
  mount({ eligibilityFails: () => down, calls })
  await selectSource()
  await clipGuideToActions()
  expect(screen.getByRole('button', { name: '바로 만들기' })).toBeDisabled()
  await clipGuideTo('review')
  await screen.findAllByText(/관찰 모델이 클립 분석에 쓸 수 있는지 확인하지 못했어요/)
  expect(calls).not.toContain('QuoteClipGeneration')
  expect(screen.queryByText(/NETWORK_UNAVAILABLE/)).not.toBeInTheDocument()
  down = false
  await userEvent.setup().click(screen.getByRole('button', { name: '다시 확인' }))
  await openApproval(20)
})
it('never treats an unspecified, unknown or duplicated status as eligible', async () => {
  for (const eligibility of [
    [{ providerId: 'p', modelId: 'o', status: 'unspecified' as const }],
    [
      { providerId: 'p', modelId: 'o', status: 'eligible' as const },
      { providerId: 'p', modelId: 'o', status: 'price_ceiling_unavailable' as const },
    ],
    [],
  ]) {
    const calls: string[] = []
    const view = mount({ eligibility, calls })
    await selectSource()
    expect(screen.getByRole('button', { name: '바로 만들기' })).toBeDisabled()
    expect(calls).not.toContain('QuoteClipGeneration')
    expect(
      screen.getAllByText(
        '선택한 관찰 모델은 클립 분석에 아직 쓸 수 없어요. 다른 모델을 선택해 주세요.',
      ).length,
    ).toBeGreaterThanOrEqual(1)
    view.unmount()
    vi.restoreAllMocks()
  }
})
it('does not automatically retry a failed start request', async () => {
  const calls: string[] = []
  mount({ calls, generationFails: true })
  const { user } = await selectSource()
  await user.click(await openApproval(20))
  await screen.findByRole('alert')
  expect(calls.filter((c) => c === 'StartClipGeneration')).toHaveLength(1)
})

it('resolves a lost accepted response by owned identity reads without replaying the start', async () => {
  const starts: unknown[] = [],
    calls: string[] = []
  const job: FakeGenerationJobRow = {
    id: 'clip-job',
    kind: 'generate_clip',
    clipProjectId: 'clip',
    status: 'running',
    stage: 'analyze',
  }
  const view = mount(
    { generationAmbiguous: true, generationStarts: starts, calls },
    { jobs: [job] },
  )
  const { user, revoke } = await selectSource()
  await user.dblClick(await openApproval(20))
  await screen.findByText('영상 분석')
  await waitFor(() => expect(screen.queryByText(/요청의 접수 여부를 확인/)).not.toBeInTheDocument())
  expect(starts).toHaveLength(1)
  expect(revoke).not.toHaveBeenCalled()
  expect(
    within(screen.getByRole('region', { name: '클립 작업 진행' })).getByLabelText('clip.mp4', {
      selector: 'video',
    }),
  ).toHaveAttribute('src', 'blob:clip-source')
  // ①'s retained picker stays mounted behind the focused run, but nothing offers a reselection.
  for (const picker of screen.queryAllByLabelText(/^원본 영상 (다시 )?선택$/))
    expect(picker).not.toBeVisible()
  view.unmount()
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:clip-source')
  expect(calls).not.toContain('DiscardClipSourceBatch')
})

it('does not attach an ambiguous selection to a different tab’s terminal job', async () => {
  const starts: unknown[] = []
  const other: FakeGenerationJobRow = {
    id: 'other-job',
    kind: 'generate_clip',
    clipProjectId: 'clip',
    status: 'failed',
    stage: 'prepare',
  }
  const view = mount(
    {
      generationFails: true,
      generationStarts: starts,
      readProject: (p) => ({
        ...p,
        latestJob: other,
        latestAttempt: { jobId: 'other-job', batchId: 'other-batch', quoteId: 'other-quote' },
      }),
    },
    { jobs: [other] },
  )
  const { user, revoke } = await selectSource()
  await user.click(await openApproval(20))
  await screen.findByText(/요청의 접수 여부를 확인/)
  await user.click(screen.getByRole('button', { name: '접수된 작업 다시 확인' }))
  expect(starts).toHaveLength(1)
  expect(revoke).not.toHaveBeenCalled()
  // The unresolved local run stays focused, so its visible read-only selection keeps the file.
  expect(
    within(screen.getByRole('region', { name: '클립 작업 진행' })).getByLabelText('clip.mp4', {
      selector: 'video',
    }),
  ).toHaveAttribute('src', 'blob:clip-source')
  view.unmount()
})

// F62, CLIP-39: ① gates nothing on unsaved settings — typing never takes the open quote away and
// the source picker stays usable — and approving writes the settings before the run starts.
it('keeps the open quote while ① is typed in and saves the settings before starting', async () => {
  const calls: string[] = [],
    starts: unknown[] = [],
    writes: ClipProjectDraft[] = [],
    quotes: unknown[] = []
  // The quote is bound to the SAVED settings, so a landed save rightly reads a new one. The save
  // is held so the typing is still unsaved however long a loaded runner takes to reach the asserts.
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  let holding = false
  mount({
    calls,
    generationStarts: starts,
    projectWrites: writes,
    quoteRequests: quotes,
    projectSaveGate: async () => {
      if (holding) await held
    },
  })
  const { user } = await selectSource()
  await openApproval(20)
  await clipGuideTo('content')
  const savesBefore = calls.filter((call) => call === 'UpdateClipProject').length
  holding = true
  fireEvent.change(screen.getByLabelText('클립 제목'), { target: { value: '제주 여행 2' } })
  await clipGuideTo('sources')
  expect(screen.getByLabelText(/^원본 영상 (다시 )?선택$/)).toBeEnabled()
  // The approval stayed open behind the other questions, and typing never re-read its quote.
  await clipGuideToActions()
  expect(screen.getByRole('button', { name: '바로 만들기' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  expect(quotes).toHaveLength(1)
  const approve = await openApproval(20)
  await waitFor(() => expect(approve).toBeEnabled())
  await user.click(approve)
  // The approval waits for the held settings save rather than starting beside it.
  await waitFor(
    () =>
      expect(calls.filter((call) => call === 'UpdateClipProject').length).toBeGreaterThan(
        savesBefore,
      ),
    { timeout: 3000 },
  )
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(starts).toHaveLength(0)
  release()
  await waitFor(() => expect(starts).toHaveLength(1))
  expect(writes.at(-1)?.title).toBe('제주 여행 2')
  expect(calls.lastIndexOf('UpdateClipProject')).toBeLessThan(calls.indexOf('StartClipGeneration'))
})

it('starts no work after a failed preparation flush and keeps the local edit and save retry reachable', async () => {
  const calls: string[] = [],
    starts: unknown[] = []
  mount({ calls, generationStarts: starts, projectSaveFails: true })
  const { user } = await selectSource()
  await clipGuideTo('content')
  fireEvent.change(screen.getByRole('textbox', { name: '클립 제목' }), {
    target: { value: '저장 실패해도 남는 제목' },
  })
  await user.click(await openApproval(20))
  await screen.findByText('저장하지 못했어요. 입력을 확인하고 저장을 다시 시도해 주세요.')
  expect(starts).toHaveLength(0)
  expect(calls).not.toContain('StartClipGeneration')
  expect(screen.getByRole('button', { name: '바로잡기' })).toBeEnabled()
  await clipGuideTo('content')
  expect(screen.getByRole('textbox', { name: '클립 제목' })).toHaveValue('저장 실패해도 남는 제목')
})

it('refreshes the quote after a model change and never starts while that choice is saving', async () => {
  const quotes: unknown[] = [],
    starts: unknown[] = []
  mount(
    { quoteRequests: quotes, generationStarts: starts },
    {},
    {
      ...models,
      models: [
        ...models.models!,
        { providerId: 'p', modelId: 'w2', label: 'Writer two', stages: [Stage.WRITE] },
      ],
    },
  )
  const { user } = await selectSource()
  await openApproval(20)
  // The models sit on ①'s 확인 while ②'s approval stays mounted; changing one re-reads its quote.
  await clipGuideTo('review')
  await user.click(screen.getByRole('combobox', { name: /작성/ }))
  await user.click(screen.getByRole('option', { name: 'Writer two' }))
  await waitFor(() => expect(quotes).toHaveLength(2))
  expect(screen.getByRole('button', { name: '바로 만들기', hidden: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  expect(quotes[1]).toMatchObject({ writeModel: { providerId: 'p', modelId: 'w2' } })
  expect(starts).toHaveLength(0)
})

it('finishes the locally owned job even when another tab becomes the latest project job', async () => {
  const own: FakeGenerationJobRow = {
    id: 'clip-job',
    kind: 'generate_clip',
    clipProjectId: 'clip',
    status: 'running',
    stage: 'analyze',
  }
  const other: FakeGenerationJobRow = {
    id: 'other-job',
    kind: 'generate_clip',
    clipProjectId: 'clip',
    status: 'running',
    stage: 'prepare',
  }
  let replaceLatest = false
  const view = mount(
    { readProject: (p) => (replaceLatest ? { ...p, latestJob: other } : p) },
    { jobs: [own, other] },
  )
  const { user, revoke } = await selectSource()
  await user.click(await openApproval(20))
  await screen.findByText('영상 분석')
  replaceLatest = true
  await act(() =>
    view.queryClient.invalidateQueries({ queryKey: clipProjectsKey(view.transport, 'alice') }),
  )
  expect(revoke).not.toHaveBeenCalled()
  expect(
    within(screen.getByRole('region', { name: '클립 작업 진행' })).getByLabelText('clip.mp4', {
      selector: 'video',
    }),
  ).toHaveAttribute('src', 'blob:clip-source')
  own.status = 'failed'
  await act(() =>
    view.queryClient.refetchQueries({
      queryKey: createConnectQueryKey({
        schema: GenerationService.method.getGeneration,
        input: { id: own.id },
        transport: view.transport,
        cardinality: 'finite',
      }),
    }),
  )
  // The other tab's job is still running and stays focused; the visible read-only selection
  // keeps the local file and offers no reselection.
  const progress = () => within(screen.getByRole('region', { name: '클립 작업 진행' }))
  await waitFor(() =>
    expect(progress().getByLabelText('clip.mp4', { selector: 'video' })).toHaveAttribute(
      'src',
      'blob:clip-source',
    ),
  )
  expect(revoke).not.toHaveBeenCalled()
  for (const picker of screen.queryAllByLabelText(/^원본 영상 (다시 )?선택$/))
    expect(picker).not.toBeVisible()
})

it('replaces source-bound quotes and sends only the newly displayed quote', async () => {
  const quotes: unknown[] = [],
    starts: unknown[] = []
  mount({ quoteRequests: quotes, generationStarts: starts })
  await selectSource()
  await openApproval(20)
  const { user } = await selectSource()
  // The approval stayed open behind the source screen; back on review it shows the quote for
  // the new sources, read without reopening it.
  expect(screen.getByRole('button', { name: '바로 만들기' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await waitFor(() => expect(quotes).toHaveLength(2))
  await user.click(await openApproval(20))
  await waitFor(() => expect(starts).toHaveLength(1))
  expect(starts[0]).toMatchObject({
    quoteId: 'quote-2',
    approvedMaxCredits: 20,
    batchId: 'batch-2',
  })
})

it('expires approval and requires a refreshed displayed maximum and another explicit click', async () => {
  const starts: unknown[] = [],
    quotes: unknown[] = []
  const options: FakeClipsOptions = {
    quoteExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    quoteRequests: quotes,
    generationStarts: starts,
  }
  mount(options)
  const { user } = await selectSource()
  await openApproval(20)
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000)
  await act(() => initializeI18n('en'))
  fireEvent(window, new Event('focus'))
  expect(
    await screen.findByText('This approval window expired. Check a new ceiling.'),
  ).toBeVisible()
  expect(starts).toHaveLength(0)
  await user.click(screen.getByRole('button', { name: 'Refresh maximum credits' }))
  await waitFor(() => expect(quotes).toHaveLength(2))
  expect(starts).toHaveLength(0)
})

it.each([false, true])(
  'shows affordability without clearing model selections (master=%s)',
  async (master) => {
    const starts: unknown[] = []
    mount({ quoteMaxCredits: 79, generationStarts: starts }, {}, models, {
      plan: master ? ProtoPlan.MASTER : ProtoPlan.FREE,
      balance: { credits: 12, unlimited: master, renewsAt: '2026-09-30T15:00:00Z' },
    })
    await selectSource()
    const button = await openApproval(79)
    if (master) {
      expect(button).toBeEnabled()
      // The breakdown reads as a customer's, with no exemption notice (QUOTA-68).
      await userEvent.click(screen.getByRole('button', { name: '요금 자세히' }))
      expect(screen.queryByText(/마스터는 크레딧을 차감하지/)).not.toBeInTheDocument()
    } else {
      expect(button).toBeDisabled()
      expect(screen.getByText(/크레딧이 79 필요한데 12만 남았어요/)).toBeVisible()
    }
    await clipGuideTo('review')
    expect(screen.getByRole('combobox', { name: /관찰/ })).toHaveTextContent('Video observer')
    expect(starts).toHaveLength(0)
  },
)

// F67, CLIP-96: what the approval resumes is part of what is approved, so it stands outside the
// fold — the reuse line, or, when the prior attempt left nothing reusable, what restarts.
it('states the reuse, or what restarts, without opening the breakdown', async () => {
  const failed: FakeGenerationJobRow = {
    id: 'failed',
    kind: 'generate_clip',
    clipProjectId: 'clip',
    status: 'failed',
    stage: 'observe',
  }
  const view = mount(
    {
      projects: [{ ...project, latestJob: failed }],
      quoteRecovery: { reusedChunks: 2, remainingChunks: 1, responseRetries: 3 },
    },
    { jobs: [failed] },
  )
  await selectSource()
  await openApproval(20)
  expect(screen.getByRole('button', { name: '요금 자세히' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  expect(screen.getByText(/완료된 분석 2개를 재사용하고 1개를 분석해요/)).toBeVisible()
  view.unmount()

  mount({ projects: [{ ...project, latestJob: failed }] }, { jobs: [failed] })
  await selectSource()
  await openApproval(20)
  expect(
    screen.getByText('이전 시도에서 이어 쓸 수 있는 작업이 없어 분석부터 다시 해요.'),
  ).toBeVisible()
})

it('displays a pricing refusal beside generation while leaving the previous result downloadable', async () => {
  rememberClipStep('clip', 'finish')
  mount({ projects: [{ ...project, result }], quoteFails: 'CLIP_MODEL_PRICING_UNAVAILABLE' })
  // A saved result opens in correction; the refusal belongs beside the
  // generation that earned it, on ①.
  expect(await screen.findByLabelText('클립 미리보기')).toHaveAttribute('src', result.viewUrl)
  await goToStep('완성')
  expect(await screen.findByRole('link', { name: /렌더 \d+ 다운로드/ })).toBeEnabled()
  await goToStep('생성')
  await selectSource()
  // The quote is read from the action that asks for it (CLIP-177), and its refusal is said there.
  await clipGuideToActions()
  const trigger = await screen.findByRole('button', { name: '바로 만들기' })
  await waitFor(() => expect(trigger).toBeEnabled())
  await userEvent.click(trigger)
  const panel = within(await screen.findByRole('dialog', { name: '바로 만들기' }))
  await panel.findByRole('alert')
  expect(panel.queryByRole('button', { name: /승인하고 생성/ })).not.toBeInTheDocument()
})

it.each([0, 7])(
  'keeps terminal settlement pending until the authoritative %s-credit charge arrives',
  async (charge) => {
    const job: FakeGenerationJobRow = {
      id: 'settle-job',
      kind: 'generate_clip',
      clipProjectId: 'clip',
      status: 'failed',
      stage: 'analyze',
      failureReason: 'CLIP_PROCESSING_FAILED',
    }
    let accounting: ClipAccounting = {
      jobId: job.id,
      status: 'settling',
      approvedMaxCredits: 79,
      reservedCredits: 40,
      settled: false,
    }
    const view = mount(
      {
        projects: [{ ...project, result, latestJob: job }],
        readProject: (p) => ({ ...p, accounting }),
      },
      { jobs: [job] },
    )
    const credit = within(await screen.findByRole('region', { name: '이번 작업의 크레딧' }))
    // One figure, and not yet: neither the ceiling nor the reservation stands in for it, and a
    // pending settlement is never shown as zero.
    await waitFor(() => expect(credit.getByRole('status')).toHaveTextContent('정산 중'))
    expect(credit.queryByText(/79/)).not.toBeInTheDocument()
    expect(credit.queryByText(/40/)).not.toBeInTheDocument()
    expect(credit.queryByText(/0 크레딧/)).not.toBeInTheDocument()
    accounting = {
      ...accounting,
      status: 'settled',
      finalChargeCredits: charge,
      refundCredits: 40 - charge,
      settled: true,
    }
    await act(() =>
      view.queryClient.invalidateQueries({ queryKey: clipProjectsKey(view.transport, 'alice') }),
    )
    await waitFor(() =>
      expect(credit.getByRole('status')).toHaveTextContent(`${charge} 크레딧 사용`),
    )
    expect(
      credit.getByText(new RegExp(`사용하지 않은 예약 ${40 - charge} 크레딧`)),
    ).toBeInTheDocument()
    // The settlement and the preserved result remain in correction.
    await goToStep('다듬기')
    expect(await screen.findByLabelText('클립 미리보기')).toHaveAttribute('src', result.viewUrl)
  },
)

it('releases previews immediately on logout and pagehide without discarding an accepted batch', async () => {
  const calls: string[] = []
  mount(
    { calls },
    {
      jobs: [
        {
          id: 'clip-job',
          kind: 'generate_clip',
          clipProjectId: 'clip',
          status: 'running',
          stage: 'prepare',
        },
      ],
    },
  )
  const { user, revoke } = await selectSource()
  await user.click(await openApproval(20))
  await screen.findByRole('progressbar', { name: '원본 준비 중' })
  expect(
    within(screen.getByRole('region', { name: '클립 작업 진행' })).getByLabelText('clip.mp4', {
      selector: 'video',
    }),
  ).toHaveAttribute('src', 'blob:clip-source')
  expect(screen.queryByRole('button', { name: '선택 취소' })).not.toBeInTheDocument()
  expect(calls).not.toContain('CancelClipJob')
  act(endSession)
  expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:clip-source')
  expect(screen.queryByLabelText('clip.mp4')).not.toBeInTheDocument()
  fireEvent(window, new Event('pagehide'))
  expect(revoke).toHaveBeenCalledTimes(1)
  expect(calls).not.toContain('DiscardClipSourceBatch')
})

// CLIP-177: ① offers 스토리라인 먼저 beside 바로 만들기, the careful path first, and each opens its
// own quote and approval from itself: the storyline call is one writing call, priced as such, and
// its approval starts StartClipStoryline — never the generation.
it('opens a separate approval for 스토리라인 먼저 and starts the storyline call from it', async () => {
  const storylineStarts: unknown[] = []
  const generationStarts: unknown[] = []
  mount({ storylineStarts, generationStarts })
  await goToStep('생성')
  await selectSource()
  await clipGuideToActions()
  const dock = (await screen.findByRole('button', { name: '바로 만들기' })).closest(
    '[data-action-bar]',
  )!
  expect(
    within(dock as HTMLElement)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label') || button.textContent),
  ).toEqual(['이전: 생성', '스토리라인 먼저', '바로 만들기'])
  await clipGuideToActions()
  const trigger = screen.getByRole('button', { name: '스토리라인 먼저' })
  await waitFor(() => expect(trigger).toBeEnabled())
  await userEvent.click(trigger)
  const panel = within(await screen.findByRole('dialog', { name: '스토리라인 먼저' }))
  const approve = await panel.findByRole('button', {
    name: '최대 12 크레딧 · 승인하고 스토리라인 만들기',
  })
  await userEvent.click(approve)
  await waitFor(() => expect(storylineStarts).toHaveLength(1))
  expect(storylineStarts[0]).toMatchObject({ approvedMaxCredits: 12 })
  expect(generationStarts).toHaveLength(0)
})

function withStoryline(extra: Partial<FakeClipProject> = {}): FakeClipProject {
  return {
    ...project,
    observations: clipObservationsFixture(),
    storyline: {
      paragraphs: [{ text: '음식을 가까이 보여줘요.', observationIds: ['a/0'] }],
      editedByHand: false,
      addedSourceIds: [],
      takenOutObservationIds: [],
    },
    ...extra,
  }
}

/** A clip holding a storyline opens ②; an upload in ① gives the build its batch. */
async function storylineSpace(extra: Partial<FakeClipProject> = {}, clips: FakeClipsOptions = {}) {
  mount({ projects: [withStoryline(extra)], ...clips })
  await findClipStep('스토리라인')
  await goToStep('생성')
  const { user } = await selectSource()
  await goToStep('스토리라인')
  return user
}

async function approveFrom(
  user: ReturnType<typeof userEvent.setup>,
  action: string,
  approve: RegExp,
) {
  const trigger = await screen.findByRole('button', { name: action })
  await waitFor(() => expect(trigger).toBeEnabled())
  await user.click(trigger)
  const panel = within(await screen.findByRole('dialog', { name: action }))
  await user.click(await panel.findByRole('button', { name: approve }))
}

// CLIP-180, CLIP-181: the space's heading row carries 다시 만들기 and the build — 이 스토리로
// 만들기 with no plan — each approved from itself and starting its own work, with nothing to
// confirm while nothing was edited by hand.
it('builds from the storyline and makes it again, each from its own approval', async () => {
  const generationStarts: Array<{ fromStoryline?: boolean }> = []
  const storylineStarts: unknown[] = []
  const user = await storylineSpace({}, { generationStarts, storylineStarts })
  expect(screen.getByRole('button', { name: '다시 만들기' })).toBeVisible()
  expect(screen.queryByRole('button', { name: '이 스토리로 다시 만들기' })).not.toBeInTheDocument()
  await approveFrom(user, '이 스토리로 만들기', /승인하고 생성/)
  await waitFor(() => expect(generationStarts).toHaveLength(1))
  expect(generationStarts[0]!.fromStoryline).toBe(true)
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(storylineStarts).toHaveLength(0)
})

// CLIP-39: the build runs on the storyline the owner is looking at — an edit still saving lands
// before 이 스토리로 만들기 starts.
it('lands a pending storyline edit before the build from it starts', async () => {
  const generationStarts: Array<{ fromStoryline?: boolean }> = []
  const storylineEdits: NonNullable<FakeClipsOptions['storylineEdits']> = []
  const calls: string[] = []
  let release!: () => void
  const held = new Promise<void>((resolve) => (release = resolve))
  let holding = false
  const user = await storylineSpace(
    {},
    {
      calls,
      generationStarts,
      storylineEdits,
      projectSaveGate: async () => {
        if (holding) await held
      },
    },
  )
  await user.click(screen.getByRole('button', { name: '1번째 문단 고치기' }))
  const field = screen.getByRole('textbox', { name: '1번째 문단' })
  holding = true
  await user.type(field, ' 천천히')
  await approveFrom(user, '이 스토리로 만들기', /승인하고 생성/)
  // The storyline save is out and held; the build waits for it rather than starting beside it.
  await waitFor(() => expect(calls).toContain('UpdateClipProject'), { timeout: 3000 })
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(generationStarts).toHaveLength(0)
  release()
  await waitFor(() => expect(generationStarts).toHaveLength(1))
  expect(calls.indexOf('UpdateClipProject')).toBeLessThan(calls.indexOf('StartClipGeneration'))
  expect(generationStarts[0]!.fromStoryline).toBe(true)
  expect(storylineEdits.at(-1)?.[0]?.text).toBe('음식을 가까이 보여줘요. 천천히')
})

it('makes the storyline again from 다시 만들기', async () => {
  const storylineStarts: unknown[] = []
  const user = await storylineSpace({}, { storylineStarts })
  await approveFrom(user, '다시 만들기', /승인하고 스토리라인 만들기/)
  await waitFor(() => expect(storylineStarts).toHaveLength(1))
})

// CLIP-180: work edited by hand is replaced only after one confirmation that says what goes.
it('confirms before remaking a storyline edited by hand', async () => {
  const storylineStarts: unknown[] = []
  const user = await storylineSpace(
    { storyline: { ...withStoryline().storyline!, editedByHand: true } },
    { storylineStarts },
  )
  await approveFrom(user, '다시 만들기', /승인하고 스토리라인 만들기/)
  const confirm = within(await screen.findByRole('dialog', { name: '스토리라인을 다시 만들까요?' }))
  expect(confirm.getByText('직접 고친 스토리라인이 새로 만든 것으로 바뀌어요.')).toBeVisible()
  expect(storylineStarts).toHaveLength(0)
  await user.click(confirm.getByRole('button', { name: '다시 만들기' }))
  await waitFor(() => expect(storylineStarts).toHaveLength(1))
})

it('confirms before rebuilding over a plan edited by hand, and cancels cleanly', async () => {
  const generationStarts: unknown[] = []
  const editing = clipTimelineFixture()
  // The plan's own originals, still retained: the batch the rebuild is quoted against.
  const batch = create(ClipSourceBatchSchema, {
    id: 'retained',
    projectId: project.id,
    state: 'ready',
    current: true,
    expiresAt: '2099-01-01T00:00:00Z',
    sources: editing.sources.map((source) => ({
      id: source.id,
      state: 'ready',
      availability: 'available',
      retentionExpiresAt: '2099-01-01T00:00:00Z',
      metadata: { ...source, contentType: 'video/mp4', bytes: 5n },
    })),
  })
  mount({
    projects: [
      withStoryline({
        editPlanRevision: 2,
        renderedPlanRevision: 1,
        editing,
        planEditedByHand: true,
      }),
    ],
    retainedBatches: [batch],
    generationStarts,
  })
  const user = userEvent.setup()
  await user.click(await findClipStep('스토리라인'))
  await approveFrom(user, '이 스토리로 다시 만들기', /승인하고 생성/)
  const confirm = within(await screen.findByRole('dialog', { name: '이 스토리로 다시 만들까요?' }))
  expect(
    confirm.getByText('직접 고친 흐름과 자막이 사라지고 이 스토리로 새로 만들어요.'),
  ).toBeVisible()
  await user.click(confirm.getByRole('button', { name: '취소' }))
  expect(generationStarts).toHaveLength(0)
})

// CLIP-181: the request field sends the owner's words through its own approval.
it('sends a storyline request through its own approval', async () => {
  const storylineRequestStarts: Array<{ request?: string }> = []
  const user = await storylineSpace({}, { storylineRequestStarts })
  const request = '가게 소개를 먼저 🥗\n그다음은  그대로'
  fireEvent.change(screen.getByLabelText('스토리라인 수정 요청'), { target: { value: request } })
  expect(storylineRequestStarts).toHaveLength(0)
  await approveFrom(user, '스토리라인 수정 요청 보내기', /승인하고 스토리라인 고치기/)
  await waitFor(() => expect(storylineRequestStarts).toHaveLength(1))
  expect(storylineRequestStarts[0]!.request).toBe(request)
})

// CLIP-133: the request record lists storyline requests with the others.
it('lists a storyline request in the request record', async () => {
  mount({
    projects: [
      withStoryline({
        requests: [
          { kind: 'storyline', body: '가게 소개를 먼저', createdAt: '2026-09-28T00:00:00Z' },
        ],
      }),
    ],
  })
  await screen.findByRole('heading', { name: '스토리라인', level: 2 })
  await goToStep('생성')
  await clipGuideTo('sources')
  await userEvent.click(await screen.findByText(/AI에 요청한 내용 1건/))
  expect(screen.getByText(/스토리라인 수정 요청/)).toBeVisible()
  expect(screen.getByText('가게 소개를 먼저')).toBeVisible()
})

// CLIP-131: ②'s revision composer names no target and never targets the storyline: one request
// is quoted as auto.
it('sends ④’s revision as one auto request, apart from the storyline', async () => {
  const revisionQuotes: Array<{ target: string }> = []
  const user = await storylineSpace(
    { editPlanRevision: 1, renderedPlanRevision: 1, editing: clipTimelineFixture() },
    { revisionQuotes },
  )
  await goToStep('다듬기')
  await user.type(screen.getByLabelText('수정 요청을 입력하세요'), '자막을 짧게')
  await user.click(screen.getByRole('button', { name: 'AI에 수정 요청' }))
  const sheet = within(await screen.findByRole('dialog', { name: 'AI에 수정 요청' }))
  expect(sheet.queryByRole('tablist', { name: '고칠 대상' })).not.toBeInTheDocument()
  await sheet.findByRole('button', { name: /승인하고 수정 요청/ }, { timeout: 3000 })
  expect(revisionQuotes.at(-1)).toMatchObject({ target: '' })
})

it('names a refused browser codec and never starts a parent or native preparation', async () => {
  preparationFixture.unsupported = true
  const starts: unknown[] = [],
    calls: string[] = []
  mount({ generationStarts: starts, calls })
  const { user } = await selectSource()
  await user.click(await openApproval(20))
  expect(await screen.findByText(/필요한 영상·오디오 코덱을 지원하지 않아요/)).toBeVisible()
  expect(starts).toHaveLength(0)
  expect(calls).not.toContain('StartClipGeneration')
})

it.each(['storyline', 'generate', 'fromStoryline'] as const)(
  'requires explicit server approval for %s when browser analysis is unqualified',
  async (mode) => {
    preparationFixture.qualified = false
    // Even an unusable browser must not be touched by an explicitly approved native attempt.
    preparationFixture.unsupported = true
    const generationStarts: Array<{ analysisPreparationId?: string }> = []
    const storylineStarts: Array<{ analysisPreparationId?: string }> = []
    const clips = { generationStarts, storylineStarts }
    let user: ReturnType<typeof userEvent.setup>
    if (mode === 'fromStoryline') user = await storylineSpace({}, clips)
    else {
      mount(clips)
      user = (await selectSource()).user
    }
    const action =
      mode === 'storyline'
        ? '스토리라인 먼저'
        : mode === 'generate'
          ? '바로 만들기'
          : '이 스토리로 만들기'
    const trigger = await screen.findByRole('button', { name: action })
    await waitFor(() => expect(trigger).toBeEnabled())
    await user.click(trigger)
    const panel = within(await screen.findByRole('dialog', { name: action }))
    expect(panel.getByText('서버에서 원본 영상을 준비하고 분석해요.')).toBeVisible()
    expect(generationStarts).toHaveLength(0)
    expect(storylineStarts).toHaveLength(0)
    await user.dblClick(await panel.findByRole('button', { name: /^서버 분석 · 최대/ }))
    const started = mode === 'storyline' ? storylineStarts : generationStarts
    await waitFor(() => expect(started).toHaveLength(1))
    expect(started[0]?.analysisPreparationId).toBe('')
    expect(preparationFixture.runs).toBe(0)
    expect(preparationFixture.refused).toBe(false)
  },
)

it('does not activate a qualified readiness record for a different analysis profile', async () => {
  preparationFixture.profile = 'unrecognized-profile'
  mount()
  const { user } = await selectSource()
  await clipGuideToActions()
  await user.click(await screen.findByRole('button', { name: '바로 만들기' }))
  expect(await screen.findByText('서버에서 원본 영상을 준비하고 분석해요.')).toBeVisible()
  expect(preparationFixture.runs).toBe(0)
})

// CLIP-234: while a selected source lacks an observation ①'s 확인 ends on 관찰하기, which quotes and
// approves the analysis alone and starts it through browser preparation in the focused job view.
it('analyzes from ①’s 관찰하기 with its own quote, through browser preparation', async () => {
  const calls: string[] = [],
    analyses: unknown[] = []
  mount({ calls, analysisStarts: analyses })
  const { user } = await selectSource()
  await clipGuideTo('review')
  const analyze = await screen.findByRole('button', { name: '관찰하기' })
  await waitFor(() => expect(analyze).toBeEnabled())
  await user.click(analyze)
  const approve = await screen.findByRole('button', { name: /크레딧 · 승인하고 관찰하기$/ })
  expect(calls).toContain('QuoteClipAnalysis')
  expect(calls).not.toContain('QuoteClipGeneration')
  await waitFor(() => expect(approve).toBeEnabled())
  await user.click(approve)
  await waitFor(() => expect(analyses).toHaveLength(1))
  expect(preparationFixture.runs).toBe(1)
  expect(analyses[0]).toMatchObject({ analysisPreparationId: 'preparation-fixture' })
  expect(calls).not.toContain('StartClipGeneration')
  expect(calls).not.toContain('StartClipStoryline')
})
