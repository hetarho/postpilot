import type { CoverDraft, PostCover, ThumbnailStyle } from './types'

/** The style a post's cover starts on: the one its template names as its default, else the first
 *  ready style, else none. */
export function startingStyle(
  styles: readonly ThumbnailStyle[],
  templateId: string | undefined,
): ThumbnailStyle | undefined {
  const ready = styles.filter((style) => style.ready)
  return (
    (templateId ? ready.find((style) => style.defaultTemplateId === templateId) : undefined) ??
    ready[0]
  )
}

/** A post's cover before anything was chosen: the body's first photo with the title on it, in the
 *  style its template starts on. Missing pieces of a stored cover are filled the same way. */
export function startingCover(
  slug: string,
  stored: PostCover | undefined,
  facts: { firstPhoto: string; styles: readonly ThumbnailStyle[]; templateId?: string },
): PostCover {
  const style = startingStyle(facts.styles, facts.templateId)
  const base: CoverDraft = {
    photo: facts.firstPhoto,
    offsetX: 0,
    offsetY: 0,
    zoom: 1,
    styleId: style?.id ?? '',
    textMode: 'title',
    ownText: '',
  }
  if (!stored) return { slug, draft: base, conditions: [], saved: false, setOnNaver: false }
  const draft = {
    ...stored.draft,
    photo: stored.draft.photo || base.photo,
    styleId: facts.styles.some((each) => each.id === stored.draft.styleId && each.ready)
      ? stored.draft.styleId
      : base.styleId,
  }
  return { ...stored, draft }
}
