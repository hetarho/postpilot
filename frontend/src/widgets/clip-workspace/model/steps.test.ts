import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ClipProject } from '@/entities/clip-project'
import type { GenerationJob } from '@/entities/generation-job'
import {
  canEnterClipFlowStep,
  clipFlowSteps,
  clipSteps,
  reachedClipStep,
  rememberClipStep,
  stepForProject,
} from './steps'

const failedJob = (kind: string, stage: string): GenerationJob => ({
  id: 'job',
  kind,
  status: 'failed',
  stage,
  progressDone: 0,
  progressTotal: 0,
  failure: undefined,
  postSlug: '',
  clipProjectId: 'one',
  observeModel: undefined,
  writeModel: undefined,
  createdAt: '2026-09-11',
  updatedAt: '2026-09-11',
  targetLanguage: undefined,
})

const base: ClipProject = {
  id: 'one',
  title: '여행',
  videoTemplateId: 'tpl',
  ratio: 'vertical',
  targetDurationMs: 30000,
  disclosure: 'ad',
  createdAt: '2026-09-11',
  updatedAt: '2026-09-11',
  editPlanRevision: 0,
  renderedPlanRevision: 0,
}
const result = { contentType: 'video/mp4', bytes: 1, durationMs: 1000, createdAt: '2026-09-11' }

const observations: ClipProject['observations'] = {
  status: 'available',
  sources: [
    {
      source: {
        id: 'a',
        fingerprint: 'fa',
        filename: 'a.mp4',
        durationMs: 1000,
        width: 1080,
        height: 1920,
        allowedRatePermille: [1000],
      },
      segments: [],
    },
  ],
}
const storyline = {
  paragraphs: [],
  editedByHand: false,
  addedSourceIds: [],
  takenOutObservationIds: [],
}

describe('clipSteps', () => {
  // THEME-39: the clip runs the post's five stations under the same short names.
  it('lists the five shared stations', () => {
    expect(clipSteps().map((step) => step.value)).toEqual([
      'generate',
      'observe',
      'storyline',
      'refine',
      'finish',
    ])
    expect(clipSteps().map((step) => step.label)).toEqual([
      '생성',
      '관찰',
      '스토리라인',
      '다듬기',
      '완성',
    ])
  })
})

describe('stepForProject', () => {
  it('opens a project with no observation, storyline or plan on ① 생성', () => {
    expect(stepForProject(base)).toBe('generate')
    expect(stepForProject({ ...base, observations: { status: 'empty', sources: [] } })).toBe(
      'generate',
    )
  })

  it('opens a project holding observations only on ② 관찰', () => {
    expect(
      stepForProject({
        ...base,
        observations,
      }),
    ).toBe('observe')
  })

  it('opens a project holding a storyline and no plan on ③ 스토리라인', () => {
    expect(
      stepForProject({
        ...base,
        observations,
        storyline,
      }),
    ).toBe('storyline')
  })

  it('opens a project whose plan is newer than its render on 클립 다듬기', () => {
    expect(stepForProject({ ...base, editPlanRevision: 2, renderedPlanRevision: 1, result })).toBe(
      'refine',
    )
  })

  it('keeps editing and its previous render available after generation failure', () => {
    expect(
      stepForProject({
        ...base,
        editPlanRevision: 2,
        renderedPlanRevision: 2,
        result,
        latestJob: failedJob('generate_clip', 'prepare'),
      }),
    ).toBe('refine')
  })

  it('sends a failed rerender back to the correction that re-runs it', () => {
    expect(
      stepForProject({
        ...base,
        editPlanRevision: 3,
        renderedPlanRevision: 2,
        result,
        latestJob: failedJob('render_clip', 'render'),
      }),
    ).toBe('refine')
  })

  it('keeps a rendered unfinalized project on 클립 다듬기', () => {
    expect(stepForProject({ ...base, editPlanRevision: 2, renderedPlanRevision: 2, result })).toBe(
      'refine',
    )
  })

  // CLIP-36: a confirmed or finalized project opens ③; a plan saved since 확정 opens ② again.
  it('opens a confirmed or finalized project on 영상 완성', () => {
    const confirmed = { ...base, editPlanRevision: 2, renderedPlanRevision: 2, result }
    const record = { planRevision: 2, at: '2026-09-12' }
    const finalized = { at: '2026-09-13', planRevision: 2, resultId: 'result' }
    expect(stepForProject({ ...confirmed, confirmed: record })).toBe('finish')
    expect(stepForProject({ ...confirmed, confirmed: record, editPlanRevision: 3 })).toBe('refine')
    expect(stepForProject({ ...confirmed, finalized })).toBe('finish')
    expect(
      stepForProject({ ...confirmed, finalized, publishedUrl: 'https://clip.naver.com/x' }),
    ).toBe('finish')
  })
})

describe('the step a project was last shown on (CLIP-36, THEME-39)', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('opens on the later of the facts and the remembered step, per owner and clip', () => {
    expect(reachedClipStep('alice', base)).toBe('generate')
    rememberClipStep('alice', 'one', 'storyline')
    expect(window.localStorage.getItem('postpilot:clip-step:alice:one')).toBe('storyline')
    expect(reachedClipStep('alice', base)).toBe('storyline')
    // Another owner or project remembers nothing of it.
    expect(reachedClipStep('bob', base)).toBe('generate')
    expect(reachedClipStep('alice', { ...base, id: 'two' })).toBe('generate')
    // A remembered step behind the facts never moves the project back.
    expect(reachedClipStep('alice', { ...base, editPlanRevision: 1 })).toBe('refine')
  })

  it('falls back to the facts when storage throws or holds an unknown value', () => {
    window.localStorage.setItem('postpilot:clip-step:alice:one', 'somewhere')
    expect(reachedClipStep('alice', { ...base, observations })).toBe('observe')
    // The live object's own prototype: jsdom's Storage on Node 24, Node's own one on Node 26.
    const storage = Object.getPrototypeOf(window.localStorage) as Storage
    vi.spyOn(storage, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(() => rememberClipStep('alice', 'one', 'finish')).not.toThrow()
    expect(reachedClipStep('alice', { ...base, observations })).toBe('observe')
  })
})

describe("the clip's one guided row (CLIP-36, CLIP-225)", () => {
  const label = (screen: string) => screen
  it("runs ①'s screens, 요청 only while sponsored, then the stations", () => {
    expect(clipFlowSteps(false, label).map((step) => step.value)).toEqual([
      'kind',
      'sources',
      'template',
      'content',
      'style',
      'note',
      'review',
      'observe',
      'storyline',
      'refine',
      'finish',
    ])
    expect(clipFlowSteps(true, label)).toHaveLength(12)
    expect(clipFlowSteps(true, label)[1]?.value).toBe('requirements')
  })

  it('never jumps past a held screen, nor to a station of an unminted project', () => {
    const steps = clipFlowSteps(false, label)
    expect(canEnterClipFlowStep(steps, 'kind', 'storyline', { minted: true })).toBe(true)
    expect(canEnterClipFlowStep(steps, 'kind', 'observe', { minted: false })).toBe(false)
    expect(canEnterClipFlowStep(steps, 'kind', 'review', { minted: false })).toBe(true)
    const held = { content: '필수 항목: 가격' }
    expect(canEnterClipFlowStep(steps, 'kind', 'style', { minted: true, held })).toBe(false)
    expect(canEnterClipFlowStep(steps, 'kind', 'content', { minted: true, held })).toBe(true)
  })
})
