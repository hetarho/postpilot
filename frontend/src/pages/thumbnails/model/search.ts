const text = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined

/** `/thumbnails?empty=1`: the screen as an account with no frame yet sees it. */
export const thumbnailsSearchSchema = (search: Record<string, unknown>): { empty?: 1 } => ({
  empty: search.empty === 1 || search.empty === '1' ? 1 : undefined,
})

/** `/thumbnails/studio?post=<slug>&frame=<id>`: the post to link and the frame to start from;
 *  `entry` is the screen that opened it, which its way back returns to (THEME-58). */
export const studioSearchSchema = (
  search: Record<string, unknown>,
): { post?: string; frame?: string; entry?: string } => ({
  post: text(search.post),
  frame: text(search.frame),
  entry: text(search.entry),
})

/** `/thumbnails/studio/result?run=<id>`: one run's results; without one, the newest run. */
export const resultSearchSchema = (
  search: Record<string, unknown>,
): { run?: string; entry?: string } => ({
  run: text(search.run),
  entry: text(search.entry),
})
