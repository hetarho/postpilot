import type {
  AskChoice,
  MarketLedger,
  MarketPart,
  PhotoChoice,
  PhraseChoice,
  ReceivedTemplate,
} from './types'

/** The seller's share of a sale and the platform's, in credits: 70 / 30. */
export const SELLER_SHARE = 0.7
export function sellerCredits(price: number): number {
  return Math.round(price * SELLER_SHARE)
}
/** Prices step by 10 credits. */
export const PRICE_STEP = 10
export function roundPrice(value: number): number {
  return Math.max(PRICE_STEP, Math.round(value / PRICE_STEP) * PRICE_STEP)
}

/** The balance after what the market moved: the account's own, plus what sales brought, less what
 *  this session spent on the shelf. */
export function netCredits(base: number, ledger: MarketLedger): number {
  const earned = ledger.earned.reduce((sum, line) => sum + line.credits, 0)
  const spent = ledger.spent.reduce((sum, line) => sum + line.credits, 0)
  return base + earned - spent
}
export function earnedCredits(ledger: MarketLedger): number {
  return ledger.earned.reduce((sum, line) => sum + line.credits, 0)
}

function walk(parts: readonly MarketPart[], visit: (part: MarketPart) => void) {
  for (const part of parts) {
    visit(part)
    if (part.kind === 'repeat') walk(part.parts, visit)
  }
}

/** The places to decide, the questions and the photo places of a shelved template, each as the
 *  owner starts deciding it: undecided, kept as it was. */
export function startingChoices(parts: readonly MarketPart[]) {
  const phrases: PhraseChoice[] = []
  const asks: AskChoice[] = []
  const photos: PhotoChoice[] = []
  walk(parts, (part) => {
    if (part.kind === 'phrase')
      phrases.push({
        slot: part.slot,
        before: part.before,
        repeat: !!part.repeat,
        mode: '',
        text: '',
      })
    if (part.kind === 'ask')
      asks.push({ label: part.label, prompt: part.prompt, required: !!part.required, keep: true })
    if (part.kind === 'photo') photos.push({ index: photos.length, count: part.count, keep: true })
  })
  return { phrases, asks, photos }
}

/** Whether a place has been decided: dropped, or given words that are not blank. */
export function phraseDecided(choice: PhraseChoice): boolean {
  return choice.mode === 'drop' || (choice.mode === 'own' && choice.text.trim().length > 0)
}

/** The structure as template grammar. `phrase` turns a phrase place into its line — the stand-in
 *  a public copy shows, or the owner's own words — or drops it with null; `encode` escapes text
 *  the way the template grammar reads it back. */
export function partsToBody(
  parts: readonly MarketPart[],
  {
    phrase,
    encode,
    ask = (part) => part,
    photo = (_index, count) => count,
  }: {
    phrase: (part: Extract<MarketPart, { kind: 'phrase' }>) => string | null
    encode: (text: string) => string
    ask?: (
      part: Extract<MarketPart, { kind: 'ask' }>,
      index: number,
    ) => { label: string; prompt: string } | null
    photo?: (index: number, count: number) => number | null
  },
): string {
  let photoIndex = 0
  let askIndex = 0
  const lines = (list: readonly MarketPart[]): string[] =>
    list.flatMap((part): string[] => {
      switch (part.kind) {
        case 'role':
          return [`<write>${encode(part.text)}</write>`]
        case 'phrase': {
          const line = phrase(part)
          return line === null ? [] : [encode(line)]
        }
        case 'photo': {
          const count = photo(photoIndex++, part.count)
          if (count === null) return []
          return [count > 1 ? `<slot kind="photo" count="${count}"/>` : '<slot kind="photo"/>']
        }
        case 'ask': {
          const kept = ask(part, askIndex++)
          if (!kept) return []
          const required = part.required ? ' required="true"' : ''
          return [`<ask label="${encode(kept.label)}"${required}>${encode(kept.prompt)}</ask>`]
        }
        case 'repeat': {
          const inner = lines(part.parts)
          return inner.length > 0 ? ['<repeat each="photo">', ...inner, '</repeat>'] : []
        }
      }
    })
  return lines(parts).join('\n')
}

/** The body a received template becomes once the owner has decided every place. */
export function adoptedBody(copy: ReceivedTemplate, encode: (text: string) => string): string {
  return partsToBody(copy.parts, {
    encode,
    phrase: (part) => {
      const choice = copy.phrases.find((each) => each.slot === part.slot)
      return choice?.mode === 'own' && choice.text.trim() ? choice.text.trim() : null
    },
    // Questions are matched by their place, not their name: the owner may have renamed one.
    ask: (part, index) => {
      const choice = copy.asks[index]
      return choice?.keep === false
        ? null
        : { label: choice?.label.trim() || part.label, prompt: part.prompt }
    },
    photo: (index, count) => {
      const choice = copy.photos.find((each) => each.index === index)
      return choice?.keep === false ? null : (choice?.count ?? count)
    },
  })
}

/** A span of public text that LOOKS like a place, a number or an address. Found by its form alone
 *  — no model reads it — so the owner decides each one. */
export interface Flag {
  id: string
  kind: 'address' | 'phone' | 'link'
  text: string
}

const PATTERNS: readonly [Flag['kind'], RegExp][] = [
  ['phone', /0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}/gu],
  ['link', /(?:https?:\/\/|www\.)[^\s]+/gu],
  // A road address (…로 12, …길 3-1) with the district before it when there is one.
  ['address', /(?:[가-힣]+(?:시|군|구|읍|면|동)\s)*[가-힣○0-9]+(?:로|길)\s?\d+(?:-\d+)?/gu],
]

export function findFlags(text: string): Flag[] {
  const found: Flag[] = []
  for (const [kind, pattern] of PATTERNS)
    for (const match of text.matchAll(pattern))
      found.push({ id: `${kind}:${match[0]}`, kind, text: match[0] })
  return found
}

/** The text with the spans the owner chose to remove taken out. */
export function withoutFlags(text: string, removed: readonly Flag[]): string {
  return removed
    .reduce((rest, flag) => rest.replaceAll(flag.text, ''), text)
    .replace(/\s{2,}/gu, ' ')
    .trim()
}
