import { useSyncExternalStore } from 'react'
import type { CoverFrame, CoverRun, PostCover } from '../model/types'

/** The cover studio's data, kept in memory for this session. No service answers for covers yet:
 *  this store stands where the cover RPCs will, with the shapes a screen reads, and resets on a
 *  reload like the rest of the prototype's data. */
interface CoverState {
  frames: readonly CoverFrame[]
  runs: readonly CoverRun[]
  covers: readonly PostCover[]
  /** The model a decoration run uses (AI 토너먼트's 썸네일 row). */
  modelId: string
}

export const DEFAULT_COVER_MODEL = 'openai/gpt-image-1'

const SEED: CoverState = {
  frames: [
    {
      id: 'frame-tape',
      name: '종이 테이프 기록',
      look: {
        motif: 'paper-tape',
        palette: { paper: '#FBF6EC', ink: '#4A3B2A', accent: '#D9B98A', soft: '#E9DCC6' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
        font: 'sans',
      },
      references: [
        { id: 'ref-tape-1', variant: 0, rights: 'own' },
        { id: 'ref-tape-2', variant: 1, rights: 'own' },
      ],
      usage: '내가 만든 디자인 · 내 글에 자유롭게',
      follow: ['color', 'ornament', 'layout'],
      avoid: '장식을 과하게 하지 않기',
      memo: '사진은 크게, 테이프는 모서리에만. 가게 문의 02-000-0000은 사진 아래 작게.',
      layouts: ['1:1', '4:3', '9:16'],
      savedDecor: { variant: 0, savedAt: '2026-11-24T03:00:00Z' },
      pairedTemplate: { id: 'tmpl-cafe', name: '카페 기록', confirmed: true },
      version: 1,
      changeNote: '처음 만든 판',
      source: { kind: 'own' },
      createdAt: '2026-11-20T03:00:00Z',
    },
    {
      id: 'frame-soft',
      name: '둥근 모서리 카드',
      look: {
        motif: 'soft-card',
        palette: { paper: '#FFF4EC', ink: '#5B3A2E', accent: '#F4A98A', soft: '#FDE3D3' }, // style-escape: a cover's own palette, drawn into the image, not UI colour
        font: 'sans',
      },
      references: [{ id: 'ref-soft-1', variant: 0, rights: 'received' }],
      usage: '받은 사람의 글 썸네일에만 · 다시 팔거나 나눌 수 없음',
      follow: ['color', 'ornament', 'layout'],
      avoid: '',
      memo: '',
      layouts: ['1:1', '4:3'],
      version: 1,
      changeNote: '처음 공개한 판',
      source: {
        kind: 'received',
        creatorId: 'creator-today',
        creatorName: '오늘의 표지',
        listingId: 'listing-soft',
        version: 1,
        receivedAt: '2026-11-02T09:00:00Z',
      },
      createdAt: '2026-11-02T09:00:00Z',
    },
  ],
  runs: [
    {
      id: 'run-seongsu',
      frameId: 'frame-tape',
      postSlug: 'seongsu-latte',
      photo: { kind: 'post', postSlug: 'seongsu-latte', filename: 'IMG_4115.jpg' },
      title: '성수동 라테 한 잔',
      ratio: '4:3',
      follow: ['color', 'ornament', 'layout'],
      avoid: '장식을 과하게 하지 않기',
      count: 2,
      model: { id: DEFAULT_COVER_MODEL, label: 'GPT Image 1' },
      status: 'done',
      results: [
        { id: 'run-seongsu-1', variant: 0 },
        { id: 'run-seongsu-2', variant: 1 },
      ],
      selected: 0,
      credits: { max: 24, used: 19, refunded: 5 },
      conditions: [{ line: '라테가 크게 보이게', ticked: false }],
      logo: false,
      savedToFrame: false,
      createdAt: '2026-11-30T05:20:00Z',
    },
  ],
  covers: [],
  modelId: DEFAULT_COVER_MODEL,
}

let state: CoverState = SEED
let sequence = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function update(next: (current: CoverState) => CoverState) {
  state = next(state)
  for (const listener of listeners) listener()
}

function useCoverState<T>(select: (current: CoverState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  )
}

export function nextCoverId(prefix: string): string {
  sequence += 1
  return `${prefix}-${Date.now().toString(36)}-${sequence}`
}

/** Back to the seed: for a test that starts from a known account. */
export function resetCoverStore(): void {
  state = SEED
  for (const listener of listeners) listener()
}

export const useCoverFrames = () => useCoverState((current) => current.frames)
export const useCoverFrame = (id: string | undefined) =>
  useCoverState((current) => current.frames.find((frame) => frame.id === id))
export const useCoverRun = (id: string | undefined) =>
  useCoverState((current) => current.runs.find((run) => run.id === id))
export const usePostCovers = () => useCoverState((current) => current.covers)
export const usePostCover = (slug: string | undefined) =>
  useCoverState((current) => current.covers.find((cover) => cover.postSlug === slug))
export const useCoverModelId = () => useCoverState((current) => current.modelId)

/** The newest run, of one post when a slug is given. */
export function useLatestCoverRun(postSlug?: string) {
  return useCoverState((current) =>
    current.runs.find((run) => (postSlug === undefined ? true : run.postSlug === postSlug)),
  )
}

export function readCoverFrame(id: string): CoverFrame | undefined {
  return state.frames.find((frame) => frame.id === id)
}

export function readCoverRun(id: string): CoverRun | undefined {
  return state.runs.find((run) => run.id === id)
}

export function addCoverFrame(frame: CoverFrame): void {
  update((current) => ({ ...current, frames: [frame, ...current.frames] }))
}

export function updateCoverFrame(id: string, patch: Partial<CoverFrame>): void {
  update((current) => ({
    ...current,
    frames: current.frames.map((frame) => (frame.id === id ? { ...frame, ...patch } : frame)),
  }))
}

export function addCoverRun(run: CoverRun): void {
  update((current) => ({ ...current, runs: [run, ...current.runs] }))
}

export function updateCoverRun(id: string, patch: (run: CoverRun) => Partial<CoverRun>): void {
  update((current) => ({
    ...current,
    runs: current.runs.map((run) => (run.id === id ? { ...run, ...patch(run) } : run)),
  }))
}

/** Links a cover to its post, in place of the one linked before. */
export function linkPostCover(cover: PostCover): void {
  update((current) => ({
    ...current,
    covers: [cover, ...current.covers.filter((each) => each.postSlug !== cover.postSlug)],
  }))
}

export function updatePostCover(slug: string, patch: Partial<PostCover>): void {
  update((current) => ({
    ...current,
    covers: current.covers.map((cover) =>
      cover.postSlug === slug ? { ...cover, ...patch } : cover,
    ),
  }))
}

export function setCoverModel(modelId: string): void {
  update((current) => ({ ...current, modelId }))
}
