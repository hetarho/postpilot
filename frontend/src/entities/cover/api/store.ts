import { useSyncExternalStore } from 'react'
import type { CoverArt, CoverSession, CoverSettlement, CoverStyle, PostCover } from '../model/types'

/** The covers, styles and runs of this prototype live in memory, in this browser tab. There is no
 *  service for them yet: the store answers the way one would, and a reload starts from the seed
 *  below again (or empty, when the page was opened with `?mock=empty`).
 *
 *  `spent` is what the cover runs have settled, which the balance shown beside the next run
 *  subtracts until a server settles them into the account itself. */
interface CoverState {
  styles: CoverStyle[]
  covers: Record<string, PostCover>
  sessions: Record<string, CoverSession>
  spent: number
  modelId: string
}

export const DEFAULT_COVER_MODEL = 'google/gemini-2.5-flash-image'

const art = (over: Partial<CoverArt> & Pick<CoverArt, 'seed'>): CoverArt => ({
  drawing: 'line',
  colors: ['apricot', 'charcoal'],
  texture: 'paper',
  textSpot: 'bottom',
  ratio: '4:3',
  simple: false,
  ...over,
})

const PAPER_LINE: CoverStyle = {
  id: 'style-paper-line',
  name: '종이와 선',
  drawing: 'line',
  colors: ['apricot', 'charcoal'],
  texture: 'paper',
  mood: '여백이 많고 선은 가늘게',
  textSpot: 'bottom',
  font: 'myeongjo',
  badgeSpot: 'bottom-right',
  ratio: '4:3',
  samples: [art({ seed: 7301 }), art({ seed: 7319, simple: true })],
  avoid: [],
  templateId: 'tmpl-product',
  recipeId: 'recipe-paper-line',
  updatedAt: '2026-11-24T09:00:00Z',
}

const COLOR_FIELD: CoverStyle = {
  id: 'style-color-field',
  name: '색면 무늬',
  drawing: 'flat',
  colors: ['mustard', 'navy', 'cream'],
  texture: 'none',
  mood: '큰 색면 두세 개와 잔무늬 하나',
  textSpot: 'top',
  font: 'gothic',
  badgeSpot: 'bottom-left',
  ratio: '1:1',
  samples: [
    art({
      drawing: 'flat',
      colors: ['mustard', 'navy', 'cream'],
      texture: 'none',
      textSpot: 'top',
      ratio: '1:1',
      seed: 4410,
    }),
  ],
  avoid: ['꽃'],
  templateId: 'tmpl-cafe',
  updatedAt: '2026-11-20T09:00:00Z',
}

/** 성수동 라테 한 잔 was given a cover while its title was still the 가제 '성수 라테 기록', so ⑤
 *  opens on a cover whose letters no longer say the title. */
const LATTE_COVER: PostCover = {
  slug: 'seongsu-latte',
  art: art({
    drawing: 'flat',
    colors: ['mustard', 'navy', 'cream'],
    texture: 'none',
    textSpot: 'top',
    ratio: '1:1',
    seed: 90210,
  }),
  text: { value: '성수 라테 기록', font: 'gothic', size: 0, x: 0, y: 0 },
  badgeSpot: 'bottom-left',
  styleId: COLOR_FIELD.id,
  finalSettlement: { maxCredits: 12, usedCredits: 9, returnedCredits: 3 },
  madeAt: '2026-11-27T05:00:00Z',
}

/** 제주 돌담집 has four drafts waiting, the second picked, so 초안 고르기 can be opened directly. */
const HOUSE_SESSION: CoverSession = {
  slug: 'jeju-house',
  styleId: PAPER_LINE.id,
  drawing: 'line',
  colors: ['apricot', 'charcoal'],
  texture: 'paper',
  textSpot: 'bottom',
  ratio: '4:3',
  subject: '돌담을 닮은 굵은 선 몇 개',
  drafts: [art({ seed: 511 }), art({ seed: 527 }), art({ seed: 541 }), art({ seed: 563 })],
  chosen: 1,
  draftsSettlement: { maxCredits: 8, usedCredits: 6, returnedCredits: 2 },
}

function empty(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('mock') === 'empty'
}

function seed(): CoverState {
  if (empty())
    return { styles: [], covers: {}, sessions: {}, spent: 0, modelId: DEFAULT_COVER_MODEL }
  return {
    styles: [PAPER_LINE, COLOR_FIELD],
    covers: { [LATTE_COVER.slug]: LATTE_COVER },
    sessions: { [HOUSE_SESSION.slug]: HOUSE_SESSION },
    spent: 0,
    modelId: DEFAULT_COVER_MODEL,
  }
}

let state: CoverState = seed()
const listeners = new Set<() => void>()

function update(change: (current: CoverState) => CoverState) {
  state = change(state)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function useCoverState<T>(select: (current: CoverState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  )
}

export function useCoverStyles(): CoverStyle[] {
  return useCoverState((current) => current.styles)
}

export function useCoverStyle(id: string | undefined): CoverStyle | undefined {
  return useCoverState((current) => current.styles.find((style) => style.id === id))
}

let nextStyle = 1

/** Saves a style, new when it has no id, and answers with its id. */
export function saveCoverStyle(
  style: Omit<CoverStyle, 'id' | 'updatedAt'> & { id?: string },
): string {
  const id = style.id || `style-${Date.now().toString(36)}-${nextStyle++}`
  const saved: CoverStyle = { ...style, id, updatedAt: new Date().toISOString() }
  update((current) => ({
    ...current,
    styles: current.styles.some((candidate) => candidate.id === id)
      ? current.styles.map((candidate) => (candidate.id === id ? saved : candidate))
      : [saved, ...current.styles],
  }))
  return id
}

export function deleteCoverStyle(id: string) {
  update((current) => ({
    ...current,
    styles: current.styles.filter((style) => style.id !== id),
  }))
}

export function usePostCover(slug: string): PostCover | undefined {
  return useCoverState((current) => current.covers[slug])
}

/** The cover made last, for 홈's thumbnail ring. */
export function useLatestCover(): PostCover | undefined {
  return useCoverState((current) => latest(current.covers))
}

function latest(covers: Record<string, PostCover>): PostCover | undefined {
  return Object.values(covers).sort((a, b) => b.madeAt.localeCompare(a.madeAt))[0]
}

/** Every cover drawn, newest first — the drawings a style may show as its examples. */
export function useAllCovers(): Record<string, PostCover> {
  return useCoverState((current) => current.covers)
}

export function savePostCover(cover: PostCover) {
  update((current) => ({ ...current, covers: { ...current.covers, [cover.slug]: cover } }))
}

export function updatePostCover(slug: string, change: (cover: PostCover) => PostCover) {
  update((current) => {
    const cover = current.covers[slug]
    return cover ? { ...current, covers: { ...current.covers, [slug]: change(cover) } } : current
  })
}

export function useCoverSession(slug: string): CoverSession | undefined {
  return useCoverState((current) => current.sessions[slug])
}

export function saveCoverSession(session: CoverSession) {
  update((current) => ({
    ...current,
    sessions: { ...current.sessions, [session.slug]: session },
  }))
}

/** Records what a run settled, so the next run's balance already leaves it out. */
export function settleCoverRun(settlement: CoverSettlement) {
  update((current) => ({ ...current, spent: current.spent + settlement.usedCredits }))
}

export function useCoverSpent(): number {
  return useCoverState((current) => current.spent)
}

export function useCoverModelId(): string {
  return useCoverState((current) => current.modelId)
}

export function setCoverModelId(modelId: string) {
  update((current) => ({ ...current, modelId }))
}
