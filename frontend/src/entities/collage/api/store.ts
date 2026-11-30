import { useSyncExternalStore } from 'react'
import { SEED_COVERS, SEED_TEMPLATES } from '../model/seed'
import { pickStructure } from '../model/structure'
import type { CollageTemplate, PostCover } from '../model/types'

/** The account's collage templates, its posts' covers and its 구분 장식 runs. No RPC carries
 *  them yet, so they live in this tab's memory: kept across screens, reset by a reload. */
interface CollageState {
  templates: readonly CollageTemplate[]
  covers: Readonly<Record<string, PostCover>>
  /** The model 구분 장식 is drawn with, by ref key. */
  decorModel: string
  /** Credits this session's 구분 장식 runs have used. */
  decorSpent: number
}

/** An account opened as empty (`?mock=empty`) starts with none. */
function emptyAccount(): boolean {
  return (
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mock') === 'empty'
  )
}

function initial(): CollageState {
  const empty = emptyAccount()
  return {
    templates: empty ? [] : SEED_TEMPLATES.map((template) => ({ ...template })),
    covers: empty ? {} : Object.fromEntries(SEED_COVERS.map((cover) => [cover.slug, cover])),
    decorModel: 'openrouter/google/gemini-2.5-flash-image',
    decorSpent: 0,
  }
}

let state = initial()
const listeners = new Set<() => void>()
function update(change: (current: CollageState) => CollageState) {
  state = change(state)
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function useCollageState<T>(select: (current: CollageState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  )
}

export function useCollageTemplates(): readonly CollageTemplate[] {
  return useCollageState((current) => current.templates)
}

export function useCollageTemplate(id: string | undefined): CollageTemplate | undefined {
  return useCollageState((current) => current.templates.find((template) => template.id === id))
}

let nextTemplate = 0
/** Saves a template, new when it has no id yet; returns its id. */
export function saveCollageTemplate(
  template: Omit<CollageTemplate, 'id'> & { id?: string },
): string {
  const id = template.id || `collage-${Date.now().toString(36)}-${(nextTemplate += 1)}`
  const saved: CollageTemplate = {
    ...pickStructure(template),
    id,
    name: template.name.trim(),
    purpose: template.purpose.trim(),
    origin: template.origin,
    sharedAs: template.sharedAs,
  }
  update((current) => ({
    ...current,
    templates: current.templates.some((each) => each.id === id)
      ? current.templates.map((each) => (each.id === id ? saved : each))
      : [saved, ...current.templates],
  }))
  return id
}

export function deleteCollageTemplate(id: string) {
  update((current) => ({
    ...current,
    templates: current.templates.filter((template) => template.id !== id),
  }))
}

/** Records the market item a template was shared as. */
export function markCollageShared(id: string, itemId: string) {
  update((current) => ({
    ...current,
    templates: current.templates.map((template) =>
      template.id === id ? { ...template, sharedAs: itemId } : template,
    ),
  }))
}

export function usePostCover(slug: string | undefined): PostCover | undefined {
  return useCollageState((current) => (slug ? current.covers[slug] : undefined))
}

/** The covers that follow one of `templateIds`, for a market item's 써 본 계정 check. */
export function useCoversOf(templateIds: readonly string[]): readonly PostCover[] {
  const covers = useCollageState((current) => current.covers)
  return Object.values(covers).filter((cover) => templateIds.includes(cover.templateId))
}

export function savePostCover(cover: PostCover) {
  update((current) => ({ ...current, covers: { ...current.covers, [cover.slug]: cover } }))
}

export function useDecorModel(): string {
  return useCollageState((current) => current.decorModel)
}

export function chooseDecorModel(key: string) {
  update((current) => ({ ...current, decorModel: key }))
}

export function useDecorSpent(): number {
  return useCollageState((current) => current.decorSpent)
}

export function recordDecorRun(credits: number) {
  update((current) => ({ ...current, decorSpent: current.decorSpent + credits }))
}
