import {
  COVER_INK,
  COVER_PAINTS,
  type CoverArt,
  type CoverColor,
  type CoverRatio,
} from '../model/types'

/** The prototype's drawing AI: an art recipe and a seed become an abstract SVG — colour fields,
 *  thin lines or soft washes on a textured ground. Nothing in it can read as a photo, a product, a
 *  shop or a person, and it never holds letters: the app lays those on top.
 *
 *  Deterministic, so a cover keeps only its recipe and is drawn the same way on every screen. */

export const RATIO_SIZE: Record<CoverRatio, { width: number; height: number }> = {
  '1:1': { width: 800, height: 800 },
  '4:3': { width: 800, height: 600 },
  '9:16': { width: 540, height: 960 },
}

function random(seed: number): () => number {
  let state = seed >>> 0 || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function paint(color: CoverColor | undefined): string {
  return COVER_PAINTS[color ?? 'charcoal']
}

/** A ground a shade of the first colour, light enough for dark letters to sit on. */
function ground(colors: readonly CoverColor[]): string {
  if (colors.includes('cream')) return COVER_PAINTS.cream
  const hex = paint(colors[0]).slice(1)
  const channel = (index: number) => {
    const value = parseInt(hex.slice(index * 2, index * 2 + 2), 16)
    return Math.round(value + (255 - value) * 0.82)
  }
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})` // style-escape: a ground mixed from the cover's paint
}

/** The band the drawing keeps calm for the letters, as a share of the height. */
function quietBand(art: CoverArt): [number, number] {
  return art.textSpot === 'top' ? [0, 0.4] : art.textSpot === 'middle' ? [0.32, 0.68] : [0.6, 1]
}

/** One stretch of the height outside the letters' band, as shares. */
function busyBand(art: CoverArt, next: () => number): [number, number] {
  const [from, to] = quietBand(art)
  const free = (
    [
      [0, from],
      [to, 1],
    ] as [number, number][]
  ).filter(([a, b]) => b - a > 0.05)
  return free[Math.floor(next() * free.length)] ?? [0, 1]
}

/** A y position outside the letters' band. */
function busyY(art: CoverArt, height: number, next: () => number): number {
  const [a, b] = busyBand(art, next)
  return (a + (b - a) * next()) * height
}

function flat(art: CoverArt, width: number, height: number, next: () => number): string {
  const colors = art.colors.filter((color) => color !== 'cream')
  const shapes: string[] = []
  const count = art.simple ? 2 : 3 + Math.floor(next() * 2)
  for (let index = 0; index < count; index += 1) {
    const fill = paint(colors[index % colors.length])
    const cx = next() * width
    const cy = busyY(art, height, next)
    const size = (0.22 + next() * 0.3) * Math.min(width, height)
    const kind = Math.floor(next() * 3)
    const patterned = !art.simple && index === 1
    const fillRef = patterned ? 'url(#dots)' : fill
    if (kind === 0) shapes.push(`<circle cx="${cx}" cy="${cy}" r="${size / 2}" fill="${fillRef}"/>`)
    else if (kind === 1)
      shapes.push(
        `<rect x="${cx - size / 2}" y="${cy - size / 3}" width="${size}" height="${size / 1.6}" rx="${size * 0.06}" fill="${fillRef}" transform="rotate(${Math.round(next() * 24 - 12)} ${cx} ${cy})"/>`,
      )
    else
      shapes.push(
        `<path d="M ${cx - size / 2} ${cy + size / 2} L ${cx - size / 2} ${cy} A ${size / 2} ${size / 2} 0 0 1 ${cx + size / 2} ${cy} L ${cx + size / 2} ${cy + size / 2} Z" fill="${fillRef}"/>`,
      )
  }
  const dot = paint(colors[(1 + Math.floor(next() * 2)) % colors.length])
  const defs = `<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${paint(colors[1 % colors.length])}"/><circle cx="11" cy="11" r="4" fill="${dot}" opacity="0.55"/></pattern>`
  return `<defs>${defs}</defs>${shapes.join('')}`
}

