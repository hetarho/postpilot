/** `/thumbnails/new?template=<id>`: a new frame that starts linked to that post template. */
export const thumbnailFrameSearchSchema = (
  search: Record<string, unknown>,
): { template?: string } =>
  typeof search.template === 'string' && search.template ? { template: search.template } : {}
