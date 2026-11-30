/** A post's 표지 (안3, 그림 표지): a picture the AI draws from colour fields, lines and texture alone
 *  — never a photo, never a real product, shop or person — with the post's title laid over it by
 *  the app, which the owner can always change. The picture carries no letters of its own.
 *
 *  A 스타일 is the owner's way of drawing one (만드는 법): what kind of drawing, which colours,
 *  what texture and mood, where the letters go. It holds no picture the market could copy; a
 *  cover is drawn anew from it every time. */

export type CoverDrawing = 'flat' | 'line' | 'watercolor'
export const COVER_DRAWINGS: readonly CoverDrawing[] = ['flat', 'line', 'watercolor']

export type CoverTexture = 'none' | 'paper' | 'canvas' | 'newsprint'
export const COVER_TEXTURES: readonly CoverTexture[] = ['none', 'paper', 'canvas', 'newsprint']

/** 1:1 and 4:3 for the post's own list; 9:16 for a vertical copy (스토리·쇼츠 커버). */
export type CoverRatio = '1:1' | '4:3' | '9:16'
export const COVER_RATIOS: readonly CoverRatio[] = ['1:1', '4:3', '9:16']

export type CoverFont = 'gothic' | 'myeongjo' | 'hand'
export const COVER_FONTS: readonly CoverFont[] = ['gothic', 'myeongjo', 'hand']

/** The empty space the drawing leaves for the letters. */
export type TextSpot = 'top' | 'middle' | 'bottom'
export const TEXT_SPOTS: readonly TextSpot[] = ['top', 'middle', 'bottom']

/** Where the 'AI로 만든 그림' mark sits. It tells a reader the picture is drawn, so it is not taken
 *  for a photo of the place; it is not a legal guarantee of anything. */
export type BadgeSpot = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export const BADGE_SPOTS: readonly BadgeSpot[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
]

/** The paints a style is drawn in. They are the picture's content, like a photo's pixels, not the
 *  app's interface colours, so they are named here rather than in the theme. */
export const COVER_PAINTS = {
  apricot: '#F2A587', // style-escape: a cover paint, picture content rather than UI colour
  charcoal: '#45474D', // style-escape: a cover paint, picture content rather than UI colour
  cream: '#F3EBDD', // style-escape: a cover paint, picture content rather than UI colour
  sky: '#9CC7E4', // style-escape: a cover paint, picture content rather than UI colour
  olive: '#8E9A5C', // style-escape: a cover paint, picture content rather than UI colour
  ink: '#23262C', // style-escape: a cover paint, picture content rather than UI colour
  pink: '#EFB3C3', // style-escape: a cover paint, picture content rather than UI colour
  mustard: '#D7A73C', // style-escape: a cover paint, picture content rather than UI colour
  navy: '#2F3D66', // style-escape: a cover paint, picture content rather than UI colour
  mint: '#A6D6C5', // style-escape: a cover paint, picture content rather than UI colour
} as const
export type CoverColor = keyof typeof COVER_PAINTS

/** The cover's own inks — the paper a line drawing sits on, the grain of its texture, the app's
 *  letters with their glow and the 'AI로 만든 그림' chip. They are part of the picture, drawn the
 *  same on the screen and into the saved PNG, so they do not follow the app's light or dark
 *  theme. */
export const COVER_INK = {
  paper: '#F7F2E9', // style-escape: the drawing's paper, picture content
  grain: '#000000', // style-escape: texture grain inside the drawing
  letters: '#1F2328', // style-escape: the cover's letters, saved into the image
  glow: 'rgba(255, 255, 255, 0.85)', // style-escape: the letters' glow, saved into the image
  badge: 'rgba(255, 255, 255, 0.86)', // style-escape: the AI mark's chip, saved into the image
  badgeText: '#3A3D44', // style-escape: the AI mark's letters, saved into the image
} as const
export const COVER_COLORS = Object.keys(COVER_PAINTS) as CoverColor[]
export const COVER_COLOR_MIN = 2
export const COVER_COLOR_MAX = 3

