import { useMemo } from 'react'
import { createClient, type Transport } from '@connectrpc/connect'
import { useMutation, useQuery, useTransport } from '@connectrpc/connect-query'
import { useQueryClient } from '@tanstack/react-query'
import { create } from '@bufbuild/protobuf'
import {
  type ListThumbnailPhotosResponse,
  ListThumbnailPhotosResponseSchema,
  ThumbnailPhotoSchema,
  ThumbnailService,
  appFailureFromConnect,
} from '@/shared/api'
import {
  type ConfirmedAttachment,
  type ConfirmMeasurements,
  type PresignedUpload,
  classifyUploadFailure,
} from '@/entities/image/@x/thumbnail-template'
import type { ThumbnailPhoto } from '../model/types'
import { thumbnailPhotosQueryKey } from './cache'
import { toThumbnailPhoto } from './mappers'

/** The photos the owner added on a thumbnail screen to try a template on, newest first. */
export function useThumbnailPhotos(): {
  photos: readonly ThumbnailPhoto[]
  isPending: boolean
  isError: boolean
} {
  const { data, isPending, isError } = useQuery(ThumbnailService.method.listThumbnailPhotos, {})
  const photos = useMemo(() => (data?.photos ?? []).map(toThumbnailPhoto), [data])
  return { photos, isPending, isError }
}

/** The two RPCs around a direct PUT of a sample photo. It answers in the shapes of the post photo
 *  handshake (`createUploadHandshake`), so the same upload pipeline drives it: the first argument
 *  of `createUpload` is the post slug there and has no meaning for a sample photo. */
export function createThumbnailPhotoHandshake(
  transport: Transport,
  onConfirmed?: (photo: ThumbnailPhoto) => void,
): {
  createUpload: (_key: string, filename: string) => Promise<PresignedUpload>
  confirmUpload: (
    uploadId: string,
    measurements: ConfirmMeasurements,
  ) => Promise<ConfirmedAttachment>
} {
  const client = createClient(ThumbnailService, transport)
  return {
    async createUpload(_key, filename) {
      try {
        const response = await client.createThumbnailPhotoUpload({ filename })
        return {
          uploadId: response.uploadId,
          putUrl: response.putUrl,
          contentType: response.contentType,
        }
      } catch (error) {
        throw classifyUploadFailure(error)
      }
    },
    async confirmUpload(uploadId, { width, height }) {
      try {
        const { photo } = await client.confirmThumbnailPhotoUpload({ uploadId, width, height })
        if (!photo) throw new Error('ConfirmThumbnailPhotoUpload returned no photo')
        onConfirmed?.(toThumbnailPhoto(photo))
        return {
          kind: 'photo',
          image: {
            id: photo.id,
            filename: photo.filename,
            width: photo.width,
            height: photo.height,
            // The confirm answer states no size; the batch swaps in its local preview.
            bytes: 0,
            viewUrl: photo.viewUrl,
          },
        }
      } catch (error) {
        throw classifyUploadFailure(error)
      }
    },
  }
}

/** The sample photo handshake bound to the transport the app is mounted on. A confirmed photo
 *  replaces the kept one in the cached list at once, so the strip shows it before the next read. */
export function useThumbnailPhotoHandshake(): ReturnType<typeof createThumbnailPhotoHandshake> {
  const transport = useTransport()
  const queryClient = useQueryClient()
  return useMemo(
    () =>
      createThumbnailPhotoHandshake(transport, (photo) => {
        queryClient.setQueryData<ListThumbnailPhotosResponse>(
          thumbnailPhotosQueryKey(transport),
          () => {
            const next = create(ThumbnailPhotoSchema, {
              id: photo.key,
              filename: photo.filename,
              width: photo.width,
              height: photo.height,
              viewUrl: photo.url,
            })
            // One photo is kept per account: the confirmed one replaces the earlier one.
            return create(ListThumbnailPhotosResponseSchema, { photos: [next] })
          },
        )
      }),
    [transport, queryClient],
  )
}

/** Takes the kept photo away (THUMB-15). The cached list drops it once the server agrees, so the
 *  slot shows the empty canvas at once. */
export function useDeleteThumbnailPhoto() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(ThumbnailService.method.deleteThumbnailPhoto)
  return {
    deletingId: mutation.isPending ? mutation.variables?.photoId : undefined,
    failedId: mutation.isError ? mutation.variables?.photoId : undefined,
    failure: mutation.error ? appFailureFromConnect(mutation.error) : undefined,
    remove: (photoId: string) =>
      mutation.mutate(
        { photoId },
        {
          onSuccess: () =>
            queryClient.setQueryData<ListThumbnailPhotosResponse>(
              thumbnailPhotosQueryKey(transport),
              (current) =>
                current &&
                create(ListThumbnailPhotosResponseSchema, {
                  photos: current.photos.filter((photo) => photo.id !== photoId),
                }),
            ),
        },
      ),
  }
}
