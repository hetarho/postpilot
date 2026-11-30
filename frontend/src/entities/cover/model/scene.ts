import {
  RATIO_SIZE,
  type CoverLook,
  type CoverRatio,
  type DecorPalette,
  type FollowKey,
} from './types'

/** One SVG element, in SVG's own attribute names. The same tree is drawn inline on screen and
 *  serialized into the file that is saved or copied, so the two can never differ. */
export interface SvgNode {
  tag: string
  attrs: Record<string, string | number>
  children?: SvgNode[]
  text?: string
}

export interface CoverScene {
  width: number
  height: number
  nodes: SvgNode[]
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** The palette a run falls back on when it is not asked to follow the reference's colours. */
const NEUTRAL: DecorPalette = {
  paper: '#F1F0EE', // style-escape: paint inside the cover image, not UI colour
  ink: '#2B2B2B', // style-escape: paint inside the cover image, not UI colour
  accent: '#9C9892', // style-escape: paint inside the cover image, not UI colour
  soft: '#DEDBD6', // style-escape: paint inside the cover image, not UI colour
}

const FONTS = {
  serif: "'Noto Serif KR', 'Nanum Myeongjo', serif",
  sans: "'Pretendard', 'Noto Sans KR', system-ui, sans-serif",
} as const

const r = (value: number) => Math.round(value * 10) / 10

function node(tag: string, attrs: SvgNode['attrs'], children?: SvgNode[], text?: string): SvgNode {
  return { tag, attrs, children, text }
}

/** How wide a line of text sets, in ems: Hangul a full em, Latin and digits a little over half. */
export function textEms(text: string): number {
  let ems = 0
  for (const char of text) {
    if (char === ' ') ems += 0.3
    else if (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u3000-\u9fff]/u.test(char)) ems += 1
    else ems += 0.58
  }
  return ems
}

/** The title in one line or, when one line would set too small, two lines broken at the space
 *  nearest the middle. */
function titleLines(title: string, box: Box): { lines: string[]; size: number } {
  const one = Math.min(box.h * 0.42, (box.w * 0.9) / Math.max(1, textEms(title)))
  const spaces = [...title.matchAll(/ /g)].map((match) => match.index ?? 0)
  if (one >= box.h * 0.27 || spaces.length === 0) return { lines: [title], size: one }
  const middle = title.length / 2
  const cut = spaces.reduce((best, at) =>
    Math.abs(at - middle) < Math.abs(best - middle) ? at : best,
  )
  const lines = [title.slice(0, cut), title.slice(cut + 1)]
  const widest = Math.max(...lines.map(textEms))
  return { lines, size: Math.min(box.h * 0.3, (box.w * 0.9) / Math.max(1, widest)) }
}

function titleNodes(title: string, box: Box, font: CoverLook['font'], color: string): SvgNode[] {
  const { lines, size } = titleLines(title, box)
  const lineHeight = size * 1.22
  const top = box.y + box.h / 2 - (lineHeight * lines.length) / 2
  return lines.map((line, index) =>
    node(
      'text',
      {
        x: r(box.x + box.w / 2),
        y: r(top + lineHeight * index + lineHeight * 0.78),
        'text-anchor': 'middle',
        'font-family': FONTS[font],
        'font-size': r(size),
        'font-weight': 700,
        'letter-spacing': r(size * -0.01),
        fill: color,
      },
      undefined,
      line,
    ),
  )
}

/** Two rounded bars standing for the title on a reference design, which carries no words. */
function titleBars(box: Box, color: string): SvgNode[] {
  const h = box.h * 0.14
  return [0.62, 0.38].map((share, index) =>
    node('rect', {
      x: r(box.x + (box.w * (1 - share)) / 2),
      y: r(box.y + box.h / 2 - h * 1.3 + index * h * 1.7),
      width: r(box.w * share),
      height: r(h),
      rx: r(h / 2),
      fill: color,
      opacity: index === 0 ? 0.85 : 0.45,
    }),
  )
}

