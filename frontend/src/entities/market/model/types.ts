/** The market: a shelf the operators choose what goes on, of 글 템플릿 and 썸네일 스타일 shared by
 *  owners. Its money is credits. What is taken home is an independent copy, and a template copy is
 *  not usable until the owner has made it their own (`ReceivedTemplate`). */
export type MarketKind = 'template' | 'style'
export type MarketCategory = 'food' | 'cafe' | 'stay' | 'beauty'
export const MARKET_CATEGORIES: readonly MarketCategory[] = ['food', 'cafe', 'stay', 'beauty']

/** One part of a shelved template's structure, as its public copy holds it. A `phrase` is where
 *  the author had words of their own: the copy keeps only the place and what it stands before,
 *  never the words. */
export type MarketPart =
  | { kind: 'role'; text: string }
  | { kind: 'phrase'; slot: number; before: string; repeat?: boolean }
  | { kind: 'photo'; count: number }
  | { kind: 'ask'; label: string; prompt: string; required?: boolean }
  | { kind: 'repeat'; parts: MarketPart[] }

/** A style's look, as a shelved style carries it. */
export interface MarketLook {
  ratio: 'square' | 'landscape'
  overlay: boolean
  place: 'top' | 'center' | 'bottom'
  font: 'gothic' | 'serif' | 'hand'
  band: 'none' | 'white' | 'black'
}

export interface MarketItem {
  id: string
  kind: MarketKind
  name: string
  category: MarketCategory
  /** Credits; 0 is free. Always a multiple of 10. */
  price: number
  /** The name shown for the person who shared it — '' shows as 익명 크리에이터. */
  creator: string
  /** What it is for, in one line. */
  summary: string
  /** A short name the copy is offered under when the owner names it. */
  shortName?: string
  /** The operators' reason for putting it in 이번 진열. */
  reason?: string
  featured?: boolean
  taken: number
  /** How many copies the shelf hands out; absent is no limit. */
  cap?: number
  parts?: MarketPart[]
  look?: MarketLook
  /** The account that shared it, for an item an owner put up themselves. */
  sharedBy?: string
}

/** One of the author's emptied phrase places, as the owner decides it: their own words, or
 *  dropped. Undecided until one is chosen; own words must not be blank. */
export interface PhraseChoice {
  slot: number
  before: string
  repeat: boolean
  mode: '' | 'own' | 'drop'
  text: string
}
export interface AskChoice {
  label: string
  prompt: string
  required: boolean
  keep: boolean
}
export interface PhotoChoice {
  index: number
  count: number
  keep: boolean
}

/** A template taken home from the market. `준비 중` until the three steps end in a template of
 *  the owner's own (`templateId`). */
export interface ReceivedTemplate {
  id: string
  itemId: string
  itemName: string
  step: 1 | 2 | 3
  parts: MarketPart[]
  phrases: PhraseChoice[]
  asks: AskChoice[]
  photos: PhotoChoice[]
  finalName: string
  description: string
  templateId?: string
}

export type ListingStatus = 'review' | 'published' | 'needsFix'

/** An application to put one of the owner's things on the shelf, and what came of it. */
export interface Listing {
  id: string
  kind: MarketKind
  sourceId: string
  sourceName: string
  displayName: string
  price: number
  status: ListingStatus
  /** The operators' reason, when it needs fixing. */
  reason?: string
  sold: number
}

/** What the owner has prepared for an application not yet sent. */
export interface ListingDraft {
  intro: string
  displayName: string
  paid: boolean
  price: number
  /** Per flagged span, what the owner chose. */
  decisions: Record<string, 'remove' | 'keep'>
}

export interface LedgerLine {
  id: string
  label: string
  credits: number
}

/** Credits the market moved: spent on items and on suggestions, received from sales. */
export interface MarketLedger {
  spent: LedgerLine[]
  earned: LedgerLine[]
}
