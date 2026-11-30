import { drawDecoration, type DecorationRequest } from '../model/decoration-art'
import { canvasHeight } from '../model/geometry'
import {
  DEFAULT_LAYOUT,
  type FrameRatio,
  type ImageCondition,
  type PostThumbnail,
  type ThumbnailFrame,
} from '../model/types'

/** The showcase's stand-in for the server: frames, each post's 대표 이미지 and the owner's image
 *  conditions live in this tab's memory and reset on reload, like the scaffold's fake backend. No
 *  RPC carries them yet; the screens read them only through this slice's hooks, so swapping the
 *  store for a real service changes this directory alone. */

/** One image model the decoration stage may use, as the catalog would list it. */
export interface DecorationModel {
  providerId: string
  modelId: string
  label: string
  level: 'value' | 'balanced' | 'premium' | 'top'
  /** Credits one drawing holds at most. */
  creditsPerImage: number
}

export const DECORATION_MODELS: readonly DecorationModel[] = [
  {
    providerId: 'openrouter',
    modelId: 'google/gemini-2.5-flash-image',
    label: 'Gemini 2.5 Flash Image',
    level: 'value',
    creditsPerImage: 8,
  },
  {
    providerId: 'openrouter',
    modelId: 'black-forest-labs/flux-1-schnell',
    label: 'FLUX.1 schnell',
    level: 'value',
    creditsPerImage: 6,
  },
  {
    providerId: 'openrouter',
    modelId: 'google/imagen-4',
    label: 'Imagen 4',
    level: 'balanced',
    creditsPerImage: 12,
  },
  {
    providerId: 'openrouter',
    modelId: 'openai/gpt-image-1',
    label: 'GPT Image 1',
    level: 'premium',
    creditsPerImage: 18,
  },
]

const LIME_FEEL = '손그림 테두리, 종이 질감'

interface State {
  frames: ThumbnailFrame[]
  lastUsedFrameId?: string
  thumbnails: Record<string, PostThumbnail>
  conditions: Record<string, ImageCondition[]>
  decorationModelId: string
  /** Credits the decoration runs settled in this tab, taken off the balance the screens show. */
  spent: number
}

function seed(): State {
  return {
    frames: [
      {
        id: 'frame-lime',
        name: '연두 손그림',
        layout: { ...DEFAULT_LAYOUT, font: 'hand', margin: 'cream' },
        decoration: {
          art: drawDecoration(
            { feel: LIME_FEEL, colors: ['lime', 'sage'], kinds: ['border', 'corner'] },
            1000,
            1,
          ),
          feel: LIME_FEEL,
          colors: ['lime', 'sage'],
          kinds: ['border', 'corner'],
          modelLabel: 'Gemini 2.5 Flash Image',
        },
        templateId: 'tmpl-cafe',
        origin: 'own',
        updatedAt: '2026-11-24T04:00:00Z',
      },
      {
        id: 'frame-band',
        name: '아래 흰 띠',
        layout: { ...DEFAULT_LAYOUT, margin: 'white' },
        origin: 'own',
        updatedAt: '2026-11-20T09:00:00Z',
      },
    ],
    lastUsedFrameId: 'frame-band',
    thumbnails: {},
    conditions: {
      'seongsu-latte': [{ id: 'condition-drink', text: '음료가 크게 보이게', checked: false }],
    },
    decorationModelId: DECORATION_MODELS[0]!.modelId,
    spent: 0,
  }
}

let state: State = seed()
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  for (const listener of listeners) listener()
}

export const frameStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  snapshot: () => state,

  saveFrame(frame: ThumbnailFrame) {
    // One template starts on one frame: linking this one releases any other's link.
    const frames = state.frames
      .map((each) =>
        frame.templateId && each.id !== frame.id && each.templateId === frame.templateId
          ? { ...each, templateId: undefined }
          : each,
      )
      .filter((each) => each.id !== frame.id)
    const at = state.frames.findIndex((each) => each.id === frame.id)
    commit({
      ...state,
      frames: at < 0 ? [frame, ...frames] : [...frames.slice(0, at), frame, ...frames.slice(at)],
    })
  },
  deleteFrame(id: string) {
    commit({ ...state, frames: state.frames.filter((frame) => frame.id !== id) })
  },
  savePostThumbnail(thumbnail: PostThumbnail) {
    commit({
      ...state,
      lastUsedFrameId: thumbnail.frameId,
      thumbnails: { ...state.thumbnails, [thumbnail.slug]: thumbnail },
    })
  },
  setConditions(slug: string, conditions: ImageCondition[]) {
    commit({ ...state, conditions: { ...state.conditions, [slug]: conditions } })
  },
  selectDecorationModel(modelId: string) {
    commit({ ...state, decorationModelId: modelId })
  },
  spend(credits: number) {
    commit({ ...state, spent: state.spent + credits })
  },
}

/** What one decoration run asks and what it settles at. */
export interface DecorationRun {
  candidates: string[]
  maxCredits: number
  usedCredits: number
  returnedCredits: number
  modelLabel: string
}

export const DECORATION_DELAY_MS = 1600

/** The decoration model, faked: after a moment it returns `count` drawings for the request and
 *  settles below the ceiling it was approved at, as a real run that used less would. */
export async function runDecoration({
  request,
  count,
  ratio,
  model,
  round,
}: {
  request: DecorationRequest
  count: number
  ratio: FrameRatio
  model: DecorationModel
  /** Which press of 그리기 this is, so 다시 그리기 brings new candidates. */
  round: number
}): Promise<DecorationRun> {
  await new Promise((resolve) => setTimeout(resolve, DECORATION_DELAY_MS))
  const height = canvasHeight(ratio)
  const candidates = Array.from({ length: count }, (_, index) =>
    drawDecoration(request, height, round * 3 + index),
  )
  const maxCredits = model.creditsPerImage * count
  const returnedCredits = Math.min(maxCredits, 2 * count)
  const usedCredits = maxCredits - returnedCredits
  frameStore.spend(usedCredits)
  return { candidates, maxCredits, usedCredits, returnedCredits, modelLabel: model.label }
}

/** A new frame's id: the store's own, never a server's. */
export function newFrameId(): string {
  return `frame-${Date.now().toString(36)}`
}
