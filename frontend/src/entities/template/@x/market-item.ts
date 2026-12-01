// What the market-item entity may import from the template entity: a shared structure is a
// template body, read with the template's own grammar.
export { parse } from '../lib/grammar'
export type { TemplateNode } from '../lib/grammar'
export { TEMPLATE_PARSE_OPTIONS } from '../model/types'
// Taking a copy adds a post template to the importer's own directory.
export { invalidateTemplates } from '../api/template-cache'
