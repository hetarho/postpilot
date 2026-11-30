import type { CollageRatio, CollageStructure, CollageColor, DividerWidth } from './types'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** The cover's pixel size: what is saved and copied, and the preview's coordinate space. */
export const CANVAS: Record<CollageRatio, { width: number; height: number }> = {
  square: { width: 1080, height: 1080 },
  landscape: { width: 1200, height: 900 },
}

const GAP: Record<DividerWidth, number> = { thin: 8, medium: 18, thick: 32 }

/** Plain colours, so the canvas the image is saved from and the preview paint the same pixels.
 *  They are the PICTURE's, not the app's: a cover looks the same in the dark theme and on Naver. */
export const COLLAGE_INK: Record<CollageColor, string> = {
  paper: '#ffffff', // style-escape: pixels of the saved cover image, theme-independent
  cream: '#f3eadb', // style-escape: pixels of the saved cover image, theme-independent
  ink: '#2b2a33', // style-escape: pixels of the saved cover image, theme-independent
  accent: '#e0663a', // style-escape: pixels of the saved cover image, theme-independent
}
/** The torn paper of a 구분 장식, an empty cell, and the name drawn in one. */
export const PAPER_EDGE = '#fbf6ec' // style-escape: pixels of the saved cover image
export const EMPTY_CELL = '#e7e1d8' // style-escape: pixels of the saved cover image
export const EMPTY_CELL_INK = '#7a6f62' // style-escape: pixels of the saved cover image
export const PAPER_SHADOW = 'rgba(60, 40, 20, 0.25)' // style-escape: pixels of the saved cover image

export const TITLE_FONT_FAMILY = {
  gothic: {
    family: "'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif",
    weight: 800,
  },
  serif: { family: "'Nanum Myeongjo', 'AppleMyungjo', 'Noto Serif KR', serif", weight: 700 },
  round: { family: "'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif", weight: 600 },
} as const

export interface CollageGeometry {
  width: number
  height: number
  gap: number
  /** The band the title is drawn in. */
  title: Rect
  /** One rect per slot, in slot order. */
  slots: Rect[]
  /** The slot set INTO another (feature's small photo), framed by the divider instead of a gap. */
  inset?: number
}

/** Where each slot and the title band fall. The background is the divider's colour, so the gaps
 *  between the slots — and the frame around them — are the divider: two photos never touch. */
export function collageGeometry(structure: CollageStructure): CollageGeometry {
  const { width, height } = CANVAS[structure.ratio]
  const gap = GAP[structure.divider.width]
  const band = Math.round(height * 0.17)
  const top = structure.title.place === 'top'
  const title: Rect = { x: gap, y: top ? 0 : height - band, w: width - gap * 2, h: band }
  const area: Rect = {
    x: gap,
    y: top ? band : gap,
    w: width - gap * 2,
    h: height - band - gap,
  }
  if (structure.layout === 'two') {
    const w = (area.w - gap) / 2
    return {
      width,
      height,
      gap,
      title,
      slots: [
        { x: area.x, y: area.y, w, h: area.h },
        { x: area.x + w + gap, y: area.y, w, h: area.h },
      ],
    }
  }
  if (structure.layout === 'three') {
    const big = Math.round((area.w - gap) * 0.58)
    const side = area.w - gap - big
    const h = (area.h - gap) / 2
    return {
      width,
      height,
      gap,
      title,
      slots: [
        { x: area.x, y: area.y, w: big, h: area.h },
        { x: area.x + big + gap, y: area.y, w: side, h },
        { x: area.x + big + gap, y: area.y + h + gap, w: side, h },
      ],
    }
  }
  const w = Math.round(area.w * 0.36)
  const h = Math.round(area.h * 0.4)
  const margin = gap + 24
  return {
    width,
    height,
    gap,
    title,
    slots: [area, { x: area.x + area.w - w - margin, y: area.y + area.h - h - margin, w, h }],
    inset: 1,
  }
}

/** The title's size: the band's, shrunk until the line fits. Korean is about one em a character
 *  and Latin about half, so the preview and the saved image agree without measuring text. */
