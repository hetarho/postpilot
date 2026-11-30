import i18next from 'i18next'
import type { StructurePart } from './structure'

const photoWord = () => i18next.t('market.part.photo', { ns: 'thumbnails' })

/** What a repeat is named by: the first topic it writes, else its photos. */
function repeatTopic(parts: readonly StructurePart[]): string {
  for (const part of parts) if (part.kind === 'write') return part.topic
  return photoWord()
}

function word(part: StructurePart): string {
  switch (part.kind) {
    case 'photo':
      return photoWord()
    case 'blank':
      return i18next.t('market.part.blank', { ns: 'thumbnails' })
    case 'write':
      return part.topic
    case 'ask':
      return i18next.t('market.part.askShort', { ns: 'thumbnails', label: part.label })
    case 'repeat':
      return i18next.t('market.part.repeat', { ns: 'thumbnails', topic: repeatTopic(part.parts) })
  }
}

/** `사진 · 빈 문구 · 메뉴 소개 반복 · 총평 별점 질문`: a structure in one line, a run of one kind of
 *  place said once. */
export function structureSummary(parts: readonly StructurePart[], limit = 4): string {
  const words: string[] = []
  for (const part of parts) {
    const next = word(part)
    if (words.at(-1) !== next) words.push(next)
  }
  return words.length > limit ? `${words.slice(0, limit).join(' · ')} …` : words.join(' · ')
}