/** The photo's place on a reference design: a quiet tone with a horizon, never a real photo. */
function photoStandIn(box: Box, palette: DecorPalette): SvgNode[] {
  const base = box.y + box.h * 0.72
  return [
    node('rect', { x: box.x, y: box.y, width: box.w, height: box.h, fill: palette.soft }),
    node('circle', {
      cx: r(box.x + box.w * 0.7),
      cy: r(box.y + box.h * 0.32),
      r: r(Math.min(box.w, box.h) * 0.09),
      fill: palette.paper,
      opacity: 0.7,
    }),
    node('path', {
      d: `M${r(box.x)} ${r(base)} L${r(box.x + box.w * 0.32)} ${r(box.y + box.h * 0.46)} L${r(box.x + box.w * 0.55)} ${r(base - box.h * 0.08)} L${r(box.x + box.w * 0.72)} ${r(box.y + box.h * 0.56)} L${r(box.x + box.w)} ${r(base)} L${r(box.x + box.w)} ${r(box.y + box.h)} L${r(box.x)} ${r(box.y + box.h)} Z`,
      fill: palette.paper,
      opacity: 0.45,
    }),
  ]
}

const MARGIN: Record<CoverLook['motif'], number> = {
  'margin-line': 0.085,
  'paper-tape': 0.095,
  'color-block': 0.07,
  film: 0.06,
  'soft-card': 0.08,
}

export interface CoverSceneInput {
  look: CoverLook
  /** Which drawing of the decoration: each run result and each 장식만 다시 is another. */
  variant: number
  ratio: CoverRatio
  follow: readonly FollowKey[]
  /** The title the app sets; absent on a reference design, which shows where it goes. */
  title?: string
  /** The owner's photo, unchanged — only cropped and placed in the photo's place. Absent on a
   *  reference design. */
  photoHref?: string
  /** The account's mark in a corner. */
  logo?: string
  /** Prefix for the element ids, unique per drawing on one page. */
  idPrefix: string
}

/** Draws one cover: the decoration around the photo's place, the photo itself as it is, and the
 *  title and logo the app sets on top. Deterministic: the same input is the same picture. */
