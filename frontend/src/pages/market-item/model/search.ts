/** `?published=1`: the item was just put up from 공개 전 점검. */
export const marketItemSearchSchema = (search: Record<string, unknown>): { published?: true } =>
  search.published === 1 || search.published === '1' || search.published === true
    ? { published: true }
    : {}
