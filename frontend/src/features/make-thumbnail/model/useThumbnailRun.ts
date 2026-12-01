import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useJob } from '@/entities/generation-job'
import { useMyPlan, useMyPlanQueryKey } from '@/entities/plan'
import {
  useStartThumbnailRun,
  useThumbnailRunEstimate,
  useThumbnailRunResult,
  type ThumbnailRunRequest,
} from '@/entities/thumbnail-template'

/** What a finished run settled at, read off the balance: the credits the run held at most, what
 *  came out of the balance and what came back. */
export interface ThumbnailSettlement {
  maxCredits: number
  usedCredits: number
  returnedCredits: number
}

/** One run of the image AI, from the approval to the settlement: start (an explicit action only),
 *  poll the job, read the square result once it is done. A failed or cancelled run leaves no
 *  result behind, so nothing of it can be kept or confirmed. */
export function useThumbnailRun() {
  const queryClient = useQueryClient()
  const planKey = useMyPlanQueryKey()
  const { myPlan } = useMyPlan()
  const estimate = useThumbnailRunEstimate()
  const starter = useStartThumbnailRun()
  const [runId, setRunId] = useState('')
  const { job, isError: pollFailed } = useJob(runId)
  const done = job?.status === 'done'
  const result = useThumbnailRunResult(runId, done)
  const balanceAtStart = useRef<{ credits: number; max: number } | undefined>(undefined)
  const [settlement, setSettlement] = useState<ThumbnailSettlement>()
  // The run whose balance has been read again after it settled.
  const [refreshedRun, setRefreshedRun] = useState('')

  const terminal = job?.status === 'done' || job?.status === 'failed' || job?.status === 'cancelled'
  const settledRun = useRef('')
  useEffect(() => {
    if (!runId || !terminal || settledRun.current === runId) return
    settledRun.current = runId
    // The balance after the run says what it used: the hold was taken at the start and the
    // difference came back at settlement.
    void queryClient.invalidateQueries({ queryKey: planKey }).then(() => setRefreshedRun(runId))
  }, [runId, terminal, queryClient, planKey])

  const balance = myPlan?.balance
  useEffect(() => {
    const start = balanceAtStart.current
    if (!done || refreshedRun !== runId || !start || !balance || balance.unlimited || settlement)
      return
    const used = Math.max(0, start.credits - balance.credits)
    if (used > start.max) return
    setSettlement({ maxCredits: start.max, usedCredits: used, returnedCredits: start.max - used })
  }, [done, refreshedRun, runId, balance, settlement])

  const running = starter.isPending || (runId !== '' && !terminal)
  const failed = job?.status === 'failed' || job?.status === 'cancelled'
  return {
    estimate: estimate.estimate,
    estimateFailed: estimate.isError,
    retryEstimate: estimate.refetch,
    running,
    failure: starter.failure ?? (failed ? job?.failure : undefined),
    failed: failed || !!starter.failure || pollFailed || result.isError,
    runId: done ? runId : '',
    image: done ? result.image : undefined,
    settlement,
    start: async (input: ThumbnailRunRequest) => {
      starter.reset()
      setSettlement(undefined)
      setRunId('')
      balanceAtStart.current =
        balance && !balance.unlimited && estimate.estimate
          ? { credits: balance.credits, max: estimate.estimate.credits }
          : undefined
      setRunId(await starter.start(input))
    },
  }
}
