import type { FrameFont, FrameLayout, PhotoPlacement, TextSize } from './types'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Everything a renderer needs, in the picture's own units (1000 wide). The screen's SVG and the
 *  saved PNG both draw from this, so the two can never place a thing differently. */
export interface FrameGeometry {
  width: number
  height: number
  photo: Box
  /** Where the title is written, absent when the frame has no text place. */
  text?: Box
  /** `overlay`: the title is written on the photo itself (틀 없음), over a shade. */
  overlay: boolean
}

export const CANVAS_WIDTH = 1000
const PAD_PLAIN = 44
const PAD_DECORATED = 84
const TEXT_BAND = 0.24

export function canvasHeight(ratio: FrameLayout['ratio']): number {
  return ratio === '4:3' ? 750 : 1000
}

/** The frame's boxes. `bare` is 틀 없음: the photo fills the picture and the words lie on it. */
export function frameGeometry(
  layout: FrameLayout,
  { decorated = false, bare = false }: { decorated?: boolean; bare?: boolean } = {},
): FrameGeometry {
  const width = CANVAS_WIDTH
  const height = canvasHeight(layout.ratio)
  if (bare) {
    const band = layout.textPlace === 'none' ? 0 : height * TEXT_BAND
    return {
      width,
      height,
      photo: { x: 0, y: 0, width, height },
      text:
        layout.textPlace === 'none'
          ? undefined
          : {
              x: 48,
              y: layout.textPlace === 'top' ? 24 : height - band - 24,
              width: width - 96,
              height: band,
            },
      overlay: true,
    }
  }
  const pad = decorated ? PAD_DECORATED : PAD_PLAIN
  const band = layout.textPlace === 'none' ? 0 : height * TEXT_BAND
  const photoHeight = height - pad * 2 - band
  const photo: Box = {
    x: pad,
    y: layout.textPlace === 'top' ? pad + band : pad,
    width: width - pad * 2,
    height: photoHeight,
  }
  const text: Box | undefined =
    layout.textPlace === 'none'
      ? undefined
      : {
          x: pad + 16,
          y: layout.textPlace === 'top' ? pad : pad + photoHeight,
          width: width - pad * 2 - 32,
          height: band,
        }
  return { width, height, photo, text, overlay: false }
}

const SIZE_FACTOR: Record<TextSize, number> = { s: 0.3, m: 0.36, l: 0.42 }

/** The font families the app bundles (`app/styles/index.css`), so the saved PNG is written in the
 *  very face the screen shows. */
export const FONT_FAMILY: Record<FrameFont, string> = {
  gothic: "'Wanted Sans Variable', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
  myeongjo: "'NanumMyeongjo', 'Noto Serif KR', serif",
  hand: "'Jua', 'Apple SD Gothic Neo', sans-serif",
}
export const FONT_WEIGHT: Record<FrameFont, number> = { gothic: 800, myeongjo: 800, hand: 400 }

export interface TextLines {
  lines: string[]
  fontSize: number
  /** The owner wrote more lines than the frame takes; the extra ones are joined, never dropped. */
  overflow: boolean
}

/** The title as the frame writes it: the owner's own line breaks, at most `maxLines` of them, at a
 *  size that fits the text box — a long line shrinks the whole title rather than being cut. */
export function layoutText(text: string, layout: FrameLayout, box: Box): TextLines {
  const written = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  const overflow = written.length > layout.maxLines
  const lines = overflow
    ? [...written.slice(0, layout.maxLines - 1), written.slice(layout.maxLines - 1).join(' ')]
    : written
  const rows = Math.max(1, lines.length)
  const byHeight = (box.height * SIZE_FACTOR[layout.textSize] * 2) / (rows + 0.6)
  const longest = Math.max(1, ...lines.map((line) => [...line].length))
  // A Hangul syllable is about one em wide; Latin and digits about half.
  const ems = Math.max(1, ...lines.map((line) => emWidth(line)), longest * 0.5)
  const byWidth = box.width / ems
  return { lines, fontSize: Math.round(Math.min(byHeight, byWidth, 120)), overflow }
}

function emWidth(line: string): number {
  let width = 0
  for (const char of line) width += /[ᄀ-ᇿ㄰-㆏가-힯]/.test(char) ? 1 : 0.56
  return width
}

/** Where line `index` of `count` sits so the block is centred in its box. */
export function lineBaseline(box: Box, count: number, index: number, fontSize: number): number {
  const lineHeight = fontSize * 1.22
  const top = box.y + (box.height - lineHeight * count) / 2
  return top + lineHeight * index + fontSize * 0.98
}

export interface NaturalSize {
  width: number
  height: number
}

/** The photo's rectangle for a placement: at scale 1 it just covers the box, keeping its own
 *  shape, and each offset pans it across the part that overflows (-1 one edge, 1 the other). The
 *  renderers clip it to the box, so a photo is only ever placed and zoomed, never altered. */
export function photoRect(box: Box, placement: PhotoPlacement, natural?: NaturalSize): Box {
  const size = natural && natural.width > 0 && natural.height > 0 ? natural : box
  const cover = Math.max(box.width / size.width, box.height / size.height) * placement.scale
  const width = size.width * cover
  const height = size.height * cover
  return {
    x: box.x + (box.width - width) / 2 + (placement.offsetX * (width - box.width)) / 2,
    y: box.y + (box.height - height) / 2 + (placement.offsetY * (height - box.height)) / 2,
    width,
    height,
  }
}

/** Whether the photo can still move along each axis: only an overflowing photo pans. */
export function panRoom(box: Box, placement: PhotoPlacement, natural?: NaturalSize) {
  const rect = photoRect(box, { ...placement, offsetX: 0, offsetY: 0 }, natural)
  return { x: rect.width - box.width > 1, y: rect.height - box.height > 1 }
}

/** Where a received logo goes: the photo box's top right, a sixth of its width. */
export function logoBox(photo: Box): Box {
  const size = photo.width * 0.17
  return { x: photo.x + photo.width - size - 20, y: photo.y + 20, width: size, height: size }
}
