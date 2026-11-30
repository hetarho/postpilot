/** A 썸네일 틀: the account's reusable layout for a post's 대표 이미지 — the box the owner's own photo
 *  sits in, the place the app writes the title, the face and the colours, and, if the owner had
 *  one drawn, the decoration around the photo. It never holds a photo, a title, a shop's name or an
 *  advertiser's logo: those belong to one post's 대표 이미지 (`PostThumbnail`). */
export type FrameRatio = '1:1' | '4:3'
export type TextPlace = 'top' | 'bottom' | 'none'
export type FrameFont = 'gothic' | 'myeongjo' | 'hand'
export type TextAlign = 'start' | 'center'
export type TextSize = 's' | 'm' | 'l'

/** The colours a frame is painted in: picture content, not interface roles, so they are named
 *  here rather than taken from the theme. */
export const SWATCHES = {
  cream: '#f6efe0', // style-escape: picture content, saved into the PNG
  white: '#ffffff', // style-escape: picture content, saved into the PNG
  lime: '#9fcf6a', // style-escape: picture content, saved into the PNG
  sage: '#cfe3b4', // style-escape: picture content, saved into the PNG
  ink: '#2b2b2b', // style-escape: picture content, saved into the PNG
  pink: '#f3c6cf', // style-escape: picture content, saved into the PNG
  sky: '#bfe0f2', // style-escape: picture content, saved into the PNG
  butter: '#f6dc8a', // style-escape: picture content, saved into the PNG
} as const

/** The fixed inks of the picture itself: the words laid on a photo, the shade under them, the
 *  places 배치 보기 draws, the paper grain a decoration may carry. Picture content like the
 *  swatches, the same on every theme, because the PNG is. */
export const PICTURE_INK = {
  onPhoto: '#ffffff', // style-escape: words on a photo, saved into the PNG
  shade: '#000000', // style-escape: shade under words on a photo, saved into the PNG
  shadeClear: 'rgba(0,0,0,0)', // style-escape: shade gradient start, saved into the PNG
  shadeDark: 'rgba(0,0,0,0.62)', // style-escape: shade gradient end, saved into the PNG
  layoutGround: '#f4f1ea', // style-escape: 배치 보기 ground, a picture of a layout
  layoutPlace: '#ffffff', // style-escape: 배치 보기 photo place
  photoPlace: '#ddd8cc', // style-escape: the photo place before a photo is chosen
  placeStroke: '#b9b1a1', // style-escape: 배치 보기 photo place outline
  placeGlyph: '#9c9383', // style-escape: the photo place's picture glyph
  textBar: '#c8c0b0', // style-escape: 배치 보기 text bars
  grain: '#7a6a4f', // style-escape: decoration paper grain
} as const
export type Swatch = keyof typeof SWATCHES
export const SWATCH_KEYS = Object.keys(SWATCHES) as Swatch[]

/** The decoration kinds the owner may ask for; the drawing stays outside the photo either way. */
export const DECORATION_KINDS = ['border', 'corner', 'band', 'pattern'] as const
export type DecorationKind = (typeof DECORATION_KINDS)[number]

export interface FrameLayout {
  ratio: FrameRatio
  textPlace: TextPlace
  font: FrameFont
  align: TextAlign
  /** How many lines the title may take; a longer one is shrunk, never cut. */
  maxLines: number
  textSize: TextSize
  textColor: Swatch
  /** The colour around the photo. */
  margin: Swatch
}

/** A drawing the decoration AI returned, kept with what it was asked and by which model. */
export interface FrameDecoration {
  /** An SVG drawn in the frame's own coordinates, as a data URL. */
  art: string
  feel: string
  colors: Swatch[]
  kinds: DecorationKind[]
  modelLabel: string
}

export interface ThumbnailFrame {
  id: string
  name: string
  layout: FrameLayout
  decoration?: FrameDecoration
  /** The post template that starts on this frame; one template has at most one. */
  templateId?: string
  /** Where it came from: made here, or brought in from 마켓 as a plain copy. */
  origin: 'own' | 'market'
  updatedAt: string
}

/** The built-in 틀 없음: the photo fills the picture and the title sits on it. */
export const NO_FRAME_ID = 'none'

export const DEFAULT_LAYOUT: FrameLayout = {
  ratio: '1:1',
  textPlace: 'bottom',
  font: 'gothic',
  align: 'center',
  maxLines: 2,
  textSize: 'm',
  textColor: 'ink',
  margin: 'cream',
}

/** Where the photo sits inside the photo box and how far it is zoomed: each offset runs from -1
 *  to 1 across the part of the photo that overflows the box, 0 centred; scale 1 just covers it. */
export interface PhotoPlacement {
  offsetX: number
  offsetY: number
  scale: number
}

export const CENTRED: PhotoPlacement = { offsetX: 0, offsetY: 0, scale: 1 }
export const PLACEMENT_STEP = 0.25
export const SCALE_STEP = 0.1
export const SCALE_MAX = 2.5

/** A line the owner wrote about what the advertiser asked of the 대표 이미지, ticked by them. */
export interface ImageCondition {
  id: string
  text: string
  checked: boolean
}

/** One post's 대표 이미지: the frame it uses, the post's own photo, the words on it and the owner's
 *  advertiser conditions. `titleAtMake` is the post title the words were taken from, so a later
 *  title change can be offered. `savedAt` is when it was last downloaded — never a claim that
 *  Naver shows it as the post's 대표. */
export interface PostThumbnail {
  slug: string
  frameId: string
  photoId: string
  placement: PhotoPlacement
  text: string
  titleAtMake: string
  /** A logo file the owner received, as a data URL. */
  logo?: string
  savedAt?: string
  updatedAt: string
}
