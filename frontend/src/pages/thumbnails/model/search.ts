/** `/thumbnails?empty=1` shows the screen as an account with no frame sees it. */
export const thumbnailsSearchSchema = (search: Record<string, unknown>): { empty?: true } =>
  search.empty === 1 || search.empty === '1' || search.empty === true ? { empty: true } : {}
