import { LIFECYCLE_STATIONS } from '@/shared/config'
import {
  laterStep as later,
  rememberStep as remember,
  rememberedStep as remembered,
} from '@/shared/lib'
import type { EditorStep } from './steps'

/** The step the owner last had a post on, kept on this browser. The opening step is read from
 *  what the server holds (POST-44), and a post with nothing to observe moves on to 관찰 without
 *  any run: without this it reopened on the first questions it had already been through. */
const key = (ownerId: string, slug: string) => `postpilot:editor-step:${ownerId}:${slug}`

export function rememberedStep(ownerId: string, slug: string | undefined): EditorStep | undefined {
  if (!ownerId || !slug) return undefined
  return remembered(key(ownerId, slug), LIFECYCLE_STATIONS)
}

export function rememberStep(ownerId: string, slug: string, step: EditorStep): void {
  remember(key(ownerId, slug), step)
}

/** The later of two steps in the lifecycle's order. */
export function laterStep(a: EditorStep, b: EditorStep | undefined): EditorStep {
  return later(LIFECYCLE_STATIONS, a, b)
}
