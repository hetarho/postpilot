import {
  ThumbnailWords,
  type PostThumbnail as ProtoPostThumbnail,
  type ThumbnailPhoto as ProtoThumbnailPhoto,
  type ThumbnailTemplate as ProtoThumbnailTemplate,
} from '@/shared/api'
import type { PostThumbnail, TextChoice, ThumbnailPhoto, ThumbnailTemplate } from '../model/types'

/** The wire's word choice and the screens' text choice are one closed pair; an unspecified choice
 *  is a template that does not say, which starts on 제목 like a new one. */
export function textChoiceOf(words: ThumbnailWords): TextChoice {
  if (words === ThumbnailWords.CUSTOM) return 'custom'
  if (words === ThumbnailWords.NONE) return 'none'
  return 'title'
}

export function wordsOf(choice: TextChoice): ThumbnailWords {
  if (choice === 'custom') return ThumbnailWords.CUSTOM
  if (choice === 'none') return ThumbnailWords.NONE
  return ThumbnailWords.TITLE
}

export function toThumbnailTemplate(wire: ProtoThumbnailTemplate): ThumbnailTemplate {
  return {
    id: wire.id,
    name: wire.name,
    request: wire.request,
    text: textChoiceOf(wire.words),
    customWords: wire.customWords,
    examples: wire.examples.map((example) => ({
      id: example.id,
      photo: example.id,
      before: example.beforeUrl,
      after: example.afterUrl,
      ...(example.words ? { text: example.words } : {}),
    })),
    origin: 'own',
    updatedAt: wire.updatedAt,
  }
}

export function toThumbnailPhoto(wire: ProtoThumbnailPhoto): ThumbnailPhoto {
  return {
    key: wire.id,
    filename: wire.filename,
    url: wire.viewUrl,
    width: wire.width,
    height: wire.height,
  }
}

export function toPostThumbnail(wire: ProtoPostThumbnail): PostThumbnail {
  return {
    slug: wire.postSlug,
    image: wire.viewUrl,
    words: wire.words,
    templateId: wire.templateId,
    templateName: wire.templateName,
    confirmedAt: wire.confirmedAt,
  }
}
