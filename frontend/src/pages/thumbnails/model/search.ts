/** `/thumbnails?empty=1` shows the screen as an account with no style would see it; `saved=<id>`
 *  is a style just saved from a shared 만드는 법, which the screen confirms once. */
export const thumbnailsSearchSchema = (
  search: Record<string, unknown>,
): { empty?: boolean; saved?: string } => ({
  empty: search.empty === '1' || search.empty === 1 || search.empty === true ? true : undefined,
  saved: typeof search.saved === 'string' && search.saved ? search.saved : undefined,
})
