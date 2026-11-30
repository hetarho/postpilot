import { useSyncExternalStore } from 'react'
import type { CoverPhoto, CoverRatio, FollowKey } from '@/entities/cover'

/** What the studio holds between its screens: kept while the owner goes to the result and back,
 *  so 장식만 다시 or a changed title never starts the setup over. */
export interface StudioDraft {
  postSlug?: string
  frameId?: string
  photo?: CoverPhoto
  title: string
  /** The owner typed the title; a newly linked post no longer replaces it. */
  titleEdited: boolean
  ratio: CoverRatio
  follow: FollowKey[]
  avoid: string
  count: 1 | 2
}

const EMPTY: StudioDraft = {
  title: '',
  titleEdited: false,
  ratio: '4:3',
  follow: ['color', 'ornament'],
  avoid: '장식을 과하게 하지 않기',
  count: 2,
}

let draft: StudioDraft = EMPTY
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useStudioDraft() {
  const current = useSyncExternalStore(
    subscribe,
    () => draft,
    () => draft,
  )
  return {
    draft: current,
    change: (patch: Partial<StudioDraft>) => {
      draft = { ...draft, ...patch }
      for (const listener of listeners) listener()
    },
  }
}
