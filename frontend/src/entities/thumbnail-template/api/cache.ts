import type { Transport } from '@connectrpc/connect'
import { createConnectQueryKey } from '@connectrpc/connect-query'
import type { QueryClient } from '@tanstack/react-query'
import { ThumbnailService } from '@/shared/api'

/** A template changed on the server: the directory and every cached read of one template are
 *  stale, whichever mutation changed it. */
export function invalidateThumbnailTemplates(queryClient: QueryClient, transport: Transport) {
  void queryClient.invalidateQueries({
    queryKey: createConnectQueryKey({
      schema: ThumbnailService.method.listThumbnailTemplates,
      cardinality: 'finite',
      transport,
    }),
  })
  void queryClient.invalidateQueries({
    queryKey: createConnectQueryKey({
      schema: ThumbnailService.method.getThumbnailTemplate,
      cardinality: 'finite',
      transport,
    }),
  })
}

export function thumbnailPhotosQueryKey(transport: Transport) {
  return createConnectQueryKey({
    schema: ThumbnailService.method.listThumbnailPhotos,
    input: {},
    transport,
    cardinality: 'finite',
  })
}

/** A post's 대표 이미지 was confirmed or cleared: every cached read of one is stale. */
export function invalidatePostThumbnail(queryClient: QueryClient, transport: Transport) {
  void queryClient.invalidateQueries({
    queryKey: createConnectQueryKey({
      schema: ThumbnailService.method.getPostThumbnail,
      cardinality: 'finite',
      transport,
    }),
  })
}
