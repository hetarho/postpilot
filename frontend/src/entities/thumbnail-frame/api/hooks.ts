import { useMemo, useSyncExternalStore } from 'react'
import {
  DEFAULT_LAYOUT,
  NO_FRAME_ID,
  type FrameLayout,
  type ImageCondition,
  type PostThumbnail,
  type ThumbnailFrame,
} from '../model/types'
import { DECORATION_MODELS, frameStore } from './frame-store'

function useFrameState() {
  return useSyncExternalStore(frameStore.subscribe, frameStore.snapshot, frameStore.snapshot)
}

/** The account's 썸네일 틀, newest first. */
export function useThumbnailFrames(): { frames: readonly ThumbnailFrame[] } {
  const state = useFrameState()
  return { frames: state.frames }
}

export function useThumbnailFrame(id: string | undefined): ThumbnailFrame | undefined {
  const state = useFrameState()
  return id ? state.frames.find((frame) => frame.id === id) : undefined
}

/** The frame a post template starts on, if one is linked to it. */
export function useTemplateFrame(templateId: string | undefined): ThumbnailFrame | undefined {
  const state = useFrameState()
  return templateId ? state.frames.find((frame) => frame.templateId === templateId) : undefined
}

/** The frame a new 대표 이미지 opens on: the one linked to the post's template, else the last one
 *  used, else the newest. */
export function useStartingFrameId(templateId: string | undefined): string | undefined {
  const state = useFrameState()
  return (
    state.frames.find((frame) => templateId && frame.templateId === templateId)?.id ??
    state.frames.find((frame) => frame.id === state.lastUsedFrameId)?.id ??
    state.frames[0]?.id
  )
}

export function usePostThumbnail(slug: string): PostThumbnail | undefined {
  return useFrameState().thumbnails[slug]
}

const NO_CONDITIONS: readonly ImageCondition[] = []

/** The 대표 이미지 conditions the owner wrote down for one post's advertiser. */
export function useImageConditions(slug: string): readonly ImageCondition[] {
  return useFrameState().conditions[slug] ?? NO_CONDITIONS
}

/** The decoration stage's models and the one in use. */
export function useDecorationModels() {
  const state = useFrameState()
  return useMemo(
    () => ({
      models: DECORATION_MODELS,
      selected:
        DECORATION_MODELS.find((model) => model.modelId === state.decorationModelId) ??
        DECORATION_MODELS[0]!,
    }),
    [state.decorationModelId],
  )
}

/** Credits the decoration runs of this session settled, to take off the balance shown. */
export function useDecorationSpent(): number {
  return useFrameState().spent
}

/** Whether any template starts on a frame: 홈 draws the two pieces joined then. */
export function useFramesLinked(templateIds: readonly string[]): boolean {
  const state = useFrameState()
  return state.frames.some((frame) => frame.templateId && templateIds.includes(frame.templateId))
}

/** How a frame id draws: its layout and decoration, or 틀 없음 — also for a frame since deleted. */
export function useFrameLook(frameId: string | undefined): {
  layout: FrameLayout
  decoration?: string
  bare: boolean
  frame?: ThumbnailFrame
} {
  const frame = useThumbnailFrame(frameId === NO_FRAME_ID ? undefined : frameId)
  if (!frame) return { layout: DEFAULT_LAYOUT, bare: true }
  return { layout: frame.layout, decoration: frame.decoration?.art, bare: false, frame }
}