export function coverScene(input: CoverSceneInput): CoverScene {
  const { look, variant, ratio, follow, title, photoHref, logo, idPrefix } = input
  const { width: W, height: H } = RATIO_SIZE[ratio]
  const s = Math.min(W, H)
  const palette = follow.includes('color') ? look.palette : NEUTRAL
  const ornament = follow.includes('ornament')
  const placed = follow.includes('layout')
  const tall = ratio === '9:16'
  // Two families of drawing, and within each three degrees of margin and tilt: 장식만 다시 moves
  // two steps on, so it never lands on the drawing it replaces.
  const v = Math.abs(variant) % 2
  const k = Math.floor(Math.abs(variant) / 2) % 3
  const grow = 1 + k * 0.2
  const mx = s * (look.motif === 'film' ? 0.05 : MARGIN[look.motif]) * grow
  const my = s * (look.motif === 'film' ? 0.11 : MARGIN[look.motif] * grow)
  const band = placed ? H * (tall ? 0.17 : 0.2) : 0
  const photo: Box = tall
    ? { x: mx, y: my + band, w: W - 2 * mx, h: H - 2 * my - band }
    : { x: mx, y: my, w: W - 2 * mx, h: H - 2 * my - band }
  const titleBox: Box = placed
    ? tall
      ? { x: mx, y: my, w: W - 2 * mx, h: band }
      : { x: mx, y: H - my - band, w: W - 2 * mx, h: band }
    : { x: photo.x + s * 0.04, y: photo.y + photo.h - s * 0.2, w: photo.w - s * 0.08, h: s * 0.16 }
  const back: SvgNode[] = []
  const front: SvgNode[] = []
  const defs: SvgNode[] = []
  let rx = 0
  let rotate = 0
  let border = 0
  let stroke: string | undefined
  const thin = Math.max(2, s * 0.0028)

  switch (look.motif) {
    case 'margin-line': {
      back.push(node('rect', { width: W, height: H, fill: palette.paper }))
      if (ornament) {
        const offsets = v === 0 ? [s * 0.024] : [s * 0.018, s * 0.032]
        for (const o of offsets)
          front.push(
            node('rect', {
              x: r(photo.x - o),
              y: r(photo.y - o),
              width: r(photo.w + 2 * o),
              height: r(photo.h + 2 * o),
              fill: 'none',
              stroke: palette.ink,
              'stroke-width': r(v === 0 ? thin : thin * 0.7),
              opacity: 0.75,
            }),
          )
        if (v === 0) {
          const o = offsets[0]
          for (const [x, y] of [
            [photo.x - o, photo.y - o],
            [photo.x + photo.w + o, photo.y - o],
            [photo.x - o, photo.y + photo.h + o],
            [photo.x + photo.w + o, photo.y + photo.h + o],
          ])
            front.push(
              node('circle', {
                cx: r(x),
                cy: r(y),
                r: r(s * (0.007 + k * 0.003)),
                fill: palette.accent,
              }),
            )
        } else if (placed) {
          front.push(
            node('rect', {
              x: r(W / 2 - s * 0.05),
              y: r(titleBox.y + (tall ? titleBox.h - s * 0.01 : s * 0.012)),
              width: r(s * 0.1),
              height: r(thin),
              fill: palette.accent,
            }),
          )
        }
      }
      break
    }
    case 'paper-tape': {
      back.push(node('rect', { width: W, height: H, fill: palette.paper }))
      if (ornament) {
        const gap = s * 0.045
        defs.push(
          node(
            'pattern',
            {
              id: `${idPrefix}-dots`,
              width: r(gap),
              height: r(gap),
              patternUnits: 'userSpaceOnUse',
            },
            [
              node('circle', {
                cx: r(gap / 2),
                cy: r(gap / 2),
                r: r(s * 0.0035),
                fill: palette.soft,
              }),
            ],
          ),
        )
        back.push(node('rect', { width: W, height: H, fill: `url(#${idPrefix}-dots)` }))
      }
      border = s * 0.022
      rotate = (v === 0 ? -1.8 : 1.4) * (1 + k * 0.6)
      if (ornament) {
        const tape = (cx: number, cy: number, angle: number) =>
          node('rect', {
            x: r(cx - s * 0.11),
            y: r(cy - s * 0.028),
            width: r(s * 0.22),
            height: r(s * 0.056),
            fill: palette.accent,
            opacity: 0.82,
            transform: `rotate(${angle} ${r(cx)} ${r(cy)})`,
          })
        if (v === 0)
          front.push(
            tape(photo.x + s * 0.02, photo.y + s * 0.01, -38),
            tape(photo.x + photo.w - s * 0.02, photo.y + s * 0.01, 36),
          )
        else
          front.push(
            tape(photo.x + photo.w / 2, photo.y - s * 0.005, -3),
            tape(photo.x + photo.w - s * 0.03, photo.y + photo.h - s * 0.01, -32),
          )
      }
      break
    }
    case 'color-block': {
      back.push(node('rect', { width: W, height: H, fill: palette.paper }))
      rx = s * 0.035
      if (ornament) {
        if (v === 0) {
          back.push(
            node('circle', {
              cx: r(W - s * 0.06),
              cy: r(s * 0.06),
              r: r(s * (0.2 + k * 0.05)),
              fill: palette.accent,
            }),
          )
          for (let index = 0; index < 4; index += 1)
            front.push(
              node('circle', {
                cx: r(mx + s * 0.03 + index * s * 0.045),
                cy: r(H - my * 0.45),
                r: r(s * 0.012),
                fill: palette.accent,
              }),
            )
        } else {
          back.push(
            node('rect', {
              x: r(photo.x + s * 0.03),
              y: r(photo.y + s * 0.03),
              width: r(photo.w),
              height: r(photo.h),
              rx: r(rx),
              fill: palette.soft,
            }),
            node('circle', {
              cx: r(s * 0.02),
              cy: r(H - s * 0.04),
              r: r(s * 0.16),
              fill: palette.accent,
            }),
          )
        }
      }
      break
    }
    case 'film': {
      back.push(node('rect', { width: W, height: H, fill: palette.paper }))
      rx = s * 0.008
      if (ornament) {
        const hole = { w: s * 0.034, h: s * 0.05 }
        const step = s * 0.068
        for (const y of [my * 0.28, H - my * 0.28 - hole.h])
          for (let x = s * 0.03; x < W - hole.w; x += step)
            back.push(
              node('rect', {
                x: r(x),
                y: r(y),
                width: r(hole.w),
                height: r(hole.h),
                rx: r(s * 0.008),
                fill: palette.soft,
              }),
            )
        if (v === 1)
          front.push(
            node('rect', {
              x: r(photo.x),
              y: r(photo.y - s * 0.022),
              width: r(s * 0.12),
              height: r(s * 0.012),
              fill: palette.accent,
            }),
          )
      }
      break
    }
    case 'soft-card': {
      defs.push(
        node('linearGradient', { id: `${idPrefix}-wash`, x1: 0, y1: 0, x2: 1, y2: 1 }, [
          node('stop', { offset: 0, 'stop-color': palette.soft }),
          node('stop', { offset: 1, 'stop-color': palette.paper }),
        ]),
      )
      back.push(node('rect', { width: W, height: H, fill: `url(#${idPrefix}-wash)` }))
      rx = s * 0.06
      border = s * 0.012
      stroke = '#FFFFFF' // style-escape: paint inside the cover image, not UI colour
      if (ornament) {
        const blobs =
          v === 0
            ? [
                [s * 0.06, s * 0.08, s * 0.16],
                [W - s * 0.05, H - s * 0.1, s * 0.2],
              ]
            : [
                [W - s * 0.08, s * 0.06, s * 0.17],
                [s * 0.02, H * 0.55, s * 0.13],
              ]
        for (const [cx, cy, radius] of blobs)
          back.push(
            node('circle', {
              cx: r(cx),
              cy: r(cy),
              r: r(radius * (1 + k * 0.25)),
              fill: palette.accent,
              opacity: 0.35,
            }),
          )
      }
      break
    }
  }

  const clipId = `${idPrefix}-photo`
  defs.push(
    node('clipPath', { id: clipId }, [
      node('rect', {
        x: r(photo.x),
        y: r(photo.y),
        width: r(photo.w),
        height: r(photo.h),
        rx: r(rx),
      }),
    ]),
  )
  const photoGroup: SvgNode[] = []
  if (border && !stroke) {
    photoGroup.push(
      node('rect', {
        x: r(photo.x - border + s * 0.008),
        y: r(photo.y - border + s * 0.012),
        width: r(photo.w + 2 * border),
        height: r(photo.h + 2 * border),
        fill: '#000000', // style-escape: paint inside the cover image, not UI colour
        opacity: 0.12,
      }),
      node('rect', {
        x: r(photo.x - border),
        y: r(photo.y - border),
        width: r(photo.w + 2 * border),
        height: r(photo.h + 2 * border),
        fill: '#FFFFFF', // style-escape: paint inside the cover image, not UI colour
      }),
    )
  }
  if (photoHref)
    photoGroup.push(
      node('image', {
        href: photoHref,
        x: r(photo.x),
        y: r(photo.y),
        width: r(photo.w),
        height: r(photo.h),
        preserveAspectRatio: 'xMidYMid slice',
        'clip-path': `url(#${clipId})`,
      }),
    )
  else photoGroup.push(node('g', { 'clip-path': `url(#${clipId})` }, photoStandIn(photo, palette)))
  if (stroke)
    photoGroup.push(
      node('rect', {
        x: r(photo.x),
        y: r(photo.y),
        width: r(photo.w),
        height: r(photo.h),
        rx: r(rx),
        fill: 'none',
        stroke,
        'stroke-width': r(border),
      }),
    )

  const words: SvgNode[] = []
  if (!placed && (title || !photoHref))
    words.push(
      node('rect', {
        x: r(titleBox.x),
        y: r(titleBox.y),
        width: r(titleBox.w),
        height: r(titleBox.h),
        rx: r(s * 0.02),
        fill: palette.ink,
        opacity: 0.55,
      }),
    )
  const titleColor = placed ? palette.ink : palette.paper
  if (look.motif === 'soft-card' && placed)
    words.push(
      node('rect', {
        x: r(titleBox.x + titleBox.w * 0.06),
        y: r(titleBox.y + titleBox.h * 0.16),
        width: r(titleBox.w * 0.88),
        height: r(titleBox.h * 0.68),
        rx: r(titleBox.h * 0.34),
        fill: '#FFFFFF', // style-escape: paint inside the cover image, not UI colour
        opacity: 0.88,
      }),
    )
  if (title) words.push(...titleNodes(title, titleBox, look.font, titleColor))
  else if (!photoHref) words.push(...titleBars(titleBox, titleColor))
  if (logo) {
    const lw = s * 0.15
    const lh = s * 0.058
    const lx = W - mx - lw - s * 0.015
    const ly = photo.y + s * 0.015
    words.push(
      node('rect', {
        x: r(lx),
        y: r(ly),
        width: r(lw),
        height: r(lh),
        rx: r(lh / 2),
        fill: palette.ink,
        opacity: 0.9,
      }),
      node(
        'text',
        {
          x: r(lx + lw / 2),
          y: r(ly + lh * 0.68),
          'text-anchor': 'middle',
          'font-family': FONTS.sans,
          'font-size': r(lh * 0.5),
          'font-weight': 700,
          fill: palette.paper,
        },
        undefined,
        logo,
      ),
    )
  }

  return {
    width: W,
    height: H,
    nodes: [
      node('defs', {}, defs),
      ...back,
      node(
        'g',
        rotate
          ? {
              transform: `rotate(${rotate} ${r(photo.x + photo.w / 2)} ${r(photo.y + photo.h / 2)})`,
            }
          : {},
        photoGroup,
      ),
      ...front,
      ...words,
    ],
  }
}

