/** `/posts/$slug/cover?step=prepare|drafts|finish`: which of the cover's three screens is up.
 *  `from=finish`: ⑤ 완성 opened it, so its way back is ⑤ and its 마무리 checks the final title.
 *  `style=<id>`: a style just made from 표지 준비's 새 스타일, to start on. */
export type CoverStep = 'prepare' | 'drafts' | 'finish'

export const coverSearchSchema = (
  search: Record<string, unknown>,
): { step?: CoverStep; from?: 'finish'; style?: string } => ({
  step:
    search.step === 'prepare' || search.step === 'drafts' || search.step === 'finish'
      ? search.step
      : undefined,
  from: search.from === 'finish' ? 'finish' : undefined,
  style: typeof search.style === 'string' && search.style ? search.style : undefined,
})