export function titleFontSize(text: string, rect: Rect): number {
  const ems = [...text].reduce((sum, char) => sum + (/[ㄱ-힝]/u.test(char) ? 1 : 0.58), 0)
  const fit = ems > 0 ? (rect.w * 0.9) / ems : rect.h
  return Math.max(20, Math.min(rect.h * 0.46, fit))
}

/** The ink a title is drawn in: its own colour, or the other one where it would vanish into the
 *  band behind it. */
export function titleInk(structure: CollageStructure): string {
  const { title, divider } = structure
  if (title.color !== divider.color) return COLLAGE_INK[title.color]
  return COLLAGE_INK[divider.color === 'ink' ? 'paper' : 'ink']
}

/** Torn-paper edges along every gap between two slots, and a few cut-out shapes in the frame,
 *  as SVG path data so the preview and the canvas draw the same decoration. `seed` varies it. */
export function decorPaths(
  geometry: CollageGeometry,
  seed: number,
): { edges: string[]; shapes: string[] } {
  let state = (seed * 9301 + 49297) % 233280
  const random = () => {
    state = (state * 9301 + 49297) % 233280
    return state / 233280
  }
  const edges: string[] = []
  const tear = (x1: number, y1: number, x2: number, y2: number, thick: number) => {
    const vertical = x1 === x2
    const length = vertical ? y2 - y1 : x2 - x1
    const steps = Math.max(6, Math.round(length / 26))
    const forward: string[] = []
    const back: string[] = []
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps
      const jitterA = (random() - 0.5) * thick * 0.9
      const jitterB = (random() - 0.5) * thick * 0.9
      if (vertical) {
        const y = y1 + length * t
        forward.push(`${(x1 - thick / 2 + jitterA).toFixed(1)} ${y.toFixed(1)}`)
        back.unshift(`${(x1 + thick / 2 + jitterB).toFixed(1)} ${y.toFixed(1)}`)
      } else {
        const x = x1 + length * t
        forward.push(`${x.toFixed(1)} ${(y1 - thick / 2 + jitterA).toFixed(1)}`)
        back.unshift(`${x.toFixed(1)} ${(y1 + thick / 2 + jitterB).toFixed(1)}`)
      }
    }
    edges.push(`M${forward.join(' L')} L${back.join(' L')} Z`)
  }
  const thick = Math.max(16, geometry.gap * 1.6)
  const [first, ...rest] = geometry.slots
  if (geometry.inset) {
    const s = rest[0]
    tear(s.x - geometry.gap / 2, s.y, s.x - geometry.gap / 2, s.y + s.h, thick)
    tear(s.x, s.y - geometry.gap / 2, s.x + s.w, s.y - geometry.gap / 2, thick)
  } else {
    for (const slot of rest) {
      if (slot.x > first.x + first.w - 1)
        tear(slot.x - geometry.gap / 2, slot.y, slot.x - geometry.gap / 2, slot.y + slot.h, thick)
      if (slot.y > first.y + 1)
        tear(slot.x, slot.y - geometry.gap / 2, slot.x + slot.w, slot.y - geometry.gap / 2, thick)
    }
  }
  const shapes: string[] = []
  const count = 3 + Math.floor(random() * 3)
  for (let i = 0; i < count; i += 1) {
    const slot = geometry.slots[i % geometry.slots.length]
    const cx = slot.x + 18 + random() * Math.max(10, slot.w - 36)
    const cy = i % 2 === 0 ? slot.y + 18 : slot.y + slot.h - 18
    const r = 8 + random() * 10
    shapes.push(
      i % 2 === 0
        ? `M${(cx - r).toFixed(1)} ${cy.toFixed(1)} a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(r * 2).toFixed(1)} 0 a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-r * 2).toFixed(1)} 0 Z`
        : `M${cx.toFixed(1)} ${(cy - r).toFixed(1)} L${(cx + r).toFixed(1)} ${(cy + r).toFixed(1)} L${(cx - r).toFixed(1)} ${(cy + r).toFixed(1)} Z`,
    )
  }
  return { edges, shapes }
}
