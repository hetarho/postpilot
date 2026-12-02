import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { PostImage } from '@/entities/image'
import type { PostVideo } from '@/entities/video'
import type { AppFailure } from '@/shared/api'
import {
  AppFailureMessage,
  Attachments,
  type AttachmentItem,
  type AttachmentsLabels,
  type AttachmentsProps,
} from '@/shared/ui'
import type { UploadItem } from '../model/upload-batch'
import { DeletePhotoDialog } from './DeletePhotoDialog'

interface PhotoStripProps {
  /** The post's photos — the server's, plus the ones this client has confirmed. */
  images: readonly PostImage[]
  /** The post's clips, shown after the photos (VIDEO-7). */
  videos?: readonly PostVideo[]
  /** This session's uploads for the post that are not attachments yet. */
  items: readonly UploadItem[]
  onDelete: (image: PostImage) => void
  /** Turns a photo a quarter clockwise (POST-107). */
  onRotate?: (image: PostImage) => void
  /** The photo whose turn is in flight. */
  rotatingId?: string
  onDeleteVideo?: (video: PostVideo) => void
  deletingId?: string
  deleteFailedId?: string
  deleteFailure?: AppFailure
  onRetry: (id: string) => void
  onDismiss: (id: string) => void
  /** Shows the attachments without their delete controls, for a post that takes no write. */
  readOnly?: boolean
  /** Opens a saved attachment large (POST-100). A tile still on its way never offers it. */
  onView?: (filename: string) => void
  /** Puts the photo at `from` at `to` in the post's photo order (POST-116). */
  onMove?: (from: number, to: number) => void
  /** A press on a saved photo chooses it rather than opening it large. */
  selection?: { selectedId?: string; onSelect: (image: PostImage) => void }
  /** ONE kept photo, the upload on its way standing in its place as soon as it is converted. */
  single?: boolean
}

interface PhotoStripSlots {
  /** The add control (`PhotoPicker`). */
  add?: ReactNode
  /** Beside the add control: the batch's progress. */
  beside?: ReactNode
  /** Between the add control and the strip: failures of the caller's own actions. */
  notices?: ReactNode
  /** After the strip: what the caller binds to it. */
  children?: ReactNode
}

/** The post's attachments bound to the shared slot: its photos, clips and upload batch as the
 *  slot's items, the slot's words, and the delete confirm each delete goes through. */
