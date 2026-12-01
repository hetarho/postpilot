import type { TextChoice } from './types'

/** The words the AI is asked to write for a text choice: the (edited) title, the owner's own
 *  words, or nothing. Surrounding spaces never count as words. */
export function overlayText(choice: TextChoice, words: { title: string; custom: string }): string {
  if (choice === 'none') return ''
  return (choice === 'title' ? words.title : words.custom).trim()
}
