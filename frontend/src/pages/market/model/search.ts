/** `/market?empty=1` shows 마켓 before anything is shared. */
export const marketSearchSchema = (search: Record<string, unknown>): { empty?: true } =>
  search.empty === 1 || search.empty === '1' || search.empty === true ? { empty: true } : {}
