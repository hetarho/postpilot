import { BLANK_TEXT } from '@/entities/market-item'

/** The tags a public copy keeps, in a line of template text; everything else on the line is the
 *  owner's own fixed text. */
const TAG =
  /<write>[\s\S]*?<\/write>|<ask\b[^>]*>[\s\S]*?<\/ask>|<slot\b[^>]*\/>|<repeat\b[^>]*>|<\/repeat>/g
const WRITE = /<write>([\s\S]*?)<\/write>/g

/** The topic a removed one is replaced with: the place stays, its subject goes. */
export const OPEN_TOPIC = '자유 주제'
/** What a removed address, number or link becomes. */
export const MASK = '○○'

export type FindingKind = 'address' | 'phone' | 'link'
export interface Finding {
  key: string
  kind: FindingKind
  text: string
}

const PATTERNS: readonly [FindingKind, RegExp][] = [
  ['address', /[가-힣A-Za-z0-9○]+(?:로|길)\s?\d+(?:-\d+)?(?:번지)?/g],
  ['phone', /\b0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b/g],
  ['link', /https?:\/\/[^\s<>"]+|www\.[^\s<>"]+|\b[a-z0-9-]+\.(?:com|net|kr|co\.kr|me|io)\b/gi],
]

/** Address-, phone- and link-shaped text in what a public copy would keep. Shape only: no AI, no
 *  lookup — a shop's name or a personal remark is the owner's own reading. */
export function findPrivateShapes(texts: readonly string[]): Finding[] {
  const found = new Map<string, Finding>()
  for (const text of texts)
    for (const [kind, pattern] of PATTERNS)
      for (const match of text.matchAll(pattern)) {
        const value = match[0].trim()
        if (value && !found.has(`${kind}:${value}`))
          found.set(`${kind}:${value}`, { key: `${kind}:${value}`, kind, text: value })
      }
  return [...found.values()]
}

/** Every topic an AI place writes about, in order, once each. */
export function topicsOf(...texts: string[]): string[] {
  const topics: string[] = []
  for (const text of texts)
    for (const match of text.matchAll(WRITE)) {
      const topic = match[1]!.trim()
      if (topic && !topics.includes(topic)) topics.push(topic)
    }
  return topics
}

/** One template text with its fixed text taken out: each line of it becomes a blank place in the
 *  body (and simply goes, in the title area), the places stay in order. */
function emptyArea(text: string, title: boolean): { text: string; fixed: number } {
  let fixed = 0
  const out: string[] = []
  for (const line of text.split('\n')) {
    const tags = line.match(TAG) ?? []
    const rest = line.replace(TAG, '').trim()
    if (rest) {
      fixed += 1
      if (!title) out.push(BLANK_TEXT)
    }
    if (tags.length) out.push(tags.join(''))
    else if (!rest && !title) out.push(line)
  }
  return { text: out.join(title ? '' : '\n'), fixed }
}

export interface PublicStructure {
  titleArea: string
  body: string
  /** Lines of fixed text — headings included — the copy leaves out. */
  fixed: number
}

/** A template's public copy: fixed text out, topics the owner chose to remove opened, and the
 *  address, number and link shapes they chose to remove masked. */
export function publicStructure(
  original: { titleArea: string; body: string },
  removedTopics: ReadonlySet<string>,
  removedFindings: readonly Finding[],
): PublicStructure {
  const title = emptyArea(original.titleArea, true)
  const body = emptyArea(original.body, false)
  const edit = (text: string) => {
    let next = text.replace(WRITE, (whole, topic: string) =>
      removedTopics.has(topic.trim()) ? `<write>${OPEN_TOPIC}</write>` : whole,
    )
    for (const finding of removedFindings) next = next.split(finding.text).join(MASK)
    return next
  }
  return { titleArea: edit(title.text), body: edit(body.text), fixed: title.fixed + body.fixed }
}

/** The text a public copy keeps that a reader can see: topics, questions and the name. */
export function keptText(copy: { titleArea: string; body: string }, name: string): string[] {
  const asks = [
    ...`${copy.titleArea}\n${copy.body}`.matchAll(/<ask\b([^>]*)>([\s\S]*?)<\/ask>/g),
  ].map((match) => `${match[1]} ${match[2]}`)
  return [name, ...topicsOf(copy.titleArea, copy.body), ...asks]
}
