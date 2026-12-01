import { useTranslation } from 'react-i18next'
import {
  type CatalogModel,
  stagePostFigure,
  useModels,
  useSaveSelection,
  useSelections,
  useStageSelection,
} from '@/entities/model-catalog'
import type { StageModelSource } from '../ui/ModelPicker'

/** The estimated or recent cost of one image on this model, from the catalog's figure for the stage. */
function creditsPerImage(model: CatalogModel): number {
  if (model.access?.thumbnail?.grade === 'free') return 0
  return stagePostFigure(model, 'thumbnail')?.credits ?? Number.POSITIVE_INFINITY
}

/** 썸네일 as a stage of the shared row and picker: the image-generation models the operator
 *  registered for drawing a 대표 이미지's overlay onto the owner's photo (THUMB-9), and the one in
 *  use, both read from the thumbnail stage's own selection. Picking one keeps it at once, as the
 *  other stages' picks do. */
export function useThumbnailModelSource(): StageModelSource {
  const { t } = useTranslation('models')
  const { models, selected, unavailable, isPending, isError } = useStageSelection('thumbnail')
  const catalog = useModels()
  const selections = useSelections()
  const { save } = useSaveSelection()
  return {
    name: t('picker.stage.thumbnail'),
    models,
    selected: selected ?? undefined,
    unavailable,
    isPending,
    failed: isError || selections.isError,
    retry: () => {
      catalog.refetch()
      selections.refetch()
    },
    level: (model) => model.levels.thumbnail,
    credits: creditsPerImage,
    cost: (model) => {
      if (model.access?.thumbnail?.grade === 'free') return t('picker.free')
      const figure = stagePostFigure(model, 'thumbnail')
      return figure
        ? t(`picker.perImage.${figure.basis}`, { credits: figure.credits })
        : t('picker.perImageUnknown')
    },
    pick: (ref) => save('thumbnail', ref),
  }
}
