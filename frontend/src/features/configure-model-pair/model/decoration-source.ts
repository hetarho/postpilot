import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { CatalogModel } from '@/entities/model-catalog'
import { frameStore, useDecorationModels, type DecorationModel } from '@/entities/thumbnail-frame'
import type { StageModelSource } from '../ui/ModelPicker'

function asCatalogModel(model: DecorationModel): CatalogModel {
  return {
    ref: { providerId: model.providerId, modelId: model.modelId },
    label: model.label,
    vision: false,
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

/** 썸네일 장식 as a stage of the shared row and picker: the image models registered for drawing a
 *  frame's decoration, which take no photo, and the one in use. Picking one keeps it at once, as
 *  the other stages' picks do. */
export function useDecorationModelSource(): StageModelSource {
  const { t } = useTranslation('models')
  const { models, selected } = useDecorationModels()
  return useMemo(() => {
    const byId = new Map(models.map((model) => [model.modelId, model]))
    const of = (model: CatalogModel) => byId.get(model.ref.modelId)
    return {
      name: t('picker.stage.decorate'),
      models: models.map(asCatalogModel),
      selected: { providerId: selected.providerId, modelId: selected.modelId },
      level: (model) => of(model)?.level,
      credits: (model) => of(model)?.creditsPerImage ?? Number.POSITIVE_INFINITY,
      cost: (model) => t('picker.perImage', { credits: of(model)?.creditsPerImage ?? 0 }),
      pick: (ref) => frameStore.selectDecorationModel(ref.modelId),
    }
  }, [models, selected, t])
}
