const text = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined

/** `/market?tab=following&empty=1`: which list opens, and the screen as an account that follows
 *  no one sees it. */
export const marketSearchSchema = (
  search: Record<string, unknown>,
): { tab?: 'all' | 'following'; empty?: 1 } => ({
  tab: search.tab === 'all' || search.tab === 'following' ? search.tab : undefined,
  empty: search.empty === 1 || search.empty === '1' ? 1 : undefined,
})

/** `/market/items/<id>?published=1`: the listing just published, said once. */
export const listingSearchSchema = (search: Record<string, unknown>): { published?: 1 } => ({
  published: search.published === 1 || search.published === '1' ? 1 : undefined,
})

/** `/market/publish?item=<frame id>`: the frame a 공유 menu opened the form on. */
export const publishSearchSchema = (
  search: Record<string, unknown>,
): { item?: string; entry?: string } => ({
  item: text(search.item),
  entry: text(search.entry),
})
