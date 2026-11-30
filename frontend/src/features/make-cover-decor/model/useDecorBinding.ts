import { useTranslation } from 'react-i18next'
import { chooseDecorModel, useDecorModel } from '@/entities/collage'
import { refKey, type CatalogModel } from '@/entities/model-catalog'
import { DECOR_MODELS, type DecorModel } from './decor-models'

/** 구분 장식 as a stage row binds it: its models, the one in use and how a pick is saved. The
 *  server keeps no stage for it yet, so the choice is this tab's (`@/entities/collage`). */
export function useDecorBinding() {
  const { t } = useTranslation('covers')
  const key = useDecorModel()
  const current: DecorModel =
    DECOR_MODELS.find((model) => refKey(model.ref) === key) ?? DECOR_MODELS[0]
  return {
    current,
    binding: {
      label: t('decor.stage'),
      note: t('decor.noPhotos'),
      models: DECOR_MODELS,
      selected: current.ref,
      onPick: (model: CatalogModel) => chooseDecorModel(refKey(model.ref)),
      cost: (model: CatalogModel) =>
        t('decor.perImage', {
          credits:
            DECOR_MODELS.find((each) => refKey(each.ref) === refKey(model.ref))?.price.max ?? 0,
        }),
    },
  }
}
