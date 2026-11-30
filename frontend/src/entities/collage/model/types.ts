/** A cover collage (표지 조합): two or three of the post's own photos in separate cells, a line of
 *  the divider's colour between them so each still reads as its own photo, and a title the app
 *  draws and the owner can always change. Nothing here edits a photo: a cell only crops it.
 *
 *  A collage TEMPLATE (조합 틀) is the reusable rule an account keeps beside its post templates —
 *  how many cells, their order and names, the question to ask of each photo, the divider and the
 *  title's place, face and colour, the rule a title follows. It carries no photo and no title. */

export type CollageLayout = 'two' | 'three' | 'feature'
export const COLLAGE_LAYOUTS: readonly CollageLayout[] = ['two', 'three', 'feature']
/** `feature` is one large photo with one small one set into its corner. */
export const LAYOUT_CELL_COUNT: Record<CollageLayout, number> = { two: 2, three: 3, feature: 2 }

export type CollageRatio = 'square' | 'landscape'
export const COLLAGE_RATIOS: readonly CollageRatio[] = ['square', 'landscape']
export type TitlePlace = 'top' | 'bottom'
export const TITLE_PLACES: readonly TitlePlace[] = ['top', 'bottom']
export type TitleFont = 'gothic' | 'serif' | 'round'
export const TITLE_FONTS: readonly TitleFont[] = ['gothic', 'serif', 'round']
export type CollageColor = 'paper' | 'cream' | 'ink' | 'accent'
export const DIVIDER_COLORS: readonly CollageColor[] = ['paper', 'cream', 'ink']
export const TITLE_COLORS: readonly CollageColor[] = ['ink', 'paper', 'accent']
export type DividerWidth = 'thin' | 'medium' | 'thick'
export const DIVIDER_WIDTHS: readonly DividerWidth[] = ['thin', 'medium', 'thick']

/** One cell: its name (외관), and what to ask of a photo before putting it there. */
export interface CollageCell {
  id: string
  name: string
  question: string
}

/** Everything a template fixes — and so everything the market copies and compares. */
export interface CollageStructure {
  layout: CollageLayout
  /** In slot order: the first is the large cell of `three` and `feature`. */
  cells: CollageCell[]
  ratio: CollageRatio
  divider: { width: DividerWidth; color: CollageColor }
  title: { place: TitlePlace; font: TitleFont; color: CollageColor }
  /** How a title is written for this template, shown beside the title field (not enforced). */
  titleRule: string
  /** What a 구분 장식 made for it should look like; optional. */
  decorNote: string
}

/** Where a template taken from the market came from. */
export interface CollageOrigin {
  itemId: string
  name: string
  nickname: string
  /** The author let a changed copy be shared again (다시 나누기 허용). */
  reshare: boolean
}

export interface CollageTemplate extends CollageStructure {
  id: string
  name: string
  /** What the owner said it is for, when it was made from a market item. */
  purpose: string
  origin?: CollageOrigin
  /** The market item it was shared as, once it has been. */
  sharedAs?: string
}

/** A 구분 장식 the AI drew for a cover: paper edges between the cells, varied by `seed`. */
export type CoverDecor = { kind: 'none' } | { kind: 'paper'; seed: number }

/** One post's cover: the template it follows, which cell sits in which slot and the photo each
 *  shows, its title and decoration. */
export interface PostCover {
  slug: string
  templateId: string
  /** Cell ids in slot order; the ↑ ↓ of the cover screen moves a cell, photo and all. */
  order: string[]
  /** The photo (filename) each cell shows. */
  photos: Record<string, string>
  title: string
  /** The 가제 the post had when the cover was chosen. */
  postTitleAtChoice: string
  /** The cover's title was the 가제 itself, so a later 가제 is carried over, without AI. */
  followsPostTitle: boolean
  decor: CoverDecor
  /** The decorations made for this cover so far, newest last. */
  decorsMade: number[]
  /** The owner said they set it as the post's 대표 이미지 on Naver — their own record, apart
   *  from having saved or copied it here. */
  naverRepresentative?: boolean
}

export const NO_DECOR: CoverDecor = { kind: 'none' }