function line(art: CoverArt, width: number, height: number, next: () => number): string {
  const ink = paint(
    art.colors.find((color) => color === 'charcoal' || color === 'ink' || color === 'navy') ??
      art.colors[1],
  )
  const accent = paint(
    art.colors.find((color) => paint(color) !== ink && color !== 'cream') ?? art.colors[0],
  )
  const strokes: string[] = []
  const count = art.simple ? 2 : 4 + Math.floor(next() * 3)
  for (let index = 0; index < count; index += 1) {
    // Both ends and the bend stay on one side of the letters' band, so no line crosses it.
    const [a, b] = busyBand(art, next)
    const x1 = next() * width * 0.4
    const x2 = width * (0.6 + next() * 0.4)
    const y1 = (a + (b - a) * next()) * height
    const y2 = (a + (b - a) * next()) * height
    const bend = (next() - 0.5) * (b - a) * height * 0.6
    strokes.push(
      `<path d="M ${x1} ${y1} Q ${(x1 + x2) / 2} ${(y1 + y2) / 2 + bend} ${x2} ${y2}" fill="none" stroke="${ink}" stroke-width="${(1.6 + next() * 1.6).toFixed(1)}" stroke-linecap="round" opacity="0.85"/>`,
    )
  }
  const r = Math.min(width, height) * (0.05 + next() * 0.05)
  strokes.push(
    `<circle cx="${width * (0.15 + next() * 0.7)}" cy="${busyY(art, height, next)}" r="${r}" fill="${accent}"/>`,
  )
  if (!art.simple)
    strokes.push(
      `<rect x="${width * (0.1 + next() * 0.6)}" y="${busyY(art, height, next)}" width="${r * 2.6}" height="${r * 1.1}" fill="none" stroke="${ink}" stroke-width="1.4" opacity="0.7"/>`,
    )
  return strokes.join('')
}

function watercolor(art: CoverArt, width: number, height: number, next: () => number): string {
  const blobs: string[] = []
  const count = art.simple ? 2 : 4 + Math.floor(next() * 2)
  for (let index = 0; index < count; index += 1) {
    const fill = paint(art.colors[index % art.colors.length])
    const rx = (0.18 + next() * 0.22) * width
    const ry = rx * (0.55 + next() * 0.35)
    blobs.push(
      `<ellipse cx="${next() * width}" cy="${busyY(art, height, next)}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="0.5" filter="url(#wash)"/>`,
    )
  }
  const defs = `<filter id="wash" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="${art.seed % 97}"/><feDisplacementMap in="SourceGraphic" scale="60"/><feGaussianBlur stdDeviation="9"/></filter>`
  return `<defs>${defs}</defs><g style="mix-blend-mode:multiply">${blobs.join('')}</g>`
}

function texture(art: CoverArt, width: number, height: number): string {
  if (art.texture === 'paper')
    return `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${art.seed % 89}"/><feColorMatrix values="0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0.14 0"/></filter><rect width="${width}" height="${height}" filter="url(#grain)"/>`
  if (art.texture === 'canvas')
    return `<pattern id="weave" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 4 H8 M4 0 V8" stroke="${COVER_INK.grain}" stroke-width="0.6" opacity="0.07"/></pattern><rect width="${width}" height="${height}" fill="url(#weave)"/>`
  if (art.texture === 'newsprint')
    return `<pattern id="halftone" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="1.6" fill="${COVER_INK.grain}" opacity="0.09"/></pattern><rect width="${width}" height="${height}" fill="url(#halftone)"/>`
  return ''
}

export function coverArtSvg(art: CoverArt): string {
  const { width, height } = RATIO_SIZE[art.ratio]
  const next = random(art.seed)
  const body =
    art.drawing === 'flat'
      ? flat(art, width, height, next)
      : art.drawing === 'line'
        ? line(art, width, height, next)
        : watercolor(art, width, height, next)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="${width}" height="${height}" fill="${art.drawing === 'line' && !art.colors.includes('cream') ? COVER_INK.paper : ground(art.colors)}"/>${body}${texture(art, width, height)}</svg>`
}

const urls = new Map<string, string>()

/** The art as an image address, made once per recipe. */
export function coverArtUrl(art: CoverArt): string {
  const key = JSON.stringify(art)
  let url = urls.get(key)
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(coverArtSvg(art))}`
    urls.set(key, url)
  }
  return url
}

/** A new seed for a new drawing. */
export function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}

/** The picture 홈 draws in the thumbnail ring before any cover has been made. */
export const PLACEHOLDER_ART: CoverArt = {
  drawing: 'flat',
  colors: ['apricot', 'navy', 'cream'],
  texture: 'none',
  textSpot: 'bottom',
  ratio: '1:1',
  seed: 20261130,
  simple: true,
}
