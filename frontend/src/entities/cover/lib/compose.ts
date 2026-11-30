import {
  COVER_INK,
  type BadgeSpot,
  type CoverArt,
  type CoverFont,
  type CoverText,
} from '../model/types'
import { coverArtUrl, RATIO_SIZE } from './art'

/** The faces the app draws a cover's letters in: the ones it already bundles (index.css), so the
 *  saved image shows the shapes the screen did. */
export const COVER_FONT_FAMILY: Record<CoverFont, string> = {
  gothic: "'Wanted Sans Variable', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
  myeongjo: "'NanumMyeongjo', 'AppleMyungjo', serif",
  hand: "'Jua', 'Apple SD Gothic Neo', sans-serif",
}

/** The letters' size as a share of the picture's width, per size step. */
export function coverTextScale(text: CoverText): number {
  return 0.078 * (1 + text.size * 0.16)
}

/** Where the letters' block centres, as shares of the picture, before the owner's nudges. */
export function coverTextAnchor(art: CoverArt, text: CoverText): { x: number; y: number } {
  const base = art.textSpot === 'top' ? 0.2 : art.textSpot === 'middle' ? 0.5 : 0.8
  return { x: 0.5 + text.x * 0.06, y: base + text.y * 0.05 }
}

/** Breaks the letters into at most three lines that fit `max` wide. */
function wrap(context: CanvasRenderingContext2D, value: string, max: number): string[] {
  const words = value.trim().split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (context.measureText(candidate).width <= max || !current) current = candidate
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.slice(0, 3)
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.decoding = 'async'
  image.src = src
  await image.decode()
  return image
}

/** The cover as one PNG: the drawn picture, the app's letters and the 'AI로 만든 그림' mark, at
 *  `scale` × the art's own size. Nothing here is uploaded. */
export async function composeCover(
  art: CoverArt,
  text: CoverText,
  badge: { spot: BadgeSpot; label: string },
  scale = 1.35,
): Promise<Blob> {
  const { width, height } = RATIO_SIZE[art.ratio]
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas unavailable')
  await document.fonts?.ready
  context.drawImage(await loadImage(coverArtUrl(art)), 0, 0, canvas.width, canvas.height)

  const size = canvas.width * coverTextScale(text)
  context.font = `800 ${size}px ${COVER_FONT_FAMILY[text.font]}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const lines = wrap(context, text.value, canvas.width * 0.84)
  const anchor = coverTextAnchor(art, text)
  const lineHeight = size * 1.22
  const top = anchor.y * canvas.height - ((lines.length - 1) * lineHeight) / 2
  context.fillStyle = COVER_INK.letters
  context.shadowColor = COVER_INK.glow
  context.shadowBlur = size * 0.35
  lines.forEach((value, index) =>
    context.fillText(value, anchor.x * canvas.width, top + index * lineHeight),
  )

  context.shadowBlur = 0
  const badgeSize = canvas.width * 0.026
  context.font = `600 ${badgeSize}px ${COVER_FONT_FAMILY.gothic}`
  const badgeWidth = context.measureText(badge.label).width + badgeSize * 1.4
  const badgeHeight = badgeSize * 1.9
  const margin = canvas.width * 0.03
  const x = badge.spot.endsWith('left') ? margin : canvas.width - margin - badgeWidth
  const y = badge.spot.startsWith('top') ? margin : canvas.height - margin - badgeHeight
  context.fillStyle = COVER_INK.badge
  context.beginPath()
  context.roundRect(x, y, badgeWidth, badgeHeight, badgeHeight / 2)
  context.fill()
  context.fillStyle = COVER_INK.badgeText
  context.fillText(badge.label, x + badgeWidth / 2, y + badgeHeight / 2)

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))),
      'image/png',
    ),
  )
}
