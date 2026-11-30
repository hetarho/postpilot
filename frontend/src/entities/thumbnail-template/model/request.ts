import type { TextChoice } from './types'

/** The words the AI is asked to write for a text choice: the (edited) title, the owner's own
 *  words, or nothing. Surrounding spaces never count as words. */
export function overlayText(choice: TextChoice, words: { title: string; custom: string }): string {
  if (choice === 'none') return ''
  return (choice === 'title' ? words.title : words.custom).trim()
}

/** What the image AI receives beside the photo: the template's request, the words to write (or
 *  that it writes none) and the advertiser's conditions for this post. */
export function thumbnailPrompt({
  request,
  text,
  conditions = [],
}: {
  request: string
  text: string
  conditions?: readonly string[]
}): string {
  const lines = [request.trim()]
  lines.push(text ? `글자: “${text}”` : '글자는 넣지 마세요.')
  const asked = conditions.map((condition) => condition.trim()).filter(Boolean)
  if (asked.length > 0) lines.push(`광고주 조건: ${asked.join(' / ')}`)
  return lines.join('\n')
}
