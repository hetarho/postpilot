import { TEMPLATE_PARSE_OPTIONS, parse, type TemplateNode } from '@/entities/template'
import { findPublicMarks, removeMarks, type PublicMark } from '@/entities/market'

/** A template's fixed phrases: the lines the post would carry word for word. They are personal
 *  far more often than the structure is, so the public copy leaves every one of them blank. */
export function fixedPhraseCount(body: string): number {
  const result = parse(body, TEMPLATE_PARSE_OPTIONS)
  if (!result.ok) return 0
  const count = (nodes: readonly TemplateNode[]): number =>
    nodes.reduce(
      (sum, node) =>
        sum +
        (node.kind === 'literal' && (node.text ?? '').trim() ? 1 : 0) +
        (node.children ? count(node.children) : 0),
      0,
    )
  return count(result.nodes)
}

/** The body with its fixed phrases left blank: a line that holds no tag is a phrase. */
export function blankFixedPhrases(body: string): string {
  return body
    .split('\n')
    .map((line) => (line.includes('<') ? line : ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** How many places a template asks to be filled: each 쓸 자리, 사진 자리 and 질문. */
export function slotCount(body: string): number {
  const result = parse(body, TEMPLATE_PARSE_OPTIONS)
  if (!result.ok) return 0
  const count = (nodes: readonly TemplateNode[]): number =>
    nodes.reduce(
      (sum, node) =>
        sum +
        (node.kind === 'write' || node.kind === 'slot' || node.kind === 'ask' ? 1 : 0) +
        (node.children ? count(node.children) : 0),
      0,
    )
  return count(result.nodes)
}

export interface PublicTexts {
  memo: string
  intro: string
  description: string
  body: string
}

/** The marks the app found in what would go public, each once. */
export function publicMarks(texts: PublicTexts): PublicMark[] {
  return findPublicMarks(
    [texts.intro, texts.memo, texts.description, blankFixedPhrases(texts.body)].join('\n'),
  )
}

/** The texts as they go public: fixed phrases blank, and the marks the owner chose to remove
 *  taken out. */
export function publicTexts(texts: PublicTexts, removed: readonly PublicMark[]): PublicTexts {
  return {
    memo: removeMarks(texts.memo, removed),
    intro: removeMarks(texts.intro, removed),
    description: removeMarks(texts.description, removed),
    body: blankFixedPhrases(texts.body)
      .split('\n')
      .map((line) =>
        removed.some((mark) => line.includes(mark.text)) ? removeMarks(line, removed) : line,
      )
      .join('\n'),
  }
}
