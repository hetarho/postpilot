/** `/thumbnails?empty=1`: the list as an account with no collage template sees it.
 *  `saved=<id>`: the template just saved, marked in the list with the way to use it. */
export const thumbnailsSearchSchema = (
  search: Record<string, unknown>,
): { empty?: 1; saved?: string } => ({
  empty: search.empty === 1 || search.empty === '1' ? 1 : undefined,
  saved: typeof search.saved === 'string' && search.saved ? search.saved : undefined,
})

/** The post a template is tried on from 내 조합: the showcase's 제주 독채 글 at ③. */
export const TRY_POST = 'jeju-house'
