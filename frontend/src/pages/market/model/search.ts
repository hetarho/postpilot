/** `?empty=1`: the shelf as it looks before anything is on it. */
export interface MarketSearch {
  empty?: boolean
}
export function marketSearchSchema(raw: Record<string, unknown>): MarketSearch {
  return { empty: raw.empty === 1 || raw.empty === '1' || raw.empty === true ? true : undefined }
}

/** What an application is for: a template or a style, by id. `entry` is where it was opened from,
 *  which the shell's way back returns to. */
export interface MarketSubmitSearch {
  kind?: 'template' | 'style'
  id?: string
  entry?: string
}
export function marketSubmitSearchSchema(raw: Record<string, unknown>): MarketSubmitSearch {
  return {
    kind: raw.kind === 'template' || raw.kind === 'style' ? raw.kind : undefined,
    id: typeof raw.id === 'string' && raw.id ? raw.id : undefined,
    entry: typeof raw.entry === 'string' && raw.entry ? raw.entry : undefined,
  }
}
