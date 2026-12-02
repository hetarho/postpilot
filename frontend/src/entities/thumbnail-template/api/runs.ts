import { useMemo } from 'react'
import { useMutation, useQuery } from '@connectrpc/connect-query'
import { ThumbnailService, appFailureFromConnect } from '@/shared/api'
import { POLL_INTERVAL_MS } from '@/shared/config'
import type { TextChoice, ThumbnailEstimate, ThumbnailRunPhoto } from '../model/types'
import { wordsOf } from './mappers'

/** What a run would cost and which model would draw it (THUMB-8): the approval's figures. The
 *  read calls no model; it is asked again whenever the owner opens the screen, so a model choice
 *  made elsewhere shows at once. */
export function useThumbnailRunEstimate(): {
  estimate: ThumbnailEstimate | undefined
  isPending: boolean
  isError: boolean
  refetch: () => void
} {
  const { data, isPending, isError, refetch } = useQuery(
    ThumbnailService.method.estimateThumbnailRun,
    {},
    { staleTime: 0, refetchOnMount: 'always' },
  )
  const estimate = useMemo(
    () =>
      data
        ? { available: data.available, free: data.free, credits: data.credits, model: data.model }
        : undefined,
    [data],
  )
  return {
    estimate,
    isPending,
    isError,
    refetch: () => {
      void refetch()
    },
  }
}

export interface ThumbnailRunRequest {
  /** Absent for a template sample made before any photo: the frame alone, on a plain canvas. */
  photo?: ThumbnailRunPhoto
  /** The saved template to run, the owner's description while it is not saved yet, or a market
   *  listing tried on this photo: nothing but the run is saved (MARKET-8). */
  source: { templateId: string } | { request: string } | { listingId: string }
  choice: TextChoice
  /** The words drawn verbatim for 제목 and 직접 쓰기. */
  words: string
  /** 수정하기: an earlier finished run whose result is changed as `revision` says. Its photo,
   *  words and template stand; the photo and source above are not read. */
  revise?: { runId: string; revision: string }
}

/** Starts one run — only ever from an explicit 만들기, 다시 만들기 or 견본 만들기 — and answers
 *  with the id of the job to poll. */
export function useStartThumbnailRun() {
  const mutation = useMutation(ThumbnailService.method.startThumbnailRun)
  return {
    isPending: mutation.isPending,
    failure: mutation.error ? appFailureFromConnect(mutation.error) : undefined,
    reset: mutation.reset,
    start: async (input: ThumbnailRunRequest): Promise<string> => {
      const { runId } = await mutation.mutateAsync({
        photo: !input.photo
          ? { case: undefined }
          : input.photo.kind === 'post'
            ? { case: 'postImageId', value: input.photo.imageId }
            : { case: 'thumbnailPhotoId', value: input.photo.photoId },
        source:
          'templateId' in input.source
            ? { case: 'templateId', value: input.source.templateId }
            : 'listingId' in input.source
              ? { case: 'listingId', value: input.source.listingId }
              : { case: 'request', value: input.source.request },
        words: wordsOf(input.choice),
        customWords: input.choice === 'none' ? '' : input.words,
        postSlug: input.photo?.kind === 'post' ? input.photo.postSlug : '',
        reviseRunId: input.revise?.runId ?? '',
        revision: input.revise?.revision ?? '',
      })
      return runId
    },
  }
}

/** The finished run's square result, once its job is done. */
export function useThumbnailRunResult(runId: string, done: boolean) {
  const { data, isError } = useQuery(
    ThumbnailService.method.getThumbnailRun,
    { runId },
    {
      enabled: done && runId !== '',
      refetchInterval: (query) => (query.state.data?.settlementPending ? POLL_INTERVAL_MS : false),
    },
  )
  return {
    image: data?.resultUrl,
    settlement: data?.settlement,
    settlementPending: data?.settlementPending,
    isError,
  }
}
