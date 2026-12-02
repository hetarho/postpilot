import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PostImage } from '@/entities/image'
import type { PostVideo } from '@/entities/video'
import { AttachmentViewer, postAttachments } from '@/entities/post'
import type { AppFailure } from '@/shared/api'
import { X } from 'lucide-react'
import { AppFailureMessage, Button, Notice, RotatedImage, Spinner, Typography } from '@/shared/ui'
import type { UploadBatchState } from '../model/upload-batch'
import { DeletePhotoDialog } from './DeletePhotoDialog'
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

/** The one photo slot (POST-100): pick or drop, watch the batch convert and upload, see every photo
 *  as a tile, delete, turn and move it, and press a saved one to see it large. The writing editor and
 *  every other surface that takes photos use this slot rather than a picker and a count of their
 *  own; a surface leaves out the actions it does not support. */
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
  // The single photo's own delete confirm; it closes itself once the photo is gone.
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleteAttempted, setDeleteAttempted] = useState(false)
  const disabled = readOnly || !!upload.creatingPost
  const addFiles = (files: File[]) => void upload.addFiles(single ? files.slice(0, 1) : files)

  if (single) {
    const kept = images[0]
    // The photo on its way in shows in the kept one's place as soon as it is converted.
    const incoming = upload.items.find(
      (item) => item.status !== 'skipped' && item.status !== 'failed',
    )
    const src = incoming?.previewUrl ?? kept?.viewUrl
    const deleting = !!kept && deletingId === kept.id
    const busy = !!incoming || deleting
    return (
      <PhotoDropZone onFiles={addFiles} disabled={disabled}>
        <div data-slot="photos" className="flex flex-col items-center gap-3">
          <div className="bg-surface-recessed relative aspect-square w-full max-w-md overflow-hidden rounded-2xl shadow-sm">
            {src ? (
              <RotatedImage
                fit="fill"
                src={src}
                alt={kept?.filename ?? ''}
                rotation={incoming ? undefined : kept?.rotation}
                className="size-full object-cover"
              />
            ) : (
              <Typography
                variant="body"
                as="p"
                className="text-content-tertiary absolute inset-x-6 top-1/2 -translate-y-1/2 text-center"
              >
                {t('upload.singleEmpty')}
              </Typography>
            )}
            {busy && (
              <div className="bg-media-scrim-bg text-media-scrim-fg absolute inset-0 flex items-center justify-center">
                <Spinner />
              </div>
            )}
            {kept && !busy && !readOnly && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('upload.deleteAria', { filename: kept.filename })}
                onClick={() => {
                  setConfirmingDelete(true)
                  setDeleteAttempted(false)
                }}
                className="bg-media-scrim-bg text-media-scrim-fg hover:bg-media-scrim-bg active:bg-media-scrim-bg absolute top-3 right-3 shadow-md"
              >
                <X aria-hidden="true" className="size-5" />
              </Button>
            )}
            {!readOnly && (
              <div
                className={
                  src
                    ? 'absolute inset-x-3 bottom-3 flex flex-wrap justify-end gap-2 *:shadow-md'
                    : 'absolute inset-x-3 bottom-6 flex flex-wrap justify-center gap-2'
                }
              >
                <PhotoPicker
                  onFiles={addFiles}
                  disabled={disabled}
                  photosOnly={photosOnly}
                  single
                  label={t(kept ? 'upload.changePhoto' : 'upload.uploadPhoto')}
                />
              </div>
            )}
          </div>
          <UploadProgress
            items={upload.items}
            completed={upload.completed}
            creatingPost={upload.creatingPost}
          />
          {failures.map(
            (failure, index) =>
              failure && (
                <Notice key={index} tone="danger" role="alert">
                  <AppFailureMessage failure={failure} />
                </Notice>
              ),
          )}
          <SkippedList items={upload.items} onDismiss={upload.dismiss} />
          {confirmingDelete && kept && (
            <DeletePhotoDialog
              filename={kept.filename}
              deleting={deleting}
              failed={deleteAttempted && deleteFailedId === kept.id && !deleting}
              failure={deleteFailure}
              onConfirm={() => {
                setDeleteAttempted(true)
                onDelete(kept)
              }}
              onClose={() => setConfirmingDelete(false)}
            />
          )}
        </div>
      </PhotoDropZone>
    )
  }

  return (
    <PhotoDropZone onFiles={addFiles} disabled={disabled}>
      <div data-slot="photos" className="flex flex-col gap-3">
        {/* A read-only choice offers nothing to add: the strip is the whole slot. */}
        {!(selection && readOnly) && (
          <div className="flex items-center gap-3">
            <PhotoPicker onFiles={addFiles} disabled={disabled} photosOnly={photosOnly} />
            <UploadProgress
              items={upload.items}
              completed={upload.completed}
              creatingPost={upload.creatingPost}
            />
          </div>
        )}
        {/* The THEME-18 notice contract, through the primitive: explanatory copy the user has to
          act on is never metadata-sized (THEME-19). */}
        {failures.map(
          (failure, index) =>
            failure && (
              <Notice key={index} tone="danger" role="alert">
                <AppFailureMessage failure={failure} />
              </Notice>
            ),
        )}
        <PhotoStrip
          images={images}
          videos={videos}
          items={upload.items}
          onDelete={onDelete}
          onRotate={onRotate}
          rotatingId={rotatingId}
          onDeleteVideo={onDeleteVideo}
          deletingId={deletingId}
          deleteFailedId={deleteFailedId}
          deleteFailure={deleteFailure}
          onRetry={upload.retry}
          onDismiss={upload.dismiss}
          readOnly={readOnly || !!selection}
          onView={setViewing}
          onMove={onMove}
          selection={selection}
        />
        <SkippedList items={upload.items} onDismiss={upload.dismiss} />
        <AttachmentViewer
          files={viewOrder}
          attachments={attachments}
          viewing={viewing}
          onView={setViewing}
          onClose={() => setViewing(null)}
        />
      </div>
    </PhotoDropZone>
  )
}
