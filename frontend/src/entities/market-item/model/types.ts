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
  /** How the sharer is shown: an anonymous handle number, never their account (MARKET-10). */
  handle: number
  /** How many accounts took a copy; what the server counted, never invented (MARKET-12). */
  receivers: number
  sharedAt: string
  /** A structure's public copy in the template grammar, blank places as `BLANK_TEXT` lines. */
  titleArea?: string
  body?: string
  targetLength?: number
  tagCount?: number
  /** A thumbnail template's request, its text choice and the examples kept in the copy. */
  thumbnail?: SharedThumbnail
  /** This account kept it in its 담아 둠 list. */
  kept: boolean
}

export interface SharedThumbnail {
  request: string
  text: TextChoice
  examples: ThumbnailExample[]
}

/** What 마켓's list is narrowed by; every part is optional and reaches the server (MARKET-9). */
export interface MarketFilter {
  kind?: MarketKind
  category?: MarketCategory
  query?: string
  /** Only the listings this account kept. */
  keptOnly?: boolean
}
