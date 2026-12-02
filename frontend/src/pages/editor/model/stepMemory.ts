import { LIFECYCLE_STATIONS } from '@/shared/config'
import type { EditorStep } from './steps'

/** The step the owner last had a post on, kept on this browser. The opening step is read from
 *  what the server holds (POST-44), and a post with nothing to observe moves on to 관찰 without
 *  any run: without this it reopened on the first questions it had already been through. */
const key = (ownerId: string, slug: string) => `postpilot:editor-step:${ownerId}:${slug}`

export function rememberedStep(ownerId: string, slug: string | undefined): EditorStep | undefined {
  if (!ownerId || !slug) return undefined
  try {
    const value = window.localStorage.getItem(key(ownerId, slug))
    return LIFECYCLE_STATIONS.find((station) => station === value)
  } catch {
    return undefined
  }
}

export function rememberStep(ownerId: string, slug: string, step: EditorStep): void {
  try {
    window.localStorage.setItem(key(ownerId, slug), step)
  } catch {
    // A browser that refuses storage reopens on the saved facts alone.
  }
}

/** The later of two steps in the lifecycle's order. */
export function laterStep(a: EditorStep, b: EditorStep | undefined): EditorStep {
  if (!b) return a
  return LIFECYCLE_STATIONS.indexOf(b) > LIFECYCLE_STATIONS.indexOf(a) ? b : a
}
