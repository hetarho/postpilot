import type { CollageStructure, StructureChange } from '@/entities/collage/@x/market'

/** What the market shares: a cover's collage template (썸네일 조합) or a post template's
 *  structure (글 틀). Free: nothing here is sold. */
export type MarketKind = 'collage' | 'template'

/** One 자리 of a post template as the market carries it: its name, the question the writer
 *  answers there, and whether it repeats (반복 묶음, e.g. one block per room). */
export interface TemplateSlot {
  id: string
  name: string
  question: string
  repeat: boolean
}

export interface TemplateStructure {
  slots: TemplateSlot[]
}

/** 써 본 한 줄: a line from an account that applied the form and took a post to 완성. It is not
 *  a proof that anything was published. */
export interface MarketReview {
  id: string
  nickname: string
  text: string
}

/** One shared form. An original (원형) has no `originId`; a variant (변형) names the one it was
 *  changed from, what changed and why. Only the public copy travels: no photo, title, voice,
 *  memory, guideline, post or advertiser guide is ever part of it. */
export interface MarketItem {
  id: string
  kind: MarketKind
  name: string
  /** A variant's one line about itself (세 장에서 두 장으로). */
  headline: string
  /** The market-only nickname it was shared under. */
  nickname: string
  originId?: string
  /** Why a variant was made. */
  reason: string
  /** What a variant changed against its original. */
  changes: StructureChange[]
  /** Whoever takes it may share a changed copy again (다시 나누기 허용). */
  reshare: boolean
  collage?: CollageStructure
  template?: TemplateStructure
  reviews: MarketReview[]
  /** Shared by this account. */
  mine: boolean
  publishedAt: string
}

/** A post template's structure taken from the market and made the owner's own. */
export interface TakenTemplate {
  id: string
  name: string
  purpose: string
  itemId: string
  originName: string
  nickname: string
  structure: TemplateStructure
}

export function isVariant(item: Pick<MarketItem, 'originId'>): boolean {
  return item.originId !== undefined
}
