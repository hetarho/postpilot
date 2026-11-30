import type { RecipeCategory, RecipeKind, RecipeSort } from '@/entities/recipe'

const CATEGORIES: readonly RecipeCategory[] = ['food', 'cafe', 'stay', 'beauty', 'living']

/** `/explore?kind=style|template&category=…&sort=latest|referenced`, and `empty=1` for the market
 *  before anything is shared. Anything else is dropped rather than refused. */
export const exploreSearchSchema = (
  search: Record<string, unknown>,
): { kind?: RecipeKind; category?: RecipeCategory; sort?: RecipeSort; empty?: boolean } => ({
  kind: search.kind === 'style' || search.kind === 'template' ? search.kind : undefined,
  category: CATEGORIES.includes(search.category as RecipeCategory)
    ? (search.category as RecipeCategory)
    : undefined,
  sort: search.sort === 'latest' || search.sort === 'referenced' ? search.sort : undefined,
  empty: search.empty === '1' || search.empty === 1 || search.empty === true ? true : undefined,
})
