import { useMemo, useState } from 'react'
import { refKey, type StageModelSource } from '@/entities/model-catalog'
import { setCoverModelId, useCoverModelId } from '@/entities/cover'
import { useMyPlan } from '@/entities/plan'
import { coverModels } from './cover-models'

/** 표지 그리기 as a stage the shared model row and picker draw (`StageModelRow source`): its image
 *  models, judged against the owner's plan, and the one in use. The choice is kept with the
 *  covers until the catalog carries the stage. */
export function useCoverModelSource(): StageModelSource {
  const modelId = useCoverModelId()
  const { myPlan, isPending } = useMyPlan()
  const [pendingKey, setPendingKey] = useState('')
  const models = useMemo(() => coverModels(myPlan?.plan ?? 'free'), [myPlan?.plan])
  return {
    stage: 'cover',
    models,
    selected: { providerId: 'openrouter', modelId },
    isPending,
    failed: false,
    retry: () => {},
    pendingKey,
    save: (model, onSaved) => {
      setPendingKey(refKey(model.ref))
      window.setTimeout(() => {
        setCoverModelId(model.ref.modelId)
        setPendingKey('')
        onSaved?.()
      }, 350)
    },
  }
}
