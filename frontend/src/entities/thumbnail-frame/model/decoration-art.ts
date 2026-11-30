import { PICTURE_INK, SWATCHES, type DecorationKind, type Swatch } from './types'

/** What the decoration AI is asked: a feel in the owner's words, colours and kinds. It is told to
 *  draw around the photo only — never a photo, never letters. */
export interface DecorationRequest {
  feel: string
  colors: Swatch[]
  kinds: DecorationKind[]
}

/** The ring the drawing keeps to, in the picture's units: everything outside the photo box of a
 *  decorated frame (`geometry.ts`, PAD_DECORATED). */
const RING = 84

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A hand-drawn rectangle: each side a few wobbling segments. */
function wobblyRect(x: number, y: number, w: number, h: number, rand: () => number, amp: number) {
  const points: [number, number][] = []
  const steps = 7
  const jitter = () => (rand() - 0.5) * amp
  for (let i = 0; i <= steps; i++) points.push([x + (w * i) / steps, y + jitter()])
  for (let i = 1; i <= steps; i++) points.push([x + w + jitter(), y + (h * i) / steps])
  for (let i = steps - 1; i >= 0; i--) points.push([x + (w * i) / steps, y + h + jitter()])
  for (let i = steps - 1; i >= 1; i--) points.push([x + jitter(), y + (h * i) / steps])
  return `M${points.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join(' L')} Z`
}

function sprig(cx: number, cy: number, angle: number, color: string, rand: () => number) {
  const leaves = [0, 1, 2]
    .map((index) => {
      const along = 14 + index * 16
      const side = index % 2 === 0 ? 1 : -1
      return `<ellipse cx="${along}" cy="${side * 9}" rx="11" ry="5.5" transform="rotate(${side * 32} ${along} ${side * 9})" fill="${color}" opacity="${(0.75 + rand() * 0.25).toFixed(2)}"/>`
    })
    .join('')
  return `<g transform="translate(${cx} ${cy}) rotate(${angle})"><path d="M0 0 Q26 ${(rand() - 0.5) * 10} 56 0" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round"/>${leaves}</g>`
}

/** A decoration drawing as SVG in the frame's units (1000 × `height`). The showcase's stand-in for
 *  the decoration model: the same request with another `seed` makes another candidate. */
export function drawDecoration(request: DecorationRequest, height: number, seed: number): string {
  const rand = random(seed * 7919 + request.feel.length * 31 + request.kinds.length)
  const palette = (request.colors.length ? request.colors : (['lime'] as Swatch[])).map(
    (swatch) => SWATCHES[swatch],
  )
  const ink = (index: number) => palette[index % palette.length]
  const width = 1000
  const kinds = request.kinds.length ? request.kinds : (['border'] as DecorationKind[])
  const parts: string[] = []
  const paper = /종이|paper|질감/i.test(request.feel)
  if (paper)
    for (let i = 0; i < 140; i++) {
      const edge = rand() < 0.5
      const x = edge ? rand() * width : rand() < 0.5 ? rand() * RING : width - rand() * RING
      const y = edge ? (rand() < 0.5 ? rand() * RING : height - rand() * RING) : rand() * height
      parts.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + rand() * 1.6).toFixed(1)}" fill="${PICTURE_INK.grain}" opacity="0.12"/>`,
      )
    }
  if (kinds.includes('pattern'))
    for (let i = 0; i < 46; i++) {
      const t = i / 46
      const perimeter = t * 2 * (width + height)
      const [x, y] =
        perimeter < width
          ? [perimeter, 26 + rand() * 24]
          : perimeter < width + height
            ? [width - 26 - rand() * 24, perimeter - width]
            : perimeter < 2 * width + height
              ? [width - (perimeter - width - height), height - 26 - rand() * 24]
              : [26 + rand() * 24, height - (perimeter - 2 * width - height)]
      parts.push(
        seed % 2 === 0
          ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(4 + rand() * 4).toFixed(1)}" fill="${ink(i)}"/>`
          : `<path d="M${x.toFixed(1)} ${(y - 6).toFixed(1)} l5 6 l-5 6 l-5 -6 Z" fill="${ink(i)}"/>`,
      )
    }
  if (kinds.includes('border')) {
    const inset = 30 + (seed % 3) * 6
    parts.push(
      `<path d="${wobblyRect(inset, inset, width - inset * 2, height - inset * 2, rand, 9)}" fill="none" stroke="${ink(0)}" stroke-width="${seed % 2 === 0 ? 7 : 5}" stroke-linejoin="round"/>`,
    )
    if (seed % 2 === 1)
      parts.push(
        `<path d="${wobblyRect(inset + 16, inset + 16, width - (inset + 16) * 2, height - (inset + 16) * 2, rand, 7)}" fill="none" stroke="${ink(1)}" stroke-width="3" stroke-dasharray="14 10"/>`,
      )
  }
  if (kinds.includes('corner')) {
    const corners: [number, number, number][] = [
      [22, 22, 30],
      [width - 22, 22, 150],
      [width - 22, height - 22, 210],
      [22, height - 22, 330],
    ]
    corners.forEach(([x, y, angle], index) => {
      parts.push(sprig(x, y, angle - 15, ink(index), rand))
      parts.push(sprig(x, y, angle + 25, ink(index + 1), rand))
    })
  }
  if (kinds.includes('band')) {
    const tilt = seed % 2 === 0 ? -8 : 7
    parts.push(
      `<rect x="${width / 2 - 110}" y="-6" width="220" height="64" rx="6" fill="${ink(1)}" opacity="0.85" transform="rotate(${tilt} ${width / 2} 26)"/>`,
      `<rect x="${width / 2 - 110}" y="${height - 58}" width="220" height="64" rx="6" fill="${ink(0)}" opacity="0.7" transform="rotate(${-tilt} ${width / 2} ${height - 26})"/>`,
    )
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${parts.join('')}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
