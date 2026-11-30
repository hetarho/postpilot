/** A 썸네일 스타일: how a post's 대표 이미지 lays its words over one of the post's own photos. v1
 *  holds the words' look only — the photo itself is never changed (no AI retouching), and the
 *  mood description, retouch strength and before/after examples are later work. */
export type CoverRatio = 'square' | 'landscape'
export type CoverPlace = 'top' | 'center' | 'bottom'
export type CoverFont = 'gothic' | 'serif' | 'hand'
export type CoverBand = 'none' | 'white' | 'black'

export const COVER_RATIOS: readonly CoverRatio[] = ['square', 'landscape']
export const COVER_PLACES: readonly CoverPlace[] = ['top', 'center', 'bottom']
export const COVER_FONTS: readonly CoverFont[] = ['gothic', 'serif', 'hand']
export const COVER_BANDS: readonly CoverBand[] = ['none', 'white', 'black']

export interface ThumbnailStyle {
  id: string
  name: string
  ratio: CoverRatio
  /** Whether the words are laid over the photo at all. */
  overlay: boolean
  place: CoverPlace
  font: CoverFont
  band: CoverBand
  /** The post template whose posts start on this style; '' for none. */
  defaultTemplateId: string
  /** `market`: received from the market and not yet made the owner's own — it cannot be used
   *  until it is saved under a name of the owner's choosing. */
  origin: 'mine' | 'market'
  ready: boolean
}

/** How the cover's words are written: the post's title as it stands (and as it changes), the
 *  owner's own shorter line, or no words at all. */
export type CoverTextMode = 'title' | 'own' | 'none'
export const COVER_TEXT_MODES: readonly CoverTextMode[] = ['title', 'own', 'none']

/** One cover as it is being shaped: which photo, where it sits in the frame, its style and its
 *  words. `offsetX`/`offsetY` run −1…1 across the room the frame leaves, `zoom` 1…2. */
export interface CoverDraft {
  photo: string
  offsetX: number
  offsetY: number
  zoom: number
  styleId: string
  textMode: CoverTextMode
  ownText: string
}

/** An advertiser's condition on the cover, written by the owner and ticked by the owner. Nothing
 *  reads it out of the guide: the owner copies what the campaign asks. */
export interface CoverCondition {
  id: string
  text: string
  checked: boolean
}

/** A post's 대표 이미지. `confirmed` is what ⑤ 완성 saves and copies; the draft can move on after
 *  it. Saving the file and setting it on Naver are two different facts and kept apart: the app
 *  knows only that it handed the file over, and the owner says when Naver has it. */
export interface PostCover {
  slug: string
  draft: CoverDraft
  conditions: CoverCondition[]
  confirmed?: CoverDraft
  saved: boolean
  setOnNaver: boolean
}

/** The photo the cover is cut from, as much of a post's photo as the cover needs. */
export interface CoverPhoto {
  filename: string
  viewUrl: string
  width: number
  height: number
}
