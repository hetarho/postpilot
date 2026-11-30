import type { TextChoice, ThumbnailExample } from '@/entities/thumbnail-template/@x/market-item'

/** What 마켓 holds: a post template's 구조, or a thumbnail template — a reusable request to the
 *  image AI — shared as a public copy. A structure's copy carries no fixed text, example answers,
 *  references or photos — only the order and kind of the places, and the topics its owner chose
 *  to keep; a thumbnail template's carries its request, its text choice and the examples its
 *  owner chose to show. Everything is free: 마켓 is a quiet library, not a shop. */
export type MarketKind = 'structure' | 'thumbnail'
export const MARKET_CATEGORIES = ['food', 'cafe', 'stay', 'beauty', 'life'] as const
export type MarketCategory = (typeof MARKET_CATEGORIES)[number]

/** The literal a public structure carries where its owner's fixed text was: drawn as a blank place
 *  and left out of an imported copy until the new owner writes their own. */
export const BLANK_TEXT = '(빈 문구 자리)'

export interface MarketItem {
  id: string
  kind: MarketKind
  name: string
  category: MarketCategory
  /** How the sharer is shown: a number, never their account. */
  sharer: string
  receivers: number
  sharedAt: string
  /** A structure's public copy in the template grammar, blank places as `BLANK_TEXT` lines. */
  titleArea?: string
  body?: string
  targetLength?: number
  tagCount?: number
  /** A thumbnail template's request, its text choice and the examples kept in the copy. */
  thumbnail?: SharedThumbnail
  /** This account shared it. */
  mine?: boolean
}

export interface SharedThumbnail {
  request: string
  text: TextChoice
  examples: ThumbnailExample[]
}

/** One account's own marks on the market: kept for later, hidden from the list, reported. */
export interface MarketMarks {
  saved: readonly string[]
  hidden: readonly string[]
  reported: readonly string[]
}
