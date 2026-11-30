/** The cover studio's domain (안4 표지 스튜디오): the owner's photo stays as it is, and an AI draws
 *  only the decoration around it in the mood of a reference design; the app sets the title and the
 *  logo on top, and the owner can change them at any time. */

export type CoverRatio = '1:1' | '4:3' | '9:16'
export const COVER_RATIOS: readonly CoverRatio[] = ['1:1', '4:3', '9:16']

/** The pixels each ratio is drawn and saved at. */
export const RATIO_SIZE: Readonly<Record<CoverRatio, { width: number; height: number }>> = {
  '1:1': { width: 1080, height: 1080 },
  '4:3': { width: 1200, height: 900 },
  '9:16': { width: 1080, height: 1920 },
}

/** A vertical cover is only ever a file: a post's 대표 이미지 is linked at 1:1 or 4:3. */
export function linkableRatio(ratio: CoverRatio): boolean {
  return ratio !== '9:16'
}

/** What the run is asked to follow from the reference: its colours, its margin and decoration,
 *  and where its title sits. */
export type FollowKey = 'color' | 'ornament' | 'layout'
export const FOLLOW_KEYS: readonly FollowKey[] = ['color', 'ornament', 'layout']

/** The decoration families the mock AI draws. A reference design is shapes, colours and margins —
 *  never a product, a shop or a person. */
export type DecorMotif = 'margin-line' | 'paper-tape' | 'color-block' | 'film' | 'soft-card'

export interface DecorPalette {
  /** The ground the decoration is drawn on. */
  paper: string
  /** The title's ink. */
  ink: string
  accent: string
  soft: string
}

export interface CoverLook {
  motif: DecorMotif
  palette: DecorPalette
  font: 'serif' | 'sans'
}

/** One reference design of a frame: which drawing of the look it is, and on what right the frame
 *  holds it (made by the owner, or received with a listing under its usage terms). */
export interface ReferenceDesign {
  id: string
  variant: number
  rights: 'own' | 'received'
}

export type FrameSource =
  | { kind: 'own' }
  | {
      kind: 'received'
      creatorId: string
      creatorName: string
      listingId: string
      /** The version received: a later version is a separate copy, never an update of this one. */
      version: number
      receivedAt: string
    }

/** A 썸네일 틀: an account's reusable cover, beside its templates in the writing kit. */
export interface CoverFrame {
  id: string
  name: string
  look: CoverLook
  /** 1–3 reference designs. */
  references: ReferenceDesign[]
  /** What the reference may be used for, as received or as the owner wrote it. */
  usage: string
  follow: FollowKey[]
  avoid: string
  /** The owner's notes on what to follow and avoid. */
  memo: string
  /** The ratios whose placement the frame defines. */
  layouts: CoverRatio[]
  /** A decoration kept from a run: with it the next cover needs no AI and no credits. */
  savedDecor?: { variant: number; savedAt: string }
  /** The post template it pairs with — a 세트 — once the owner has confirmed the pairing. */
  pairedTemplate?: { id: string; name: string; confirmed: boolean }
  version: number
  changeNote: string
  source: FrameSource
  createdAt: string
}

export function isSet(frame: CoverFrame): boolean {
  return !!frame.pairedTemplate?.confirmed
}

/** Where a run's photo comes from: one of a post's photos, named by its file, or a photo added
 *  without a post (its location data dropped in the conversion). */
export type CoverPhoto =
  | { kind: 'post'; postSlug: string; filename: string }
  | { kind: 'local'; url: string; filename: string; width: number; height: number }

export interface CoverResult {
  id: string
  /** Which drawing of the decoration this is; 장식만 다시 moves it on. */
  variant: number
}

export interface CoverCredits {
  /** The ceiling held when the run started. */
  max: number
  /** What it used, once done. */
  used?: number
  /** What was given back. */
  refunded?: number
}

export interface CoverRun {
  id: string
  frameId: string
  postSlug?: string
  photo: CoverPhoto
  title: string
  ratio: CoverRatio
  follow: FollowKey[]
  avoid: string
  count: 1 | 2
  model: { id: string; label: string }
  /** `saved`: made from the frame's saved decoration, with no AI and no credits. */
  status: 'running' | 'done' | 'saved'
  results: CoverResult[]
  selected: number
  credits: CoverCredits
  /** The last 장식만 다시, while it runs and once settled. */
  reroll?: { status: 'running' | 'done'; credits: CoverCredits }
  /** The owner's own conditions for a sponsored post (협찬 글만), never read from the guide. */
  conditions: { line: string; ticked: boolean }[]
  logo: boolean
  savedToFrame: boolean
  createdAt: string
}

/** A post's 대표 이미지: what was linked, and the owner's own records about it. Saving the file
 *  and setting it as the representative image on Naver are two different facts, never one. */
export interface PostCover {
  postSlug: string
  runId: string
  look: CoverLook
  variant: number
  photo: CoverPhoto
  title: string
  ratio: CoverRatio
  logo: boolean
  frameName: string
  linkedAt: string
  savedAt?: string
  naverSetAt?: string
}
