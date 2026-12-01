// What the market-item entity may import from the thumbnail-template entity: a shared template
// carries its request, its text choice and its examples.
export type { TextChoice, ThumbnailExample } from '../model/types'
export { textChoiceOf } from '../api/mappers'
// Taking a copy adds a thumbnail template to the importer's own directory.
export { invalidateThumbnailTemplates } from '../api/cache'
