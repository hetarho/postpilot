import { MediaAction } from '@/shared/ui'
import { useCallback, useState, type DragEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight, Check, RotateCw, X } from 'lucide-react'
import { type PostImage, Thumbnail } from '@/entities/image'
import { type PostVideo, VideoTile } from '@/entities/video'
import type { AppFailure } from '@/shared/api'
import {
  AppFailureMessage,
  Button,
  Dialog,
  Notice,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import type { UploadItem } from '../model/upload-batch'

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
  /** A press of a saved photo picks it rather than opening it large; the picked one is marked. */
  selection?: { selected?: string; onSelect: (image: PostImage) => void }
}

/** The drag payload's type: a photo of this strip, never an arbitrary drop from outside the page. */
const STRIP_PHOTO_TYPE = 'application/x-postpilot-photo'

/** Saved photos first, then the ones still on their way. */
export function PhotoStrip({
  images,
  videos = [],
  items,
  onDelete,
  onRotate,
  rotatingId,
  onDeleteVideo,
  deletingId,
  deleteFailedId,
  deleteFailure,
  onRetry,
  onDismiss,
  readOnly = false,
  onView,
  onMove,
  selection,
}: PhotoStripProps) {
  const { t } = useTranslation(['posts', 'common'])
  // The photo the confirm sheet is asking about, and whether this sheet has already fired its
  // delete once. `deleteFailedId` is derived from the mutation and outlives the sheet, so
  // without the second flag reopening the sheet would greet the user with the last attempt's
  // error before they have pressed anything.
  const [confirmingId, setConfirmingId] = useState<string>()
  const [attempted, setAttempted] = useState(false)
  // Stable, because `Dialog` re-runs its focus effect whenever this identity changes and the
  // strip re-renders on every tick of a batch that is still uploading behind the sheet.
  const closeConfirm = useCallback(() => setConfirmingId(undefined), [])
  // The photo picked up to move: every other photo then offers itself as the place to put it,
  // with 맨 뒤로 after the last. Picking up and putting down is the phone's way — HTML5 drag events
  // do not fire on touch — and it carries a photo across the whole strip in two presses, which is
  // what the photo remembered and shot late needs (POST-116).
  const [movingId, setMovingId] = useState<string>()
  const movable = !readOnly && onMove !== undefined && images.length > 1
  const movingIndex = movable ? images.findIndex((image) => image.id === movingId) : -1
  const moving = movingIndex >= 0
  const moveTo = (to: number) => {
    if (moving && to !== movingIndex) onMove?.(movingIndex, to)
    setMovingId(undefined)
  }
  const acceptsDrop = (event: DragEvent) =>
    movable && event.dataTransfer.types.includes(STRIP_PHOTO_TYPE)

  const inFlight = items.filter((item) => item.status !== 'skipped')
  const failed = inFlight.filter((item) => item.status === 'failed')
  const retryable = failed.filter((item) => item.failure === 'network')
  // The sheet closes itself when the photo leaves the post: a delete that lands drops it from
  // the cache, and there is nothing left to ask about.
  const confirming = images.find((image) => image.id === confirmingId)
  const confirmingVideo = videos.find((video) => video.id === confirmingId)
  const confirmingName = confirming?.filename ?? confirmingVideo?.filename ?? ''
  const deleting = confirmingId !== undefined && deletingId === confirmingId
  const deleteFailed =
    attempted && confirmingId !== undefined && deleteFailedId === confirmingId && !deleting

  // Nothing to show before the first photo or clip: the 사진·영상 추가 button above is the whole
  // slot, with no sentence under it (owner decision 2026-09-25).
  if (images.length === 0 && videos.length === 0 && inFlight.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      {failed.length > 0 && (
        // The page-level signal for a lost upload. The per-tile message is 400px off the right
        // edge of a 360px screen behind a horizontal scroll nobody performs, so without this the
        // batch just quietly ends up one photo short (THEME-24).
        <Notice tone="danger" role="alert">
          <span className="min-w-0">
            {t('upload.failedCount', { ns: 'posts', count: failed.length })}
          </span>
          {retryable.length > 0 && (
            // One tap for the whole batch: when the network drops mid-upload every failure is the
            // same failure, and retrying them one tile at a time is the wrong interaction.
            <Button
              variant="ghost"
              onClick={() => {
                for (const item of retryable) onRetry(item.id)
              }}
              className="text-notice-danger-fg shrink-0 underline"
            >
              {t('action.retry', { ns: 'common' })}
            </Button>
          )}
        </Notice>
      )}
      {/* The strip runs to both screen edges on a phone (THEME-22) and snaps, so a flick parks a whole
          tile at the gutter instead of slicing the third one at the page's `px-4` — a clipped
          tile reads as a layout bug, not as "there is more". `overscroll-x-contain` keeps a flick
          that runs out of strip from chaining to the page (THEME-31). */}
      <ul
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0"
        aria-label={t('upload.photosAria', { ns: 'posts' })}
        onKeyDown={(event) => {
          if (moving && event.key === 'Escape') setMovingId(undefined)
        }}
      >
        {images.map((image, index) => (
          <li
            key={image.id}
            className="snap-start"
            draggable={movable}
            onDragStart={(event) => {
              event.dataTransfer.setData(STRIP_PHOTO_TYPE, image.id)
              event.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(event) => {
              if (acceptsDrop(event)) event.preventDefault()
            }}
            onDrop={(event) => {
              if (!acceptsDrop(event)) return
              event.preventDefault()
              const from = images.findIndex(
                (each) => each.id === event.dataTransfer.getData(STRIP_PHOTO_TYPE),
              )
              if (from >= 0 && from !== index) onMove?.(from, index)
            }}
          >
            <Thumbnail
              src={image.viewUrl}
              alt={image.filename}
              width={image.width}
              height={image.height}
              rotation={image.rotation}
              dimmed={deletingId === image.id}
            >
              {selection && image.viewUrl ? (
                <SelectTarget
                  filename={image.filename}
                  selected={selection.selected === image.filename}
                  onSelect={() => selection.onSelect(image)}
                />
              ) : (
                onView && image.viewUrl && <ViewTarget filename={image.filename} onView={onView} />
              )}
              {moving && index !== movingIndex && (
                // Before this photo: moving rightwards, the photo lands just left of it.
                <MoveTarget
                  label={t('upload.moveHere', { ns: 'posts' })}
                  ariaLabel={t('upload.moveHereAria', { ns: 'posts', filename: image.filename })}
                  onPress={() => moveTo(index > movingIndex ? index - 1 : index)}
                />
              )}
              {movable && (!moving || index === movingIndex) && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMovingId(moving ? undefined : image.id)}
                  aria-pressed={index === movingIndex}
                  disabled={deletingId === image.id}
                  aria-label={t(
                    index === movingIndex ? 'upload.moveCancelAria' : 'upload.moveAria',
                    {
                      ns: 'posts',
                      filename: image.filename,
                    },
                  )}
                  className="bg-media-scrim-bg text-media-scrim-fg hover:bg-media-scrim-bg active:bg-media-scrim-bg absolute bottom-1 left-1"
                >
                  {index === movingIndex ? (
                    <X aria-hidden="true" className="size-5" />
                  ) : (
                    <ArrowLeftRight aria-hidden="true" className="size-5" />
                  )}
                </Button>
              )}
              {!readOnly && !moving && onRotate && (
                // The opposite corner from the delete, so neither press lands on the other.
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onRotate(image)}
                  disabled={rotatingId === image.id || deletingId === image.id}
                  aria-label={t('upload.rotateAria', { ns: 'posts', filename: image.filename })}
                  className="bg-media-scrim-bg text-media-scrim-fg hover:bg-media-scrim-bg active:bg-media-scrim-bg absolute top-1 left-1"
                >
                  <RotateCw aria-hidden="true" className="size-5" />
                </Button>
              )}
              {!readOnly && !moving && (
                <Button
                  variant="danger"
                  size="icon"
                  onClick={() => {
                    setConfirmingId(image.id)
                    setAttempted(false)
                  }}
                  disabled={deletingId === image.id}
                  aria-label={t('upload.deleteAria', { ns: 'posts', filename: image.filename })}
                  className="bg-media-scrim-bg hover:bg-media-scrim-bg active:bg-media-scrim-bg absolute top-1 right-1"
                >
                  <X aria-hidden="true" className="size-5" />
                </Button>
              )}
            </Thumbnail>
          </li>
        ))}
        {moving && movingIndex !== images.length - 1 && (
          <li className="snap-start">
            <div className="bg-surface-recessed relative size-32 shrink-0 overflow-hidden rounded-lg">
              <MoveTarget
                label={t('upload.moveLast', { ns: 'posts' })}
                onPress={() => moveTo(images.length - 1)}
              />
            </div>
          </li>
        )}
        {videos.map((video) => (
          <li key={video.id} className="snap-start">
            <VideoTile
              src={video.viewUrl}
              durationMs={video.durationMs}
              contentType={video.contentType}
              dimmed={deletingId === video.id}
              // The tile is the press that opens the clip, which plays in the large view instead.
              controls={!(onView && video.viewUrl)}
            >
              {onView && video.viewUrl && <ViewTarget filename={video.filename} onView={onView} />}
              {!readOnly && (
                <Button
                  variant="danger"
                  size="icon"
                  onClick={() => {
                    setConfirmingId(video.id)
                    setAttempted(false)
                  }}
                  disabled={deletingId === video.id}
                  aria-label={t('upload.deleteAria', { ns: 'posts', filename: video.filename })}
                  className="bg-media-scrim-bg hover:bg-media-scrim-bg active:bg-media-scrim-bg absolute top-1 right-1"
                >
                  <X aria-hidden="true" className="size-5" />
                </Button>
              )}
            </VideoTile>
          </li>
        ))}
        {inFlight.map((item) => (
          <li key={item.id} className="snap-start">
            <AttachmentTile item={item}>
              {item.status === 'failed' ? (
                <Overlay>
                  {item.appFailure ? (
                    <Typography variant="body" as="div">
                      <AppFailureMessage failure={item.appFailure} />
                    </Typography>
                  ) : (
                    <Typography variant="body" as="span">
                      {item.failure &&
                        t(`upload.failure.${failureKey(item.failure)}`, { ns: 'posts' })}
                    </Typography>
                  )}
                  {/* One full-width action per tile. Two 44px targets side by side inside a 128px
                      square shrink to ~45px and break their Korean labels mid-word, and stacked
                      they do not fit under the reason at all (THEME-23) — so the tile keeps the
                      action that is always valid and the retry lives in the notice above. */}
                  <Button
                    variant="ghost"
                    onClick={() => onDismiss(item.id)}
                    className="text-media-scrim-fg hover:bg-media-scrim-bg active:bg-media-scrim-bg w-full underline"
                  >
                    {t('upload.dismiss', { ns: 'posts' })}
                  </Button>
                </Overlay>
              ) : (
                <Overlay>
                  <Typography variant="body" as="span">
                    {/* A 200 MB PUT over mobile takes a minute, and a card that only says
                        올리는 중 for that long reads as stuck (VIDEO-7). */}
                    {item.status === 'uploading' && item.progress !== undefined
                      ? t('upload.progressPercent', { ns: 'posts', percent: item.progress })
                      : t(`upload.status.${statusKey(item.status)}`, { ns: 'posts' })}
                  </Typography>
                </Overlay>
              )}
            </AttachmentTile>
          </li>
        ))}
      </ul>
      {(confirming || confirmingVideo) && (
        // Deleting a photo takes the object with it (POST-39) and the converted
        // copy is already gone, so there is nothing to undo — THEME-29 confirms exactly this through
        // the sheet. It also takes the failure out of the tile: a scrim on a 128px square has no
        // room for a way out, and the sheet already has 취소 beside the retry.
        <Dialog
          open
          title={t('upload.deleteTitle', { ns: 'posts' })}
          confirmLabel={t('action.delete', { ns: 'common' })}
          pending={deleting}
          onConfirm={() => {
            setAttempted(true)
            if (confirming) onDelete(confirming)
            else if (confirmingVideo) onDeleteVideo?.(confirmingVideo)
          }}
          onClose={closeConfirm}
        >
          {/* The filename comes from the server, so it breaks inside the sheet rather than
              widening it (THEME-21). */}
          {t('upload.deleteDescription', { ns: 'posts', filename: confirmingName })}
          {deleteFailed && (
            <Notice tone="danger" role="alert" className="mt-3">
              {deleteFailure ? (
                <div className="grid gap-1">
                  <span>{t('upload.deleteFailed', { ns: 'posts' })}</span>
                  <AppFailureMessage failure={deleteFailure} />
                </div>
              ) : (
                t('upload.deleteFailed', { ns: 'posts' })
              )}
            </Notice>
          )}
        </Dialog>
      )}
    </div>
  )
}