function escape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function serializeNode(item: SvgNode): string {
  const attrs = Object.entries(item.attrs)
    .map(([key, value]) => ` ${key}="${escape(String(value))}"`)
    .join('')
  const inner =
    item.text !== undefined ? escape(item.text) : (item.children ?? []).map(serializeNode).join('')
  return `<${item.tag}${attrs}>${inner}</${item.tag}>`
}

/** The drawing as a standalone SVG file, for the saved and copied image. */
export function serializeScene(scene: CoverScene): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}" height="${scene.height}" viewBox="0 0 ${scene.width} ${scene.height}">${scene.nodes.map(serializeNode).join('')}</svg>`
}

/** Every photo the drawing loads, so a file can carry them inline. */
export function sceneImages(scene: CoverScene): string[] {
  const hrefs: string[] = []
  const walk = (items: readonly SvgNode[]) => {
    for (const item of items) {
      if (item.tag === 'image' && typeof item.attrs.href === 'string') hrefs.push(item.attrs.href)
      if (item.children) walk(item.children)
    }
  }
  walk(scene.nodes)
  return hrefs
}

/** The same drawing with each photo replaced, e.g. by an inline copy of itself. */
export function withImages(scene: CoverScene, replace: (href: string) => string): CoverScene {
  const map = (items: readonly SvgNode[]): SvgNode[] =>
    items.map((item) => ({
      ...item,
      attrs:
        item.tag === 'image' && typeof item.attrs.href === 'string'
          ? { ...item.attrs, href: replace(item.attrs.href) }
          : item.attrs,
      children: item.children ? map(item.children) : undefined,
    }))
  return { ...scene, nodes: map(scene.nodes) }
}
