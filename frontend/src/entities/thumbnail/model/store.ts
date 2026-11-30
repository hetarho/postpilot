import { createMemoryStore } from '@/shared/api'
import { DEMO_COVERS, DEMO_OWNER } from '@/showcase/variant/thumbnail-marketplace'
import type { PostCover, ThumbnailStyle } from './types'

/** One account's 썸네일 스타일 and each of its posts' 대표 이미지. */
export interface ThumbnailAccount {
  styles: ThumbnailStyle[]
  covers: Record<string, PostCover>
}

/** Every account's thumbnails, kept for the session with no server half yet. */
export interface ThumbnailState {
  accounts: Record<string, ThumbnailAccount>
  /** The post whose cover sheet should open again on arrival — a style made from the sheet's
   *  `+ 새 스타일` returns the owner to the sheet it left. */
  reopen: string
}

/** The two styles every account starts with, so a first cover has a look to start on. */
export const STARTER_STYLES: ThumbnailStyle[] = [
  {
    id: 'style-white-band',
    name: '아래 흰 띠',
    ratio: 'square',
    overlay: true,
    place: 'bottom',
    font: 'gothic',
    band: 'white',
    defaultTemplateId: 'tmpl-stay',
    origin: 'mine',
    ready: true,
  },
  {
    id: 'style-center',
    name: '가운데',
    ratio: 'landscape',
    overlay: true,
    place: 'center',
    font: 'serif',
    band: 'none',
    defaultTemplateId: 'tmpl-cafe',
    origin: 'mine',
    ready: true,
  },
]

const STARTING_ACCOUNT: ThumbnailAccount = { styles: STARTER_STYLES, covers: {} }

export const thumbnailStore = createMemoryStore<ThumbnailState>({
  accounts: { [DEMO_OWNER]: { styles: STARTER_STYLES, covers: DEMO_COVERS } },
  reopen: '',
})

/** One account's thumbnails, the same object until it changes — `useSyncExternalStore`
 *  compares it. */
export function accountOf(state: ThumbnailState, ownerId: string): ThumbnailAccount {
  return state.accounts[ownerId] ?? STARTING_ACCOUNT
}

export function writeAccount(
  ownerId: string,
  change: (account: ThumbnailAccount) => Partial<ThumbnailAccount>,
) {
  thumbnailStore.set((state) => {
    const account = accountOf(state, ownerId)
    return {
      ...state,
      accounts: { ...state.accounts, [ownerId]: { ...account, ...change(account) } },
    }
  })
}

let counter = 0
/** A fresh id for something made this session. */
export function nextThumbnailId(prefix: string): string {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter}`
}
