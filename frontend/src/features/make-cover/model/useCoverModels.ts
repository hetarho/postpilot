import { useTranslation } from 'react-i18next'
import { setCoverModel, useCoverModelId } from '@/entities/cover'
import { COVER_MODELS, perImageCredits } from './cover-models'

/** The 썸네일 stage as a model row reads it: its models, its choice and its save, in the shape
 *  the shared stage row and picker take for a stage outside the catalog's selections. */
export function useCoverModels() {
  const { t } = useTranslation('covers')
  const modelId = useCoverModelId()
  const selected = COVER_MODELS.find((model) => model.ref.modelId === modelId)
  return {
    name: t('run.stage'),
    note: t('run.stageNote'),
    models: COVER_MODELS,
    selected: selected?.ref ?? null,
    onPick: (model: (typeof COVER_MODELS)[number]) => setCoverModel(model.ref.modelId),
    gradeStage: 'observe' as const,
    costLabel: (model: (typeof COVER_MODELS)[number]) =>
      t('run.perImage', { count: perImageCredits(model.ref.modelId) }),
    modelId,
  }
}
