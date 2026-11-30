/** `?post=<slug>`: the post whose cover sheet opened this screen, which saving returns to.
 *  `?empty=1` shows the list as an account with no style sees it. */
export interface ThumbnailSearch {
  post?: string
  empty?: boolean
}

export function thumbnailSearchSchema(raw: Record<string, unknown>): ThumbnailSearch {
  return {
    post: typeof raw.post === 'string' && raw.post ? raw.post : undefined,
    empty: raw.empty === 1 || raw.empty === '1' || raw.empty === true ? true : undefined,
  }
}
