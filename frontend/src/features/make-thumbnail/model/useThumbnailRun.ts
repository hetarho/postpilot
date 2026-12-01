import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useJob } from '@/entities/generation-job'
import { useSelectionSavePending } from '@/entities/model-catalog'
import { useMyPlanQueryKey } from '@/entities/plan'
import {
  useStartThumbnailRun,
  useThumbnailRunEstimate,
  useThumbnailRunResult,
  type ThumbnailRunRequest,
} from '@/entities/thumbnail-template'

/** One run of the image AI, from the approval to the settlement: start (an explicit action only),
 *  poll the job, read the square result once it is done. A failed or cancelled run leaves no
 *  result behind, so nothing of it can be kept or confirmed. */
export function useThumbnailRun() {
  const queryClient = useQueryClient()
  const planKey = useMyPlanQueryKey()
  const estimate = useThumbnailRunEstimate()
  const savingModel = useSelectionSavePending()
  const starter = useStartThumbnailRun()
  const [active, setActive] = useState<{ id: string; model: string }>()
  const runId = active?.id ?? ''
  const { job, isError: pollFailed } = useJob(runId)
  const done = job?.status === 'done'
  const result = useThumbnailRunResult(runId, done)
  const terminal = done || job?.status === 'failed' || job?.status === 'cancelled'
  const settledRun = useRef('')
  useEffect(() => {
    if (!runId || !terminal || settledRun.current === runId) return
    if (done && (!result.image || result.settlementPending)) return
    settledRun.current = runId
    void queryClient.invalidateQueries({ queryKey: planKey })
  }, [runId, terminal, done, result.image, result.settlementPending, queryClient, planKey])

  const running = starter.isPending || (runId !== '' && !terminal)
  const failed = job?.status === 'failed' || job?.status === 'cancelled'
  return {
    estimate: savingModel || estimate.isError ? undefined : estimate.estimate,
    runModel: active?.model ?? '',
    estimateFailed: estimate.isError,
    retryEstimate: estimate.refetch,
    running,
    failure: starter.failure ?? (failed ? job?.failure : undefined),
    failed: failed || !!starter.failure || pollFailed || result.isError,
    runId: done ? runId : '',
    image: done ? result.image : undefined,
    settlement: done ? result.settlement : undefined,
    start: async (input: ThumbnailRunRequest) => {
      starter.reset()
      setActive(undefined)
      const model = estimate.estimate?.model ?? ''
      const id = await starter.start(input)
      setActive({ id, model })
    },
  }
}
