import type { MarketCategory, MarketKind, MarketLook, MarketPart } from '@/entities/market'
import type { TemplateNode } from '@/entities/template'

/** One line of what is being shared, and whether the public copy drops it by itself. */
export interface SourceLine {
  text: string
  role: 'fixed' | 'heading' | 'role' | 'ask' | 'photo'
  /** For a photo place, how many photos stand there. */
  count?: number
  removed: boolean
}

/** What an application shares: the original's lines and, for the shelf, the template's structure
 *  with its own words emptied, or a style's look. */
export interface ListingSource {
  kind: MarketKind
  id: string
  name: string
  category: MarketCategory
  summary: string
  lines: SourceLine[]
  parts?: MarketPart[]
  look?: MarketLook
}

/** A template's lines and structure from its parsed body. Fixed phrases and headings are the
 *  author's own words, so the public copy drops them and keeps only the place they stood in. */
export function templateLines(nodes: readonly TemplateNode[]) {
  const lines: SourceLine[] = []
  let position = 0
  const visit = (list: readonly TemplateNode[], top: boolean): MarketPart[] => {
    const parts: MarketPart[] = []
    list.forEach((node, index) => {
      if (node.kind === 'literal') {
        const texts = (node.text ?? node.source)
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
        if (texts.length === 0) return
        for (const text of texts)
          lines.push({ text, role: text.startsWith('#') ? 'heading' : 'fixed', removed: true })
        const next = list.slice(index + 1).find((each) => each.kind === 'write')
        if (top) position += 1
        parts.push({ kind: 'phrase', slot: position, before: next?.text ?? '' })
        return
      }
      if (top) position += 1
      if (node.kind === 'write') {
        lines.push({ text: node.text ?? '', role: 'role', removed: false })
        parts.push({ kind: 'role', text: node.text ?? '' })
      } else if (node.kind === 'slot') {
        lines.push({ text: '', role: 'photo', count: node.count || 1, removed: false })
        parts.push({ kind: 'photo', count: node.count || 1 })
      } else if (node.kind === 'ask') {
        lines.push({ text: `${node.label ?? ''}: ${node.text ?? ''}`, role: 'ask', removed: false })
        parts.push({
          kind: 'ask',
          label: node.label ?? '',
          prompt: node.text ?? '',
          required: node.required,
        })
      } else if (node.kind === 'repeat') {
        parts.push({ kind: 'repeat', parts: visit(node.children ?? [], false) })
      }
    })
    return parts
  }
  const parts = visit(nodes, true)
  return { lines, parts }
}

/** The shelf section a template is guessed to belong to, from its name. */
export function guessCategory(name: string): MarketCategory {
  if (/숙소|숙박|호텔|펜션|독채/u.test(name)) return 'stay'
  if (/카페|커피|디저트/u.test(name)) return 'cafe'
  if (/맛집|식당|음식|메뉴/u.test(name)) return 'food'
  return 'beauty'
}