function usePostAttachments({
  images,
  videos = [],
  items: uploads,
  onDelete,
  onRotate,
  rotatingId,
  onDeleteVideo,
  deletingId,
  deleteFailedId,
  deleteFailure,
  onRetry,
  onDismiss,
  readOnly,
  onView,
  onMove,
  selection,
  single,
}: PhotoStripProps): { slot: AttachmentsProps; dialog: ReactNode } {
  const { t } = useTranslation('posts')
  // The attachment the confirm sheet is asking about, and whether this sheet has already fired its
  // delete once. `deleteFailedId` is derived from the mutation and outlives the sheet, so
  // without the second flag reopening the sheet would greet the user with the last attempt's
  // error before they have pressed anything.
  const [confirmingId, setConfirmingId] = useState<string>()
  const [attempted, setAttempted] = useState(false)
  // Stable, because `Dialog` re-runs its focus effect whenever this identity changes and the
  // strip re-renders on every tick of a batch that is still uploading behind the sheet.
  const closeConfirm = useCallback(() => setConfirmingId(undefined), [])

  const items = useMemo(() => {
    const photo = (image: PostImage): AttachmentItem => ({
      id: image.id,
      kind: 'photo',
      name: image.filename,
      previewUrl: image.viewUrl,
      width: image.width,
      height: image.height,
      rotation: image.rotation,
      state: 'saved',
      movable: true,
      deleting: deletingId === image.id,
      rotating: rotatingId === image.id,
    })
    // One upload of the batch as a tile on its way, or one that did not make it.
    const upload = (item: UploadItem): AttachmentItem => {
      const failed = item.status === 'failed'
      return {
        id: item.id,
        kind: item.attachment === 'video' ? 'video' : 'photo',
        name: item.filename,
        previewUrl: item.previewUrl,
        state: failed ? 'failed' : 'pending',
        retryable: failed && item.failure === 'network',
        status: failed ? (
          item.appFailure ? (
            <AppFailureMessage failure={item.appFailure} />
          ) : (
            item.failure && t(`upload.failure.${failureKey(item.failure)}`)
          )
        ) : // A 200 MB PUT over mobile takes a minute, and a card that only says 올리는 중 for
        // that long reads as stuck (VIDEO-7).
        item.status === 'uploading' && item.progress !== undefined ? (
          t('upload.progressPercent', { percent: item.progress })
        ) : (
          t(`upload.status.${statusKey(item.status)}`)
        ),
      }
    }
    const inFlight = uploads.filter((item) => item.status !== 'skipped')
    // The slot shows the first that has not failed, so the pick on its way stands before the kept
    // photo, whose picture stays until the pick's own is ready.
    if (single) return [...inFlight.map(upload), ...images.slice(0, 1).map(photo)]
    return [
      ...images.map(photo),
      ...videos.map((video): AttachmentItem => ({
        id: video.id,
        kind: 'video',
        name: video.filename,
        previewUrl: video.viewUrl,
        durationMs: video.durationMs,
        contentType: video.contentType,
        state: 'saved',
        deleting: deletingId === video.id,
      })),
      ...inFlight.map(upload),
    ]
  }, [images, videos, uploads, deletingId, rotatingId, single, t])

  const labels: AttachmentsLabels = {
    list: t('upload.photosAria'),
    open: (file) => t('attachmentViewer.view', { file }),
    choose: (filename) => t('upload.selectAria', { filename }),
    chosen: t('upload.selected'),
    move: (filename) => t('upload.moveAria', { filename }),
    moveCancel: (filename) => t('upload.moveCancelAria', { filename }),
    moveHere: t('upload.moveHere'),
    moveBefore: (filename) => t('upload.moveHereAria', { filename }),
    moveLast: t('upload.moveLast'),
    rotate: (filename) => t('upload.rotateAria', { filename }),
    remove: (filename) => t('upload.deleteAria', { filename }),
    dismiss: t('upload.dismiss'),
    failedCount: (count) => t('upload.failedCount', { count }),
    empty: t('upload.singleEmpty'),
  }
  const imageOf = (item: AttachmentItem) => images.find((image) => image.id === item.id)

  // The sheet closes itself when the attachment leaves the post: a delete that lands drops it
  // from the cache, and there is nothing left to ask about.
  const confirming = images.find((image) => image.id === confirmingId)
  const confirmingVideo = videos.find((video) => video.id === confirmingId)
  const deleting = confirmingId !== undefined && deletingId === confirmingId

  return {
    slot: {
      items,
      labels,
      single,
      readOnly,
      onView: onView && ((item) => onView(item.name)),
      selection: selection && {
        selectedId: selection.selectedId,
        onSelect: (item) => {
          const image = imageOf(item)
          if (image) selection.onSelect(image)
        },
      },
      onDelete: (item) => {
        setConfirmingId(item.id)
        setAttempted(false)
      },
      onRotate:
        onRotate &&
        ((item) => {
          const image = imageOf(item)
          if (image) onRotate(image)
        }),
      onMove,
      onRetry: (item) => onRetry(item.id),
      onDismiss: (item) => onDismiss(item.id),
    },
    dialog: (confirming || confirmingVideo) && (
      <DeletePhotoDialog
        filename={confirming?.filename ?? confirmingVideo?.filename ?? ''}
        deleting={deleting}
        failed={attempted && deleteFailedId === confirmingId && !deleting}
        failure={deleteFailure}
        onConfirm={() => {
          setAttempted(true)
          if (confirming) onDelete(confirming)
          else if (confirmingVideo) onDeleteVideo?.(confirmingVideo)
        }}
        onClose={closeConfirm}
      />
    ),
  }
}

/** Saved photos first, then clips, then the ones still on their way, as the shared slot's strip. */
export function PhotoStrip({
  add,
  beside,
  notices,
  children,
  ...props
}: PhotoStripProps & PhotoStripSlots) {
  const { slot, dialog } = usePostAttachments(props)
  return (
    <Attachments {...slot} add={add} beside={beside} notices={notices}>
      {children}
      {dialog}
    </Attachments>
  )
}

function failureKey(failure: 'network' | 'duplicate-filename' | 'invalid') {
  return failure === 'duplicate-filename' ? 'duplicateFilename' : failure
}

function statusKey(status: UploadItem['status']) {
  return status === 'selected' ? 'selected' : status === 'converting' ? 'converting' : 'uploading'
}
