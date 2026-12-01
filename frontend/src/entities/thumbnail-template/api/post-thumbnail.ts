import { useMemo } from 'react'
import { useMutation, useQuery, useTransport } from '@connectrpc/connect-query'
import { useQueryClient } from '@tanstack/react-query'
import { ThumbnailService, appFailureFromConnect } from '@/shared/api'
import type { PostThumbnail } from '../model/types'
import { invalidatePostThumbnail } from './cache'
import { toPostThumbnail } from './mappers'

/** The post's confirmed 대표 이미지 for ⑤ and the 대표 이미지 screen; `undefined` while it is read
 *  and when the post has none. The view URL is short-lived, so the read is asked again whenever
 *  a screen opens. */
export function usePostThumbnail(slug: string): {
  thumbnail: PostThumbnail | undefined
  isPending: boolean
  isError: boolean
} {
  const { data, isPending, isError } = useQuery(
    ThumbnailService.method.getPostThumbnail,
    { postSlug: slug },
    { enabled: slug !== '', staleTime: 0, refetchOnMount: 'always' },
  )
  const thumbnail = useMemo(
    () => (data?.thumbnail ? toPostThumbnail(data.thumbnail) : undefined),
    [data],
  )
  return { thumbnail, isPending: slug !== '' && isPending, isError }
}

/** 이 글에 사용: confirms a finished run's square as the post's 대표 이미지, replacing the one it
 *  had, and stales the read ⑤ shows it from. */
export function useSetPostThumbnail(slug: string) {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(ThumbnailService.method.setPostThumbnail, {
    onSuccess: () => invalidatePostThumbnail(queryClient, transport),
  })
  return {
    isPending: mutation.isPending,
    failure: mutation.error ? appFailureFromConnect(mutation.error) : undefined,
    reset: mutation.reset,
    confirm: async (runId: string) => {
      const { thumbnail } = await mutation.mutateAsync({ postSlug: slug, runId })
      if (!thumbnail) throw new Error('The thumbnail service returned no thumbnail')
      return toPostThumbnail(thumbnail)
    },
  }
}

/** Takes the confirmed 대표 이미지 off the post; clearing a post that has none succeeds. */
export function useClearPostThumbnail(slug: string) {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(ThumbnailService.method.clearPostThumbnail, {
    onSuccess: () => invalidatePostThumbnail(queryClient, transport),
  })
  return { clear: () => mutation.mutateAsync({ postSlug: slug }) }
}
