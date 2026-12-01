import { useSyncExternalStore } from 'react'
import type { ImageCondition, PostThumbnail } from '../model/types'

/** The 대표 이미지 part of the old showcase store, kept only until the post's 대표 이미지 reads
 *  the server (T945): each post's confirmed image and the owner's image conditions live in this
 *  tab's memory and reset on reload. Templates, sample photos and runs no longer pass through
 *  here. */
interface State {
  thumbnails: Record<string, PostThumbnail>
  conditions: Record<string, ImageCondition[]>
}

let state: State = { thumbnails: {}, conditions: {} }
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  for (const listener of listeners) listener()
}

export const postThumbnailStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  snapshot: () => state,
  savePostThumbnail(thumbnail: PostThumbnail) {
    commit({ ...state, thumbnails: { ...state.thumbnails, [thumbnail.slug]: thumbnail } })
  },
  setConditions(slug: string, conditions: ImageCondition[]) {
    commit({ ...state, conditions: { ...state.conditions, [slug]: conditions } })
  },
}

function usePostThumbnailState() {
  return useSyncExternalStore(
    postThumbnailStore.subscribe,
    postThumbnailStore.snapshot,
    postThumbnailStore.snapshot,
  )
}

export function usePostThumbnail(slug: string): PostThumbnail | undefined {
  return usePostThumbnailState().thumbnails[slug]
}

const NO_CONDITIONS: readonly ImageCondition[] = []

/** The 대표 이미지 conditions the owner wrote down for one post's advertiser. */
export function useImageConditions(slug: string): readonly ImageCondition[] {
  return usePostThumbnailState().conditions[slug] ?? NO_CONDITIONS
}
