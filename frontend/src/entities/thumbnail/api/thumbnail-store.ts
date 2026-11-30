import { useMemo, useSyncExternalStore } from 'react'
import { startingCover } from '../model/cover'
import { accountOf, nextThumbnailId, thumbnailStore, writeAccount } from '../model/store'
import type { CoverCondition, CoverDraft, PostCover, ThumbnailStyle } from '../model/types'

function useAccount(ownerId: string) {
  return accountOf(useSyncExternalStore(thumbnailStore.subscribe, thumbnailStore.get), ownerId)
}

/** The account's 썸네일 스타일, the ones received from the market and not yet made its own among
 *  them; `ready` are the ones a cover can use. */
export function useThumbnailStyles(ownerId: string) {
  const { styles } = useAccount(ownerId)
  return { styles, ready: useMemo(() => styles.filter((style) => style.ready), [styles]) }
}

export function useThumbnailStyle(ownerId: string, id: string): ThumbnailStyle | undefined {
  return useAccount(ownerId).styles.find((style) => style.id === id)
}

/** Saves a style: a new one is added, an existing one replaced. A received style saved under the
 *  owner's own name becomes theirs and usable. Returns the saved style. */
export function saveThumbnailStyle(
  ownerId: string,
  style: Omit<ThumbnailStyle, 'id'> & { id?: string },
) {
  const saved: ThumbnailStyle = { ...style, id: style.id || nextThumbnailId('style') }
  writeAccount(ownerId, ({ styles }) => ({
    styles: styles.some((each) => each.id === saved.id)
      ? styles.map((each) => (each.id === saved.id ? saved : each))
      : [...styles, saved],
  }))
  return saved
}

/** Adds a copy of a style received from the market: usable only once the owner saves it. */
export function addReceivedStyle(
  ownerId: string,
  style: Omit<ThumbnailStyle, 'id' | 'origin' | 'ready'>,
) {
  return saveThumbnailStyle(ownerId, { ...style, origin: 'market', ready: false })
}

/** A post's 대표 이미지, filled from the post's facts where nothing has been chosen yet. */
export function usePostCover(
  ownerId: string,
  slug: string,
  facts: { firstPhoto: string; templateId?: string },
): PostCover {
  const account = useAccount(ownerId)
  const stored = account.covers[slug]
  return useMemo(
    () => startingCover(slug, stored, { ...facts, styles: account.styles }),
    // `facts` is read by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, stored, account.styles, facts.firstPhoto, facts.templateId],
  )
}

/** The cover's changes, each written at once — there is nothing to save separately. */
export function coverActions(ownerId: string, cover: PostCover) {
  const write = (next: PostCover) =>
    writeAccount(ownerId, ({ covers }) => ({ covers: { ...covers, [next.slug]: next } }))
  return {
    setDraft: (draft: CoverDraft) => write({ ...cover, draft }),
    setConditions: (conditions: CoverCondition[]) => write({ ...cover, conditions }),
    addCondition: (text: string) =>
      write({
        ...cover,
        conditions: [
          ...cover.conditions,
          { id: nextThumbnailId('condition'), text: text.trim(), checked: false },
        ],
      }),
    /** Makes the draft the 대표 이미지 ⑤ hands over; a new picture is not yet saved anywhere. */
    confirm: () =>
      write({ ...cover, confirmed: { ...cover.draft }, saved: false, setOnNaver: false }),
    markSaved: () => write({ ...cover, saved: true }),
    setOnNaver: (value: boolean) => write({ ...cover, setOnNaver: value }),
  }
}

/** Puts a style on a post's draft cover, as the style made from its sheet is. */
export function putStyleOnCover(ownerId: string, slug: string, styleId: string) {
  writeAccount(ownerId, ({ covers }) => {
    const cover: PostCover = covers[slug] ?? {
      slug,
      draft: {
        photo: '',
        offsetX: 0,
        offsetY: 0,
        zoom: 1,
        styleId,
        textMode: 'title',
        ownText: '',
      },
      conditions: [],
      saved: false,
      setOnNaver: false,
    }
    return { covers: { ...covers, [slug]: { ...cover, draft: { ...cover.draft, styleId } } } }
  })
}

/** The cover sheet to open again when the owner comes back to this post. */
export function requestCoverReopen(slug: string) {
  thumbnailStore.set((state) => ({ ...state, reopen: slug }))
}

/** Whether the sheet for `slug` was asked to open again. */
export function coverReopenRequested(slug: string): boolean {
  return thumbnailStore.get().reopen === slug
}

/** Drops the request once the sheet has opened on it. */
export function clearCoverReopen(slug: string) {
  if (thumbnailStore.get().reopen === slug)
    thumbnailStore.set((state) => ({ ...state, reopen: '' }))
}
