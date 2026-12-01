import { useMemo, useSyncExternalStore } from 'react'
import type {
  ImageCondition,
  PostThumbnail,
  ThumbnailPhoto,
  ThumbnailTemplate,
} from '../model/types'
import { THUMBNAIL_MODELS, thumbnailStore } from './template-store'

function useThumbnailState() {
  return useSyncExternalStore(
    thumbnailStore.subscribe,
    thumbnailStore.snapshot,
    thumbnailStore.snapshot,
  )
}

/** The owner's thumbnail templates, newest first. */
export function useThumbnailTemplates(): { templates: readonly ThumbnailTemplate[] } {
  return { templates: useThumbnailState().templates }
}

/** The photos the owner added on a thumbnail screen to try a template on, newest first. */
export function useThumbnailPhotos(): readonly ThumbnailPhoto[] {
  return useThumbnailState().photos
}

export function useThumbnailTemplate(id: string | undefined): ThumbnailTemplate | undefined {
  const state = useThumbnailState()
  return id ? state.templates.find((template) => template.id === id) : undefined
}

/** The template a new 대표 이미지 opens on: the last one used, else the newest. */
export function useStartingTemplateId(): string | undefined {
  const state = useThumbnailState()
  return (
    state.templates.find((template) => template.id === state.lastUsedTemplateId)?.id ??
    state.templates[0]?.id
  )
}

export function usePostThumbnail(slug: string): PostThumbnail | undefined {
  return useThumbnailState().thumbnails[slug]
}

const NO_CONDITIONS: readonly ImageCondition[] = []

/** The 대표 이미지 conditions the owner wrote down for one post's advertiser. */
export function useImageConditions(slug: string): readonly ImageCondition[] {
  return useThumbnailState().conditions[slug] ?? NO_CONDITIONS
}

/** The 썸네일 stage's image models and the one in use. */
export function useThumbnailModels() {
  const state = useThumbnailState()
  return useMemo(
    () => ({
      models: THUMBNAIL_MODELS,
      selected:
        THUMBNAIL_MODELS.find((model) => model.modelId === state.modelId) ?? THUMBNAIL_MODELS[0]!,
    }),
    [state.modelId],
  )
}

/** Credits the runs of this session settled, to take off the balance shown. */
export function useThumbnailSpent(): number {
  return useThumbnailState().spent
}
