export type MarketTab = 'new' | 'original' | 'kept'
export type MarketKindFilter = 'all' | 'collage' | 'template'

/** `/market`: which list (`tab`), which kind (`kind`) and the search words (`q`). `empty=1` shows
 *  the market with nothing shared yet; `empty=variants`, with originals but no variant. */
export const marketSearchSchema = (
  search: Record<string, unknown>,
): { tab?: MarketTab; kind?: MarketKindFilter; q?: string; empty?: '1' | 'variants' } => ({
  tab:
    search.tab === 'original' || search.tab === 'kept' || search.tab === 'new'
      ? search.tab
      : undefined,
  kind: search.kind === 'collage' || search.kind === 'template' ? search.kind : undefined,
  q: typeof search.q === 'string' && search.q.trim() ? search.q : undefined,
  empty:
    search.empty === 'variants'
      ? 'variants'
      : search.empty === 1 || search.empty === '1'
        ? '1'
        : undefined,
})

/** `/market/<id>?published=1`: the item this account has just shared. */
export const marketItemSearchSchema = (search: Record<string, unknown>): { published?: 1 } => ({
  published: search.published === 1 || search.published === '1' ? 1 : undefined,
})
