import { BLANK_TEXT } from '@/entities/market-item'

/** A public body with its blank places filled in order: a written one becomes the owner's own
 *  fixed text, an empty one leaves the place out. */
export function fillBlanks(body: string, texts: readonly string[]): string {
  let index = 0
  return body
    .split('\n')
    .flatMap((line) => {
      if (line.trim() !== BLANK_TEXT) return [line]
      const text = (texts[index++] ?? '').trim()
      return text ? [text] : []
    })
    .join('\n')
}
