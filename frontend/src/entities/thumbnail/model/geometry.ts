import type { CoverDraft, CoverRatio, ThumbnailStyle } from './types'

/** The frame's sides for a ratio, in any unit: the preview and the saved file share them. */
export function frameOf(ratio: CoverRatio): { width: number; height: number } {
  return ratio === 'square' ? { width: 1, height: 1 } : { width: 4, height: 3 }
}

/** Where the photo is drawn inside the frame, as fractions of the frame: the photo covers the
 *  frame, is enlarged by `zoom`, and slides across the room that leaves by the offsets. The
 *  preview's `<img>` and the saved file's canvas place it with these same four numbers. */
export function photoRect(
  ratio: CoverRatio,
  photo: { width: number; height: number },
  draft: Pick<CoverDraft, 'offsetX' | 'offsetY' | 'zoom'>,
) {
  const frame = frameOf(ratio)
  const naturalWidth = photo.width || 1
  const naturalHeight = photo.height || 1
  const scale = Math.max(frame.width / naturalWidth, frame.height / naturalHeight) * draft.zoom
  const width = naturalWidth * scale
  const height = naturalHeight * scale
  const x = ((frame.width - width) * (draft.offsetX + 1)) / 2
  const y = ((frame.height - height) * (draft.offsetY + 1)) / 2
  return {
    x: x / frame.width,
    y: y / frame.height,
    width: width / frame.width,
    height: height / frame.height,
  }
}

/** One press of a move or size control. */
export const COVER_STEP = { offset: 0.25, zoom: 0.25, zoomMax: 2 } as const

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** The draft after one press: a direction moves the PICTURE that way (so → shows more of its left
 *  side), and size grows or shrinks it within 1…2. */
export function nudge(
  draft: CoverDraft,
  move: 'up' | 'down' | 'left' | 'right' | 'bigger' | 'smaller',
): CoverDraft {
  const step = COVER_STEP.offset
  switch (move) {
    case 'left':
      return { ...draft, offsetX: clamp(draft.offsetX + step, -1, 1) }
    case 'right':
      return { ...draft, offsetX: clamp(draft.offsetX - step, -1, 1) }
    case 'up':
      return { ...draft, offsetY: clamp(draft.offsetY + step, -1, 1) }
    case 'down':
      return { ...draft, offsetY: clamp(draft.offsetY - step, -1, 1) }
    case 'bigger':
      return { ...draft, zoom: clamp(draft.zoom + COVER_STEP.zoom, 1, COVER_STEP.zoomMax) }
    case 'smaller':
      return { ...draft, zoom: clamp(draft.zoom - COVER_STEP.zoom, 1, COVER_STEP.zoomMax) }
  }
}

/** Whether a press would change anything: a picture already at its edge does not move further. */
export function canNudge(draft: CoverDraft, move: Parameters<typeof nudge>[1]): boolean {
  const next = nudge(draft, move)
  return (
    next.offsetX !== draft.offsetX || next.offsetY !== draft.offsetY || next.zoom !== draft.zoom
  )
}

/** The words' size as a share of the frame's width, their line height, and how many lines they
 *  may take before the rest is cut. */
export const COVER_TEXT = { size: 0.078, lineHeight: 1.25, maxLines: 2, padX: 0.05, padY: 0.035 }

/** The words the cover carries: the title as it stands, the owner's own line, or none. */
export function coverText(
  draft: Pick<CoverDraft, 'textMode' | 'ownText'>,
  style: Pick<ThumbnailStyle, 'overlay'> | undefined,
  title: string,
): string {
  if (!style?.overlay || draft.textMode === 'none') return ''
  return (draft.textMode === 'own' ? draft.ownText : title).trim()
}

/** Whether two drafts would make the same picture. */
export function sameDraft(a: CoverDraft | undefined, b: CoverDraft | undefined): boolean {
  if (!a || !b) return a === b
  return (
    a.photo === b.photo &&
    a.offsetX === b.offsetX &&
    a.offsetY === b.offsetY &&
    a.zoom === b.zoom &&
    a.styleId === b.styleId &&
    a.textMode === b.textMode &&
    a.ownText === b.ownText
  )
}
