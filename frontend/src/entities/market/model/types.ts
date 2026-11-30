import type { CoverLook, CoverRatio } from '@/entities/cover/@x/market'

/** The market tab (안4 크리에이터 상점): creators who show their public name, and the frames,
 *  templates and the sets that pair them, bought with credits. What is received is a copy of the
 *  version received; a later version is a separate copy. */

export type MarketKind = 'set' | 'template' | 'thumbnail'
export const MARKET_KINDS: readonly MarketKind[] = ['set', 'template', 'thumbnail']

export type MarketCategory = 'restaurant' | 'cafe' | 'stay' | 'beauty' | 'campaign'
export const MARKET_CATEGORIES: readonly MarketCategory[] = [
  'restaurant',
  'cafe',
  'stay',
  'beauty',
  'campaign',
]

export interface Creator {
  id: string
  /** The public name: never the account's name, email or blog address. */
  name: string
  intro: string
  categories: MarketCategory[]
  mine: boolean
}

/** A template as published: its structure, with every fixed phrase left out. */
export interface ListingTemplate {
  name: string
  description: string
  titleArea: string
  body: string
}

/** A frame as published: its look and reference designs, with no saved photo or title. */
export interface ListingThumbnail {
  name: string
  look: CoverLook
  /** The reference designs, as drawings of the look. */
  variants: number[]
  layouts: CoverRatio[]
  /** What to follow and avoid, as the creator wrote it for the public copy. */
  memo?: string
}

export interface Listing {
  id: string
  creatorId: string
  name: string
  kind: MarketKind
  /** In credits; 0 is free. Always a multiple of 10. */
  price: number
  version: number
  changeNote: string
  categories: MarketCategory[]
  publishedAt: string
  received: number
  thumbnail?: ListingThumbnail
  template?: ListingTemplate
  usage: { summary: string; details: string[] }
  /** The owner's own frame it was published from. */
  sourceFrameId?: string
}

/** One receipt: the version received and the copies it made in the account. */
export interface Acquisition {
  id: string
  listingId: string
  version: number
  at: string
  frameId?: string
  templateId?: string
  templateName?: string
  credits: number
}

export interface PublicProfile {
  name: string
  intro: string
}

export interface Sale {
  id: string
  listingId: string
  /** The seller's share. */
  credits: number
  at: string
}

/** A price must be a whole number of tens. */
export const PRICE_STEP = 10
export const SELLER_SHARE = 0.7

/** What the seller receives from one sale: 70% of the price, the platform keeping 30%. */
export function sellerCredits(price: number): number {
  return Math.floor(price * SELLER_SHARE)
}

export function validPrice(price: number): boolean {
  return Number.isInteger(price) && price > 0 && price % PRICE_STEP === 0
}