/** What a style never asks the AI to draw, whatever else it says. The owner may add more. */
export const FIXED_AVOID = ['realThings', 'marks', 'letters', 'names'] as const
export type FixedAvoid = (typeof FIXED_AVOID)[number]

/** One drawing, as the recipe it was drawn from. The same art always draws the same picture, so a
 *  cover never stores pixels — the prototype's AI is this recipe plus a seed. */
export interface CoverArt {
  drawing: CoverDrawing
  colors: CoverColor[]
  texture: CoverTexture
  textSpot: TextSpot
  ratio: CoverRatio
  seed: number
  /** 더 단순하게: fewer shapes. */
  simple: boolean
}

export interface CoverStyle {
  id: string
  name: string
  drawing: CoverDrawing
  colors: CoverColor[]
  texture: CoverTexture
  /** 느낌 한 줄. */
  mood: string
  textSpot: TextSpot
  font: CoverFont
  badgeSpot: BadgeSpot
  ratio: CoverRatio
  /** 내가 만든 그림 1~3장: drawings the owner made with this style, shown as its examples. */
  samples: CoverArt[]
  /** What the owner added to `FIXED_AVOID`. */
  avoid: string[]
  /** The post template whose new posts start on this style; '' for none. */
  templateId: string
  /** The shared 만드는 법 this style was made from, when it was. */
  recipeId?: string
  updatedAt: string
}

/** The letters the app lays over the picture. `size` and the nudges are steps, not pixels, so the
 *  same cover reads the same at every size it is drawn. */
export interface CoverText {
  value: string
  font: CoverFont
  /** −2 … +2 around the style's own size. */
  size: number
  /** −3 … +3 steps from where the style's empty space puts the letters. */
  x: number
  y: number
}

export const COVER_TEXT_SIZE_STEPS = 2
export const COVER_TEXT_NUDGE_STEPS = 3

/** What one AI run cost: the ceiling the owner approved, what it used and what came back. */
export interface CoverSettlement {
  maxCredits: number
  usedCredits: number
  returnedCredits: number
}

/** A post's cover once it has been drawn. `savedAt` is when the owner last saved the image to the
 *  device — which is NOT the post's 대표 이미지 on Naver; the app never knows that, and never says
 *  so. */
export interface PostCover {
  slug: string
  art: CoverArt
  /** 세로 9:16 copy, drawn on request. */
  vertical?: CoverArt
  verticalSettlement?: CoverSettlement
  text: CoverText
  badgeSpot: BadgeSpot
  styleId?: string
  finalSettlement?: CoverSettlement
  madeAt: string
  savedAt?: string
}

/** The 표지 준비 → 초안 → 마무리 run of one post, kept while the owner moves between its screens. */
export interface CoverSession {
  slug: string
  styleId?: string
  drawing: CoverDrawing
  colors: CoverColor[]
  texture: CoverTexture
  textSpot: TextSpot
  ratio: CoverRatio
  /** 그릴 것 (선택). */
  subject: string
  drafts: CoverArt[]
  /** The draft picked to finish, −1 for none yet. */
  chosen: number
  draftsSettlement?: CoverSettlement
}

/** The session a post's 표지 준비 opens on: the style's settings, or the first style's, or plain. */
export function sessionFromStyle(slug: string, style: CoverStyle | undefined): CoverSession {
  return {
    slug,
    styleId: style?.id,
    drawing: style?.drawing ?? 'line',
    colors: style?.colors ?? ['apricot', 'charcoal'],
    texture: style?.texture ?? 'paper',
    textSpot: style?.textSpot ?? 'bottom',
    ratio: style?.ratio ?? '4:3',
    subject: '',
    drafts: [],
    chosen: -1,
  }
}

/** The letters a new cover starts with: the post's title, in the style's face. */
export function initialCoverText(title: string, style: CoverStyle | undefined): CoverText {
  return { value: title, font: style?.font ?? 'gothic', size: 0, x: 0, y: 0 }
}

/** Whether the cover's letters no longer say the post's title. Spaces at the ends do not count. */
export function coverTitleChanged(cover: PostCover | undefined, title: string): boolean {
  if (!cover || !title.trim()) return false
  return cover.text.value.trim() !== title.trim()
}

export function clampStep(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value))
}