/** The whole tile as the press that opens it large, laid over the picture and ringed inward because
 *  the tile clips anything drawn outside its corners. Rendered before the tile's own corner controls,
 *  so 회전 and delete paint above it and stay presses of their own. */
function ViewTarget({
  filename,
  onView,
}: {
  filename: string
  onView: (filename: string) => void
}) {
  const { t } = useTranslation('posts')
  return (
    <MediaAction
      type="button"
      aria-label={t('attachmentViewer.view', { file: filename })}
      onClick={() => onView(filename)}
      className="absolute inset-0 cursor-zoom-in rounded-lg focus-visible:-outline-offset-2"
    />
  )
}

/** The whole tile as the press that picks the photo, ringed and ticked while it is the one picked.
 *  Laid under the tile's own corner controls, as `ViewTarget` is. */
function SelectTarget({
  filename,
  selected,
  onSelect,
}: {
  filename: string
  selected: boolean
  onSelect: () => void
}) {
  const { t } = useTranslation('posts')
  return (
    <MediaAction
      type="button"
      aria-pressed={selected}
      aria-label={t('upload.selectAria', { filename })}
      onClick={onSelect}
      className={
        selected
          ? 'ring-button-cta-bg absolute inset-0 rounded-lg ring-4 ring-inset focus-visible:-outline-offset-2'
          : 'absolute inset-0 rounded-lg focus-visible:-outline-offset-2'
      }
    >
      {selected && (
        <span
          className={typographyStyles({
            variant: 'label',
            className:
              'bg-button-cta-bg text-button-cta-fg absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-full px-2 py-1',
          })}
        >
          <Check aria-hidden="true" className="size-3.5" />
          {t('upload.selected')}
        </span>
      )}
    </MediaAction>
  )
}

