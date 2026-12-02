import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PostImage } from '@/entities/image'
import type { PostVideo } from '@/entities/video'
import { AttachmentViewer, postAttachments } from '@/entities/post'
import type { AppFailure } from '@/shared/api'
import { AppFailureMessage, Notice } from '@/shared/ui'
import type { UploadBatchState } from '../model/upload-batch'
import { PhotoDropZone } from './PhotoDropZone'
import { PhotoPicker } from './PhotoPicker'
import { PhotoStrip } from './PhotoStrip'
import { SkippedList } from './SkippedList'
import { UploadProgress } from './UploadProgress'

export interface PhotoAttachmentsUpload extends UploadBatchState {
  addFiles: (files: File[]) => unknown
  retry: (id: string) => void
  dismiss: (id: string) => void
  /** The post the photos need is still being created (a new draft's first pick). */
  creatingPost?: boolean
}

export interface PhotoAttachmentsProps {
  /** The saved photos, in their order. */
  images: readonly PostImage[]
  /** The saved clips, shown after the photos (VIDEO-7). */
  videos?: readonly PostVideo[]
  /** The upload batch feeding this slot: a post's (`useUploadPhotos`) or a keyed one. */
  upload: PhotoAttachmentsUpload
  /** A surface that takes photos alone offers no clip in the picker. */
  photosOnly?: boolean
  /** A surface that keeps ONE photo, replaced by the next upload (THUMB-15's one 테스트 사진):
   *  the kept photo stands large, square as the result will be cropped, with the picker over it —
   *  사진 올리기, then 사진 바꾸기 once a photo stands — and ✕ in its corner to take it away
   *  (`onDelete`, confirmed as the strip confirms). The picker takes one, of several dropped files
   *  only the first is added, and there is nothing to choose, turn or move. */
  single?: boolean
  /** Shows the attachments without add, delete, rotate or move controls. */
  readOnly?: boolean
  /** Failures of this slot's own actions (creating the post, rotating, moving), each a notice. */
  failures?: readonly (AppFailure | undefined)[]
  onDelete: (image: PostImage) => void
  onRotate?: (image: PostImage) => void
  rotatingId?: string
  onDeleteVideo?: (video: PostVideo) => void
  deletingId?: string
  deleteFailedId?: string
  deleteFailure?: AppFailure
  onMove?: (from: number, to: number) => void
  /** Picks one saved photo instead of opening it large, the tile showing which is chosen — the
   *  post's 대표 이미지 and 마켓's 내 사진으로 미리보기 take their photo from this same strip. A
   *  choosing strip never deletes, turns or moves a photo; without `readOnly` the slot still
   *  offers to add one, which joins the strip to be chosen. */
  selection?: PhotoSelection
}

export interface PhotoSelection {
  selectedId?: string
  onSelect: (image: PostImage) => void
}

/** The one photo slot (POST-100), the post's binding of the shared `Attachments` slot through
 *  `PhotoStrip`: pick or drop, watch the batch convert and upload, see every photo as a tile,
 *  delete, turn and move it, and press a saved one to see it large. The writing editor and every
 *  other surface that takes photos use this slot rather than a picker and a count of their own; a
 *  surface leaves out the actions it does not support. */
export function PhotoAttachments({
  images,
  videos = [],
  upload,
  photosOnly,
  single,
  readOnly = false,
  failures = [],
  onDelete,
  onRotate,
  rotatingId,
  onDeleteVideo,
  deletingId,
  deleteFailedId,
  deleteFailure,
  onMove,
  selection,
}: PhotoAttachmentsProps) {
  // The large view walks the strip's order — photos, then clips — over the ones with a picture.
  const attachments = useMemo(
    () => postAttachments({ images: [...images], videos: [...videos] }),
    [images, videos],
  )
  const viewOrder = useMemo(
    () => [...attachments.values()].filter((item) => item.viewUrl).map((item) => item.filename),
    [attachments],
  )
  const { t } = useTranslation('posts')
  const [viewing, setViewing] = useState<string | null>(null)
  const disabled = readOnly || !!upload.creatingPost
  const addFiles = (files: File[]) => void upload.addFiles(single ? files.slice(0, 1) : files)
  const strip = {
    images,
    videos,
    items: upload.items,
    onDelete,
    onRotate,
    rotatingId,
    onDeleteVideo,
    deletingId,
    deleteFailedId,
    deleteFailure,
    onRetry: upload.retry,
    onDismiss: upload.dismiss,
    onMove,
  }
  const progress = (
    <UploadProgress
      items={upload.items}
      completed={upload.completed}
      creatingPost={upload.creatingPost}
    />
  )
  // The THEME-18 notice contract, through the primitive: explanatory copy the user has to act on
  // is never metadata-sized (THEME-19).
  const notices = failures.map(
    (failure, index) =>
      failure && (
        <Notice key={index} tone="danger" role="alert">
          <AppFailureMessage failure={failure} />
        </Notice>
      ),
  )

  if (single) {
    return (
      <PhotoDropZone onFiles={addFiles} disabled={disabled}>
        <PhotoStrip
          {...strip}
          single
          readOnly={readOnly}
          add={
            !readOnly && (
              <PhotoPicker
                onFiles={addFiles}
                disabled={disabled}
                photosOnly={photosOnly}
                single
                label={t(images[0] ? 'upload.changePhoto' : 'upload.uploadPhoto')}
              />
            )
          }
        >
          {progress}
          {notices}
          <SkippedList items={upload.items} onDismiss={upload.dismiss} />
        </PhotoStrip>
      </PhotoDropZone>
    )
  }

  // A read-only choice offers nothing to add: the strip is the whole slot.
  const adds = !(selection && readOnly)
  return (
    <PhotoDropZone onFiles={addFiles} disabled={disabled}>
      <PhotoStrip
        {...strip}
        readOnly={readOnly || !!selection}
        onView={setViewing}
        selection={selection}
        add={adds && <PhotoPicker onFiles={addFiles} disabled={disabled} photosOnly={photosOnly} />}
        beside={adds && progress}
        notices={notices}
      >
        <SkippedList items={upload.items} onDismiss={upload.dismiss} />
        <AttachmentViewer
          files={viewOrder}
          attachments={attachments}
          viewing={viewing}
          onView={setViewing}
          onClose={() => setViewing(null)}
        />
      </PhotoStrip>
    </PhotoDropZone>
  )
}
