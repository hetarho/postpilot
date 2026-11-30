import type {
  BadgeSpot,
  CoverArt,
  CoverColor,
  CoverDrawing,
  CoverFont,
  CoverRatio,
  CoverTexture,
  TextSpot,
} from '@/entities/cover/@x/recipe'
import type { MemoLine } from './memo'

/** A shared 만드는 법 (안3 마켓): HOW to make a cover style or a post template, never the made thing.
 *  Whoever takes one makes their own from it — a style they then draw with their own credits, a
 *  template drafted in their own conversation — so nothing here is a copy, and nothing costs.
 *
 *  What is published is the 공개본 the owner read and confirmed, apart from their own style or
 *  template: no voice, memory, guideline, post, advertiser guide or photo travels with it, and
 *  the publisher is not shown. */
export type RecipeKind = 'style' | 'template'
export const RECIPE_KINDS: readonly RecipeKind[] = ['style', 'template']

export type RecipeCategory = 'food' | 'cafe' | 'stay' | 'beauty' | 'living'
export const RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  'food',
  'cafe',
  'stay',
  'beauty',
  'living',
]

export type RecipeSort = 'latest' | 'referenced'

export interface RecipeStyle {
  drawing: CoverDrawing
  colors: CoverColor[]
  texture: CoverTexture
  mood: string
  textSpot: TextSpot
  font: CoverFont
  badgeSpot: BadgeSpot
  ratio: CoverRatio
  /** 그림 보기: drawings the publisher made with it, without letters. Shown, never handed over. */
  samples: CoverArt[]
}

export interface Recipe {
  id: string
  kind: RecipeKind
  name: string
  category: RecipeCategory
  /** How many owners made their own from it. */
  references: number
  publishedAt: string
  style?: RecipeStyle
  /** 구성 메모: a template's order, its fixed phrases left blank. */
  memo?: MemoLine[]
  /** 담아 두기. */
  saved: boolean
  reported: boolean
  /** Published from this account — known to its owner alone, never shown to others. */
  mine: boolean
}
