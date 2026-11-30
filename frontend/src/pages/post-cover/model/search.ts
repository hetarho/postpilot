/** `/posts/<slug>/cover?template=<id>`: open on that collage template (내 조합's 글에서 써 보기).
 *  `balance=<n>`: the showcase's stand-in balance, to see a 구분 장식 refused before it starts. */
export const postCoverSearchSchema = (
  search: Record<string, unknown>,
): { template?: string; balance?: number } => {
  const balance = Number(search.balance)
  return {
    template: typeof search.template === 'string' && search.template ? search.template : undefined,
    balance:
      search.balance !== undefined && Number.isFinite(balance) && balance >= 0
        ? balance
        : undefined,
  }
}
