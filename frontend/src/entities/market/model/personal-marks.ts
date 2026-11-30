/** What the app itself marks in a public copy before it is shared: text SHAPED like an address,
 *  a phone number or a link. Pattern matching only — no AI reads the copy, and a shop's name or a
 *  personal remark is the owner's to find by reading it. */
export type PersonalMarkKind = 'address' | 'phone' | 'link'

export interface PersonalMark {
  kind: PersonalMarkKind
  text: string
}

const PATTERNS: readonly [PersonalMarkKind, RegExp][] = [
  ['link', /(?:https?:\/\/|www\.)[^\s)]+|\b[a-z0-9-]+\.(?:com|net|kr|io|me)(?:\/[^\s)]*)?/giu],
  ['phone', /\b0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}\b/gu],
  ['address', /[가-힣0-9]+(?:로|길|동|리|읍|면|가)\s?\d+(?:[-–]\d+)?(?:\s?(?:번지|호|층))?/gu],
]

export function personalMarks(text: string): PersonalMark[] {
  const marks: PersonalMark[] = []
  let rest = text
  for (const [kind, pattern] of PATTERNS) {
    for (const match of rest.matchAll(pattern)) {
      marks.push({ kind, text: match[0] })
    }
    rest = rest.replace(pattern, ' ')
  }
  return marks
}
