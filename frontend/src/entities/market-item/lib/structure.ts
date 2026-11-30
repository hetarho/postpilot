import {
  TEMPLATE_PARSE_OPTIONS,
  parse,
  type TemplateNode,
} from '@/entities/template/@x/market-item'
import { BLANK_TEXT } from '../model/types'

export type StructurePart =
  | { kind: 'photo'; count: number }
  | { kind: 'blank' }
  | { kind: 'write'; topic: string }
  | { kind: 'ask'; label: string }
  | { kind: 'repeat'; parts: StructurePart[] }

function partsOf(nodes: readonly TemplateNode[]): StructurePart[] {
  const parts: StructurePart[] = []
  for (const node of nodes) {
    if (node.kind === 'slot' && node.slotKind === 'photo')
      parts.push({ kind: 'photo', count: node.count || 1 })
    else if (node.kind === 'write') parts.push({ kind: 'write', topic: (node.text ?? '').trim() })
    else if (node.kind === 'ask') parts.push({ kind: 'ask', label: node.label ?? '' })
    else if (node.kind === 'repeat')
      parts.push({ kind: 'repeat', parts: partsOf(node.children ?? []) })
    else if (node.kind === 'literal' && node.source.includes(BLANK_TEXT))
      for (const line of node.source.split('\n'))
        if (line.trim() === BLANK_TEXT) parts.push({ kind: 'blank' })
  }
  return parts
}

/** A public structure's places in order, read with the app's own template grammar. */
export function structureParts(body: string): StructurePart[] {
  const parsed = parse(body, TEMPLATE_PARSE_OPTIONS)
  return parsed.ok ? partsOf(parsed.nodes) : []
}

/** How many places a structure has, a repeat's own places counted once. */
export function placeCount(parts: readonly StructurePart[]): number {
  return parts.reduce((sum, part) => sum + (part.kind === 'repeat' ? placeCount(part.parts) : 1), 0)
}

export function blankCount(parts: readonly StructurePart[]): number {
  return parts.reduce(
    (sum, part) =>
      sum + (part.kind === 'blank' ? 1 : part.kind === 'repeat' ? blankCount(part.parts) : 0),
    0,
  )
}
