import { COVER_FACES } from '../config/faces'
import { COVER_TEXT, frameOf, photoRect } from '../model/geometry'
import type { CoverDraft, CoverPhoto, ThumbnailStyle } from '../model/types'

/** The saved file's long side, in pixels: what a blog's list and search draw a 대표 이미지 from. */
const FILE_WIDTH = 1080

/** A token's colour as the stylesheet resolves it, for the canvas, which cannot read a class. */
function tokenColour(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    // CORS-loaded so the canvas stays origin-clean and can be read back (DEPLOY.md §5).
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('cover photo did not load'))
    image.src = src
  })
}

/** Breaks the words into lines that fit `width`, at spaces where it can and between syllables
 *  where one word is wider than the line; the last allowed line ends in … when words remain. */
function wrap(context: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const lines: string[] = []
  let line = ''
  const push = (next: string) => {
    lines.push(next)
    return ''
  }
  for (const word of text.split(/\s+/u).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word
    if (context.measureText(candidate).width <= width) {
      line = candidate
      continue
    }
    if (line) line = push(line)
    if (context.measureText(word).width <= width) {
      line = word
      continue
    }
    for (const syllable of word) {
      if (context.measureText(line + syllable).width > width && line) line = push(line)
      line += syllable
    }
  }
  if (line) lines.push(line)
  if (lines.length <= max) return lines
  const kept = lines.slice(0, max)
  let last = kept[max - 1]
  while (last && context.measureText(`${last}…`).width > width) last = last.slice(0, -1)
  kept[max - 1] = `${last}…`
  return kept
}

/** Draws the 대표 이미지 the preview shows into a PNG: the same photo rectangle, face, size, place
 *  and band (`CoverImage`). Client work only — no request beyond the photo already on screen. */
export async function renderCover({
  photo,
  draft,
  style,
  text,
}: {
  photo: CoverPhoto
  draft: CoverDraft
  style: Pick<ThumbnailStyle, 'ratio' | 'overlay' | 'place' | 'font' | 'band'>
  text: string
}): Promise<Blob> {
  const frame = frameOf(style.ratio)
  const width = FILE_WIDTH
  const height = Math.round((FILE_WIDTH * frame.height) / frame.width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  const image = await loadImage(photo.viewUrl)
  const rect = photoRect(style.ratio, photo, draft)
  context.drawImage(
    image,
    rect.x * width,
    rect.y * height,
    rect.width * width,
    rect.height * height,
  )

  const words = style.overlay ? text.trim() : ''
  if (words) {
    const face = COVER_FACES[style.font]
    const size = COVER_TEXT.size * width
    const font = `${face.weight} ${size}px '${face.family}'`
    await document.fonts?.load(font, words).catch(() => undefined)
    context.font = font
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    const padX = COVER_TEXT.padX * width
    const padY = COVER_TEXT.padY * width
    const lineHeight = size * COVER_TEXT.lineHeight
    const lines = wrap(context, words, width - padX * 2, COVER_TEXT.maxLines)
    const blockHeight = lines.length * lineHeight + padY * 2
    const top =
      style.place === 'top'
        ? 0
        : style.place === 'bottom'
          ? height - blockHeight
          : (height - blockHeight) / 2
    const light = tokenColour('--media-scrim-fg', '#ffffff') // style-escape: canvas fallback when no stylesheet is loaded
    const dark = tokenColour('--media-scrim-bg', '#1c1720') // style-escape: canvas fallback when no stylesheet is loaded
    if (style.band !== 'none') {
      context.fillStyle = style.band === 'white' ? light : dark
      context.fillRect(0, top, width, blockHeight)
    }
    context.fillStyle = style.band === 'white' ? dark : light
    if (style.band === 'none') {
      context.shadowColor = dark
      context.shadowBlur = size * 0.35
    }
    lines.forEach((line, index) =>
      context.fillText(line, width / 2, top + padY + lineHeight * (index + 0.5)),
    )
  }
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no png'))), 'image/png'),
  )
}
