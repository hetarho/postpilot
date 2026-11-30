/** `/explore/$recipeId?published=1`: the 만드는 법 the owner has just published, confirmed once. */
export const recipeSearchSchema = (search: Record<string, unknown>): { published?: boolean } => ({
  published:
    search.published === '1' || search.published === 1 || search.published === true
      ? true
      : undefined,
})
