import {
  addCoverRun,
  linkPostCover,
  nextCoverId,
  readCoverFrame,
  readCoverRun,
  updateCoverFrame,
  updateCoverRun,
  type CoverPhoto,
  type CoverRatio,
  type CoverRun,
  type FollowKey,
} from '@/entities/cover'
import { recordCredits } from '@/entities/plan'
import { coverModel, perImageCredits } from './cover-models'

/** How long the mock AI takes to draw, so a run is seen to run. */
export const RUN_MS = 1800
export const REROLL_MS = 1400

/** A run's ceiling: every image at the model's per-image hold. */
export function coverQuote(modelId: string, count: 1 | 2) {
  const perImage = perImageCredits(modelId)
  return { perImage, max: perImage * count }
}

/** What a finished run used of what it held — the mock settles at about four fifths. */
function settle(max: number) {
  const used = Math.round(max * 0.8)
  return { max, used, refunded: max - used }
}

export interface CoverRunInput {
  frameId: string
  postSlug?: string
  photo: CoverPhoto
  title: string
  ratio: CoverRatio
  follow: FollowKey[]
  avoid: string
  count: 1 | 2
  modelId: string
}

/** Starts a decoration run the owner pressed for: the ceiling is held now, the run answers after
 *  a moment with the drawings, and what it did not use goes back. */
export function startCoverRun(input: CoverRunInput): string {
  const id = nextCoverId('run')
  const { max } = coverQuote(input.modelId, input.count)
  const model = coverModel(input.modelId)
  const run: CoverRun = {
    id,
    frameId: input.frameId,
    postSlug: input.postSlug,
    photo: input.photo,
    title: input.title,
    ratio: input.ratio,
    follow: input.follow,
    avoid: input.avoid,
    count: input.count,
    model: { id: input.modelId, label: model.label },
    status: 'running',
    results: [],
    selected: 0,
    credits: { max },
    conditions: [],
    logo: false,
    savedToFrame: false,
    createdAt: new Date().toISOString(),
  }
  addCoverRun(run)
  recordCredits({ kind: 'spend', credits: max, label: 'cover-run' })
  window.setTimeout(() => {
    const credits = settle(max)
    updateCoverRun(id, () => ({
      status: 'done',
      results: Array.from({ length: input.count }, (_, index) => ({
        id: `${id}-${index + 1}`,
        variant: index,
      })),
      credits,
    }))
    if (credits.refunded)
      recordCredits({ kind: 'refund', credits: credits.refunded, label: 'cover-run' })
  }, RUN_MS)
  return id
}

/** A cover from the frame's saved decoration: no AI, no credits. */
export function coverFromSavedDecor(input: Omit<CoverRunInput, 'count' | 'modelId'>): string {
  const frame = readCoverFrame(input.frameId)
  const id = nextCoverId('run')
  addCoverRun({
    id,
    frameId: input.frameId,
    postSlug: input.postSlug,
    photo: input.photo,
    title: input.title,
    ratio: input.ratio,
    follow: input.follow,
    avoid: input.avoid,
    count: 1,
    model: { id: '', label: '' },
    status: 'saved',
    results: [{ id: `${id}-1`, variant: frame?.savedDecor?.variant ?? 0 }],
    selected: 0,
    credits: { max: 0, used: 0, refunded: 0 },
    conditions: [],
    logo: false,
    savedToFrame: true,
    createdAt: new Date().toISOString(),
  })
  return id
}

/** 장식만 다시: the chosen result's decoration drawn again on one image's ceiling; the photo, the
 *  title and the logo stay as they are. */
export function rerollDecor(runId: string): void {
  const run = readCoverRun(runId)
  if (!run || run.reroll?.status === 'running') return
  const max = perImageCredits(run.model.id)
  updateCoverRun(runId, () => ({ reroll: { status: 'running', credits: { max } } }))
  recordCredits({ kind: 'spend', credits: max, label: 'cover-reroll' })
  window.setTimeout(() => {
    const credits = { max, used: Math.round(max * 0.75), refunded: max - Math.round(max * 0.75) }
    updateCoverRun(runId, (current) => ({
      reroll: { status: 'done', credits },
      results: current.results.map((result, index) =>
        index === current.selected ? { ...result, variant: result.variant + 2 } : result,
      ),
    }))
    if (credits.refunded)
      recordCredits({ kind: 'refund', credits: credits.refunded, label: 'cover-reroll' })
  }, REROLL_MS)
}

/** Keeps the chosen decoration in the frame, so the next cover from it needs no AI. */
export function saveDecorToFrame(runId: string): void {
  const run = readCoverRun(runId)
  const result = run?.results[run.selected]
  if (!run || !result) return
  updateCoverFrame(run.frameId, {
    savedDecor: { variant: result.variant, savedAt: new Date().toISOString() },
  })
  updateCoverRun(runId, () => ({ savedToFrame: true }))
}

/** Makes the chosen result the post's 대표 이미지. */
export function linkCover(runId: string, postTitle: string): void {
  const run = readCoverRun(runId)
  const frame = run && readCoverFrame(run.frameId)
  const result = run?.results[run.selected]
  if (!run || !run.postSlug || !frame || !result) return
  linkPostCover({
    postSlug: run.postSlug,
    runId,
    look: frame.look,
    variant: result.variant,
    photo: run.photo,
    title: run.title || postTitle,
    ratio: run.ratio,
    logo: run.logo,
    frameName: frame.name,
    linkedAt: new Date().toISOString(),
  })
}
