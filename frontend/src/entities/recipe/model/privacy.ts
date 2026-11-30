/** What the app marks in a 공개본 before it is published: text SHAPED like an address, a phone
 *  number or a link. It reads shapes only — no AI looks at the text — so a shop's name or a
 *  personal remark is the owner's to catch, reading it themselves. */
export type PrivacyMarkKind = 'address' | 'phone' | 'link'

export interface PrivacyMark {
  kind: PrivacyMarkKind
  text: string
}

const PATTERNS: readonly [PrivacyMarkKind, RegExp][] = [
  ['link', /(https?:\/\/\S+|www\.\S+|\b[\w-]+\.(?:com|net|kr|co\.kr|io|me)\b\S*)/gi],
  ['phone', /(0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4})/g],
  [
    'address',
    /([가-힣]+(?:로|길)\s?\d+(?:-\d+)?(?:번길)?|[가-힣]+(?:동|읍|면)\s?\d+(?:-\d+)?번지?)/g,
  ],
]

export function privacyMarks(...texts: readonly string[]): PrivacyMark[] {
  const marks: PrivacyMark[] = []
  for (const text of texts)
    for (const [kind, pattern] of PATTERNS)
      for (const match of text.matchAll(pattern)) marks.push({ kind, text: match[0] })
  return marks
}
