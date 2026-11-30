/** `/thumbnails/new?recipe=<id>`: a new style filled from a shared 만드는 법. `post=<slug>`: 표지
 *  준비's 새 스타일 opened it, so 저장 returns there with the style chosen. */
export const coverStyleSearchSchema = (
  search: Record<string, unknown>,
): { recipe?: string; post?: string } => ({
  recipe: typeof search.recipe === 'string' && search.recipe ? search.recipe : undefined,
  post: typeof search.post === 'string' && search.post ? search.post : undefined,
})
