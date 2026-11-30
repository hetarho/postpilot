import { useState } from 'react'
import {
  newSeed,
  saveCoverSession,
  savePostCover,
  settleCoverRun,
  updatePostCover,
  useCoverModelId,
  type CoverArt,
  type CoverColor,
  type CoverSession,
  type CoverSettlement,
  type CoverStyle,
  type PostCover,
  initialCoverText,
} from '@/entities/cover'
import { coverPrice } from './cover-models'

/** How long the prototype's AI takes to answer: long enough to read as work, never a wait. */
const RUN_MS = { drafts: 1600, finish: 1900, vertical: 1500 } as const
export type CoverRunKind = keyof typeof RUN_MS

/** A redraw asked for in words: 색만 바꾸기 keeps the shapes and moves every paint to its
 *  neighbour; 더 단순하게 keeps the paints and draws fewer shapes. */
export type DraftRequest = 'recolor' | 'simpler'

const NEIGHBOUR: Record<CoverColor, CoverColor> = {
  apricot: 'pink',
  pink: 'mustard',
  mustard: 'olive',
  olive: 'mint',
  mint: 'sky',
  sky: 'navy',
  navy: 'charcoal',
  charcoal: 'ink',
  ink: 'navy',
  cream: 'cream',
}

/** What a run settled: a quarter of the ceiling comes back, as a run that drew less than it
 *  reserved would return it. */
function settle(maxCredits: number): CoverSettlement {
  const usedCredits = Math.round(maxCredits * 0.75)
  return { maxCredits, usedCredits, returnedCredits: maxCredits - usedCredits }
}

export function draftCeiling(modelId: string) {
  return coverPrice(modelId).draft * 4
}

export function finishCeiling(modelId: string) {
  return coverPrice(modelId).finish
}

/** The prototype's drawing AI, started only by the owner's press: four small drafts, one large
 *  finish of the picked draft, and a vertical copy. Each answers after a short wait with drawings
 *  made from the session's recipe, and settles what it used. */
export function useCoverRun(slug: string) {
  const modelId = useCoverModelId()
  const [running, setRunning] = useState<CoverRunKind | null>(null)
  const run = (kind: CoverRunKind, done: () => void) => {
    setRunning(kind)
    window.setTimeout(() => {
      done()
      setRunning(null)
    }, RUN_MS[kind])
  }

  const drawDrafts = (session: CoverSession, request?: DraftRequest, then?: () => void) =>
    run('drafts', () => {
      const base: Omit<CoverArt, 'seed'> = {
        drawing: session.drawing,
        colors: session.colors,
        texture: session.texture,
        textSpot: session.textSpot,
        ratio: session.ratio,
        simple: false,
      }
      const drafts =
        request && session.drafts.length > 0
          ? session.drafts.map((draft) =>
              request === 'recolor'
                ? { ...draft, colors: draft.colors.map((color) => NEIGHBOUR[color]) }
                : { ...draft, simple: true },
            )
          : [0, 1, 2, 3].map(() => ({ ...base, seed: newSeed() }))
      const settlement = settle(draftCeiling(modelId))
      settleCoverRun(settlement)
      saveCoverSession({
        ...session,
        colors: drafts[0]!.colors,
        drafts,
        chosen: 0,
        draftsSettlement: settlement,
      })
      then?.()
    })

  const finish = (
    session: CoverSession,
    title: string,
    style: CoverStyle | undefined,
    then?: () => void,
  ) =>
    run('finish', () => {
      const draft = session.drafts[session.chosen]
      if (!draft) return
      const settlement = settle(finishCeiling(modelId))
      settleCoverRun(settlement)
      const cover: PostCover = {
        slug,
        art: { ...draft },
        text: initialCoverText(title, style),
        badgeSpot: style?.badgeSpot ?? 'bottom-right',
        styleId: session.styleId,
        finalSettlement: settlement,
        madeAt: new Date().toISOString(),
      }
      savePostCover(cover)
      then?.()
    })

  const drawVertical = (cover: PostCover) =>
    run('vertical', () => {
      const settlement = settle(finishCeiling(modelId))
      settleCoverRun(settlement)
      updatePostCover(slug, (current) => ({
        ...current,
        vertical: { ...cover.art, ratio: '9:16', textSpot: 'middle' },
        verticalSettlement: settlement,
      }))
    })

  return { running, drawDrafts, finish, drawVertical, modelId }
}
