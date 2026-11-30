/** The app's own check of a public copy before it goes out: shapes only — a phone number, an
 *  address, a link — found by pattern, with no AI. A shop's name and anything personal are the
 *  owner's to read and decide. */
export type PublicMarkKind = 'phone' | 'address' | 'link'

export interface PublicMark {
  kind: PublicMarkKind
  text: string
}

const PATTERNS: Record<PublicMarkKind, RegExp> = {
  phone: /(?:\+82[-\s]?)?0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g,
  address: /[가-힣A-Za-z0-9]+(?:로|길)\s?\d+(?:-\d+)?(?:\s?\d+층)?/g,
  link: /(?:https?:\/\/|www\.)[^\s]+|(?:[\w-]+\.)+(?:com|net|kr|me)(?:\/[^\s]*)?/g,
}

/** Every mark in the text, in the order of the kinds, each once. */
export function findPublicMarks(text: string): PublicMark[] {
  const marks: PublicMark[] = []
  for (const kind of Object.keys(PATTERNS) as PublicMarkKind[])
    for (const match of text.matchAll(PATTERNS[kind]))
      if (!marks.some((mark) => mark.text === match[0])) marks.push({ kind, text: match[0] })
  return marks
}

/** The text with the given marks taken out, and the spaces they leave tidied. */
export function removeMarks(text: string, marks: readonly PublicMark[]): string {
  let result = text
  for (const mark of marks) result = result.split(mark.text).join('')
  return result
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,])/g, '$1')
    .trim()
}
