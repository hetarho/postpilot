import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { CatalogModel } from '@/entities/model-catalog'
import {
  thumbnailStore,
  useThumbnailModels,
  type ThumbnailModel,
} from '@/entities/thumbnail-template'
import type { StageModelSource } from '../ui/ModelPicker'

function asCatalogModel(model: ThumbnailModel): CatalogModel {
  return {
    ref: { providerId: model.providerId, modelId: model.modelId },
    label: model.label,
    vision: true,
    videoInput: false,
    structuredOutput: false,
    stages: [],
    levels: {},
    disabled: false,
    disabledReason: '',
    contextTokens: 0n,
    requiredCredits: model.creditsPerImage,
    affordable: true,
  }
}

/** 썸네일 as a stage of the shared row and picker: the image-generation models registered for
 *  drawing a 대표 이미지's overlay onto the owner's photo, and the one in use. Picking one keeps it
 *  at once, as the other stages' picks do. */
export function useThumbnailModelSource(): StageModelSource {
  const { t } = useTranslation('models')
  const { models, selected } = useThumbnailModels()
  return useMemo(() => {
    const byId = new Map(models.map((model) => [model.modelId, model]))
    const of = (model: CatalogModel) => byId.get(model.ref.modelId)
    return {
      name: t('picker.stage.thumbnail'),
      models: models.map(asCatalogModel),
      selected: { providerId: selected.providerId, modelId: selected.modelId },
      level: (model) => of(model)?.level,
      credits: (model) => of(model)?.creditsPerImage ?? Number.POSITIVE_INFINITY,
      cost: (model) => t('picker.perImage', { credits: of(model)?.creditsPerImage ?? 0 }),
      pick: (ref) => thumbnailStore.selectModel(ref.modelId),
    }
  }, [models, selected, t])
}
