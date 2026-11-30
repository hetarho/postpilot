/** How long ago a 만드는 법 was published, in the market's own coarse steps. */
export type RecipeAge =
  | { unit: 'today' }
  | { unit: 'days'; count: number }
  | { unit: 'weeks'; count: number }
  | { unit: 'months'; count: number }

export function recipeAge(publishedAt: string, now = new Date()): RecipeAge {
  const days = Math.max(0, Math.floor((now.getTime() - Date.parse(publishedAt)) / 86_400_000))
  if (days < 1) return { unit: 'today' }
  if (days < 7) return { unit: 'days', count: days }
  if (days < 35) return { unit: 'weeks', count: Math.floor(days / 7) }
  return { unit: 'months', count: Math.max(1, Math.floor(days / 30)) }
}