/** A photo tile's whole face as the place a picked-up photo goes. */
function MoveTarget({
  label,
  ariaLabel,
  onPress,
}: {
  label: string
  ariaLabel?: string
  onPress: () => void
}) {
  return (
    <MediaAction
      type="button"
      aria-label={ariaLabel}
      onClick={onPress}
      className={typographyStyles({
        variant: 'label',
        className:
          'bg-media-scrim-bg/70 text-media-scrim-fg absolute inset-0 flex items-center justify-center rounded-lg focus-visible:-outline-offset-2',
      })}
    >
      {label}
    </MediaAction>
  )
}

/** One in-flight item's tile. A clip's is a VideoTile so its duration badge is there from the
 *  first frame the browser decodes — the strip must not change shape when the upload lands. */
function AttachmentTile({ item, children }: { item: UploadItem; children: ReactNode }) {
  if (item.attachment === 'video') {
    return (
      <VideoTile src={item.previewUrl} durationMs={0} dimmed>
        {children}
      </VideoTile>
    )
  }
  return (
    <Thumbnail src={item.previewUrl} alt={item.filename} dimmed>
      {children}
    </Thumbnail>
  )
}

function failureKey(failure: 'network' | 'duplicate-filename' | 'invalid') {
  return failure === 'duplicate-filename' ? 'duplicateFilename' : failure
}

function statusKey(status: UploadItem['status']) {
  return status === 'selected' ? 'selected' : status === 'converting' ? 'converting' : 'uploading'
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="bg-media-scrim-bg/90 text-media-scrim-fg absolute inset-0 flex flex-col items-center justify-center gap-2 p-2 text-center">
      {children}
    </div>
  )
}
