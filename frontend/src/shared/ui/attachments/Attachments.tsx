import { Fragment, useId, useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight, Check, RotateCw, X } from 'lucide-react'
import { clsx } from 'clsx'
import { Button } from '../button/Button'
import { buttonStyles } from '../button/buttonStyles'
import { MediaAction } from '../media-action/MediaAction'
import { Notice } from '../notice/Notice'
import { RotatedImage } from '../rotated-image/RotatedImage'
import { Spinner } from '../spinner/Spinner'
import { Typography } from '../typography/Typography'
import { typographyStyles } from '../typography/typographyStyles'
import { MediaTile } from './MediaTile'

/** One attachment of the slot, whatever it belongs to.
 *
 *  `saved`: stored, so it can be opened, chosen, turned, moved and deleted as the caller allows.
 *  `pending`: on its way in, `status` saying how far. `failed`: it did not make it, `status` saying
 *  why, dismissable and — when `retryable` — retried from the strip's notice. `processing`: stored
 *  but still being worked on, `status` saying what; it can only be deleted meanwhile. */
export interface AttachmentItem {
  id: string
  kind: 'photo' | 'video'
  /** The file's name: the picture's alt text and the name every control speaks it by. */
  name: string
  /** Where the pixels come from: a view URL or a local preview; none draws an empty tile. */
  previewUrl?: string
  /** The picture's real pixel size when known; only a hint, the tile is sized by CSS. */
  width?: number
  height?: number
  /** A photo's clockwise turn in degrees (POST-107). */
  rotation?: number
  /** A clip's length, the badge that tells it from a photo at a glance. */
  durationMs?: number
  /** A clip's container type, so the platform can decide it can play it before fetching. */
  contentType?: string
  state: 'saved' | 'pending' | 'failed' | 'processing'
  /** The words over a tile that is not simply saved. */
  status?: ReactNode
  /** A failure a retry can fix. */
  retryable?: boolean
  /** Takes part in the reorder (`onMove`): a saved item, or a failed one whose failure leaves
   *  its place in the order standing (a picture that could not be fetched). */
  movable?: boolean
  /** Opens large (`onView`) although it is not simply saved: a clip still uploading whose local
   *  file already plays, its status staying over the tile. */
  viewable?: boolean
  /** Changing it reloads the tile's pixels from the same `previewUrl` (a retry after a failed
   *  load, when the fresh access hands back the URL it had). */
  mediaKey?: string | number
  /** Its delete is in flight: the tile dims and its controls hold. */
  deleting?: boolean
  /** Its turn is in flight: 회전 holds. */
  rotating?: boolean
}

/** Every word the slot draws, in the caller's own namespace. */
export interface AttachmentsLabels {
  /** The strip's accessible name. */
  list: string
  open: (name: string) => string
  choose: (name: string) => string
  chosen: string
  move: (name: string) => string
  moveCancel: (name: string) => string
  moveHere: string
  moveBefore: (name: string) => string
  moveLast: string
  rotate: (name: string) => string
  remove: (name: string) => string
  dismiss: string
  failedCount: (count: number) => string
  /** The one-attachment shape before anything stands in it. */
  empty: string
}

/** `AttachmentPicker`'s words and handler: a gallery pick and a camera capture feeding one
 *  handler. */
export interface AttachmentsAdd {
  onFiles: (files: File[]) => void
  /** The file input's `accept`. */
  accept: string
  disabled?: boolean
  label: string
  cameraLabel: string
  /** The id of the text that describes what picking does, read with both file inputs. */
  describedBy?: string
}

export interface AttachmentsProps {
  /** In the order the strip shows them. */
  items: readonly AttachmentItem[]
  labels: AttachmentsLabels
  /** The add control, an `AttachmentPicker` (single: one taking one file); absent, the slot only
   *  shows what it holds. */
  add?: ReactNode
  /** Beside the add control: how the batch on its way is doing. */
  beside?: ReactNode
  /** Between the add control and the strip: failures of the caller's own actions. */
  notices?: ReactNode
  /** After the strip: what the caller binds to it (skipped files, a confirm, a large view). */
  children?: ReactNode
  /** ONE attachment, drawn large and square as a result will be cropped, the add control over it
   *  and ✕ in its corner; nothing to choose, turn or move. The first item that has not failed is
   *  the one shown — a replacement on its way first, the kept one after it — and while it has no
   *  picture yet (a pick still converting) the next one's picture holds its place. */
  single?: boolean
  /** Shows the attachments without delete, rotate or move controls. */
  readOnly?: boolean
  /** Opens a saved attachment large (POST-100). */
  onView?: (item: AttachmentItem) => void
  /** The attachment the caller's large view shows now: its tile is ringed and pressed, so the
   *  owner sees which one the view is of while the strip still moves. */
  viewedId?: string
  /** The tile's picture or clip failed to load — a view URL that expired, a playback access
   *  revoked — so the caller can say so on the tile and offer the retry that fetches it anew. */
  onMediaError?: (item: AttachmentItem) => void
  /** The tile's picture or clip loaded, so a failure the caller holds for it can end. */
  onMediaLoad?: (item: AttachmentItem) => void
  /** A press on a saved photo chooses it rather than opening it; nothing is deleted, turned or
   *  moved while choosing. */
  selection?: { selectedId?: string; onSelect: (item: AttachmentItem) => void }
  /** Asks for the delete; the caller confirms it. */
  onDelete?: (item: AttachmentItem) => void
  /** Turns a photo a quarter clockwise. */
  onRotate?: (item: AttachmentItem) => void
  /** Puts the movable item at `from` at `to`, counted among the movable items. */
  onMove?: (from: number, to: number) => void
  onRetry?: (item: AttachmentItem) => void
  onDismiss?: (item: AttachmentItem) => void
  /** What a caller adds under a tile — a choice of its own about that attachment. */
  extra?: (item: AttachmentItem) => ReactNode
}

/** The drag payload's type: a tile of this strip, never an arbitrary drop from outside the page. */
const STRIP_ITEM_TYPE = 'application/x-postpilot-attachment'

/** Named peers (`peer/gallery`), spelled out rather than built: `peer-focus-visible:` is a general
 *  sibling selector, so with two inputs in the row an unnamed peer would ring both labels from
 *  either input — and Tailwind only emits a class it can read whole in the source. */
const GALLERY_FOCUS =
  'peer-focus-visible/gallery:outline-focus-ring peer-focus-visible/gallery:outline-2 peer-focus-visible/gallery:outline-offset-2'
const CAMERA_FOCUS =
  'peer-focus-visible/camera:outline-focus-ring peer-focus-visible/camera:outline-2 peer-focus-visible/camera:outline-offset-2'

const SCRIM_CONTROL =
  'bg-media-scrim-bg text-media-scrim-fg hover:bg-media-scrim-bg active:bg-media-scrim-bg'

/** The one attachment slot (THEME-84): pick or drop, see every attachment as a tile, delete, turn
 *  and move it, and press a saved one to open it — or, `single`, the one attachment drawn large.
 *  Every surface that takes photos or clips draws this slot and binds only its own data; a surface
 *  leaves out the actions it does not support by passing no handler. */
export function Attachments({
  items,
  labels,
  add,
  beside,
  notices,
  children,
  single,
  readOnly = false,
  ...strip
}: AttachmentsProps) {
  if (single) {
    return (
      <div data-slot="photos" className="flex flex-col items-center gap-3">
        <SingleAttachment
          items={items}
          labels={labels}
          add={add}
          readOnly={readOnly}
          onDelete={strip.onDelete}
        />
        {notices}
        {children}
      </div>
    )
  }
  return (
    <div data-slot="photos" className="flex flex-col gap-3">
      {(add || beside) && (
        <div className="flex items-center gap-3">
          {add}
          {beside}
        </div>
      )}
      {notices}
      <AttachmentStrip items={items} labels={labels} readOnly={readOnly} {...strip} />
      {children}
    </div>
  )
}

/** The add control: one gallery pick that takes several (one with `multiple` off) and a camera
 *  capture beside it, both feeding `onFiles`. */
export function AttachmentPicker({
  onFiles,
  accept,
  disabled,
  label,
  cameraLabel,
  describedBy,
  multiple = true,
}: AttachmentsAdd & { multiple?: boolean }) {
  const galleryId = useId()
  const cameraId = useId()
  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    // Cleared so picking the same file again fires a change event.
    event.target.value = ''
    onFiles(files)
  }

  return (
    <>
      <input
        id={galleryId}
        type="file"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        aria-describedby={describedBy}
        className="peer/gallery sr-only"
        onChange={pick}
      />
      <label
        htmlFor={galleryId}
        aria-disabled={disabled || undefined}
        className={buttonStyles({
          variant: 'secondary',
          className: disabled ? undefined : GALLERY_FOCUS,
        })}
      >
        {label}
      </label>
      {/* A second input, because `capture` belongs to the control and not to the pick: an
          image-only `accept` sends Android Chrome to the system photo picker, which offers no way
          out to the camera at all, so the product's opening move — photograph the thing, then
          write about it — cannot start from the camera. Putting `capture` on the input above
          would instead make it camera-only and kill multi-select. Both feed the same handler, so
          the filter and the batch see one kind of pick. */}
      <input
        id={cameraId}
        type="file"
        accept={accept}
        capture="environment"
        disabled={disabled}
        aria-describedby={describedBy}
        className="peer/camera sr-only"
        onChange={pick}
      />
      <label
        htmlFor={cameraId}
        aria-disabled={disabled || undefined}
        className={buttonStyles({
          variant: 'ghost',
          className: disabled ? undefined : CAMERA_FOCUS,
        })}
      >
        {cameraLabel}
      </label>
    </>
  )
}

function SingleAttachment({
  items,
  labels,
  add,
  readOnly,
  onDelete,
}: {
  items: readonly AttachmentItem[]
  labels: AttachmentsLabels
  add?: ReactNode
  readOnly: boolean
  onDelete?: (item: AttachmentItem) => void
}) {
  const standing = items.filter((candidate) => candidate.state !== 'failed')
  const item = standing[0]
  // A replacement still converting has no picture yet, and an empty square with the add control
  // jumping to its centre would read as the kept photo being gone.
  const picture = standing.find((candidate) => candidate.previewUrl)
  const src = picture?.previewUrl
  const busy = !!item && (item.state === 'pending' || !!item.deleting)
  return (
    <div className="bg-surface-recessed relative aspect-square w-full max-w-md overflow-hidden rounded-2xl shadow-sm">
      {picture && src ? (
        <RotatedImage
          fit="fill"
          src={src}
          alt={picture.name}
          rotation={picture.rotation}
          className="size-full object-cover"
        />
      ) : (
        <Typography
          variant="body"
          as="p"
          className="text-content-tertiary absolute inset-x-6 top-1/2 -translate-y-1/2 text-center"
        >
          {labels.empty}
        </Typography>
      )}
      {busy && (
        <div className="bg-media-scrim-bg text-media-scrim-fg absolute inset-0 flex items-center justify-center">
          <Spinner />
        </div>
      )}
      {item?.state === 'saved' && !busy && !readOnly && onDelete && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={labels.remove(item.name)}
          onClick={() => onDelete(item)}
          className={clsx(SCRIM_CONTROL, 'absolute top-3 right-3 shadow-md')}
        >
          <X aria-hidden="true" className="size-5" />
        </Button>
      )}
      {add && (
        <div
          className={
            src
              ? 'absolute inset-x-3 bottom-3 flex flex-wrap justify-end gap-2 *:shadow-md'
              : 'absolute inset-x-3 bottom-6 flex flex-wrap justify-center gap-2'
          }
        >
          {add}
        </div>
      )}
    </div>
  )
}

/** Saved items in the caller's order, then the ones still on their way. */
function AttachmentStrip({
  items,
  labels,
  readOnly,
  onView,
  viewedId,
  selection,
  onDelete,
  onRotate,
  onMove,
  onRetry,
  onDismiss,
  onMediaError,
  onMediaLoad,
  extra,
}: Omit<AttachmentsProps, 'add' | 'beside' | 'notices' | 'children' | 'single'> & {
  readOnly: boolean
}) {
  const { t } = useTranslation('common')
  // The item picked up to move: every other movable item then offers itself as the place to put
  // it, with 맨 뒤로 after the last. Picking up and putting down is the phone's way — HTML5 drag
  // events do not fire on touch — and it carries an item across the whole strip in two presses,
  // which is what the photo remembered and shot late needs (POST-116).
  const [movingId, setMovingId] = useState<string>()
  // A choosing strip never deletes, turns or moves.
  const editable = !readOnly && !selection
  const order = items.filter((item) => item.movable && item.state !== 'pending')
  const movable = editable && onMove !== undefined && order.length > 1
  const movingIndex = movable ? order.findIndex((item) => item.id === movingId) : -1
  const moving = movingIndex >= 0
  const moveTo = (to: number) => {
    if (moving && to !== movingIndex) onMove?.(movingIndex, to)
    setMovingId(undefined)
  }
  const acceptsDrop = (event: DragEvent) =>
    movable && event.dataTransfer.types.includes(STRIP_ITEM_TYPE)
  const lastMovableId = order.at(-1)?.id

  const failed = items.filter((item) => item.state === 'failed')
  const retryable = failed.filter((item) => item.retryable)

  // Nothing to show before the first attachment: the add control above is the whole slot, with
  // no sentence under it (owner decision 2026-09-25).
  if (items.length === 0) return null

  return (
    <div className="flex flex-col gap-2">
      {failed.length > 0 && (
        // The page-level signal for a lost upload. The per-tile message is 400px off the right
        // edge of a 360px screen behind a horizontal scroll nobody performs, so without this the
        // batch just quietly ends up one short (THEME-24).
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{labels.failedCount(failed.length)}</span>
          {retryable.length > 0 && onRetry && (
            // One tap for the whole batch: when the network drops mid-upload every failure is the
            // same failure, and retrying them one tile at a time is the wrong interaction.
            <Button
              variant="ghost"
              onClick={() => {
                for (const item of retryable) onRetry(item)
              }}
              className="text-notice-danger-fg shrink-0 underline"
            >
              {t('action.retry')}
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
        aria-label={labels.list}
        onKeyDown={(event) => {
          if (moving && event.key === 'Escape') setMovingId(undefined)
        }}
      >
        {items.map((item) => {
          const index = order.indexOf(item)
          const inOrder = movable && index >= 0
          const saved = item.state === 'saved'
          const viewable = saved || !!item.viewable
          // While one is picked up, the movable items' own controls stand aside.
          const offerControls =
            editable && !(moving && inOrder) && (saved || item.state === 'processing')
          return (
            <Fragment key={item.id}>
              <li
                className="snap-start"
                draggable={inOrder}
                onDragStart={(event) => {
                  event.dataTransfer.setData(STRIP_ITEM_TYPE, item.id)
                  event.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(event) => {
                  if (inOrder && acceptsDrop(event)) event.preventDefault()
                }}
                onDrop={(event) => {
                  if (!inOrder || !acceptsDrop(event)) return
                  event.preventDefault()
                  const from = order.findIndex(
                    (each) => each.id === event.dataTransfer.getData(STRIP_ITEM_TYPE),
                  )
                  if (from >= 0 && from !== index) onMove?.(from, index)
                }}
              >
                <AttachmentTile
                  item={item}
                  onView={onView}
                  onError={onMediaError && (() => onMediaError(item))}
                  onLoad={onMediaLoad && (() => onMediaLoad(item))}
                >
                  {saved && selection && item.kind === 'photo' ? (
                    <SelectTarget
                      label={labels.choose(item.name)}
                      chosenLabel={labels.chosen}
                      selected={selection.selectedId === item.id}
                      onSelect={() => selection.onSelect(item)}
                    />
                  ) : (
                    // A clip is told apart by its name and length before its pixels arrive, so
                    // it can be picked while its playback is still being fetched or refused.
                    viewable &&
                    onView &&
                    (item.previewUrl || item.kind === 'video') && (
                      <ViewTarget
                        label={labels.open(item.name)}
                        viewed={viewedId === undefined ? undefined : viewedId === item.id}
                        onView={() => onView(item)}
                      />
                    )
                  )}
                  {item.state !== 'saved' && (
                    // A viewable tile's status is a band over its top that lets the press through,
                    // so its picture and length stay readable while it is still on its way; a
                    // clip's status is always a band, so its length still tells it apart when it
                    // has failed (CLIP-47). A clip whose length is not known (a post video still
                    // uploading) keeps the full cover.
                    <Overlay
                      band={
                        (viewable || (item.kind === 'video' && item.durationMs !== undefined)) &&
                        !(item.state === 'failed' && onDismiss)
                      }
                    >
                      <Typography variant="body" as="div">
                        {item.status}
                      </Typography>
                      {item.state === 'failed' && onDismiss && (
                        // One full-width action per tile. Two 44px targets side by side inside a
                        // 128px square shrink to ~45px and break their Korean labels mid-word, and
                        // stacked they do not fit under the reason at all (THEME-23) — so the tile
                        // keeps the action that is always valid and the retry lives in the notice.
                        <Button
                          variant="ghost"
                          onClick={() => onDismiss(item)}
                          className="text-media-scrim-fg hover:bg-media-scrim-bg active:bg-media-scrim-bg w-full underline"
                        >
                          {labels.dismiss}
                        </Button>
                      )}
                    </Overlay>
                  )}
                  {moving && inOrder && index !== movingIndex && (
                    // Before this item: moving rightwards, the item lands just left of it.
                    <MoveTarget
                      label={labels.moveHere}
                      ariaLabel={labels.moveBefore(item.name)}
                      onPress={() => moveTo(index > movingIndex ? index - 1 : index)}
                    />
                  )}
                  {inOrder && (!moving || index === movingIndex) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setMovingId(moving ? undefined : item.id)}
                      aria-pressed={index === movingIndex}
                      disabled={item.deleting}
                      aria-label={
                        index === movingIndex
                          ? labels.moveCancel(item.name)
                          : labels.move(item.name)
                      }
                      className={clsx(SCRIM_CONTROL, 'absolute bottom-1 left-1')}
                    >
                      {index === movingIndex ? (
                        <X aria-hidden="true" className="size-5" />
                      ) : (
                        <ArrowLeftRight aria-hidden="true" className="size-5" />
                      )}
                    </Button>
                  )}
                  {offerControls && saved && item.kind === 'photo' && onRotate && (
                    // The opposite corner from the delete, so neither press lands on the other.
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onRotate(item)}
                      disabled={item.rotating || item.deleting}
                      aria-label={labels.rotate(item.name)}
                      className={clsx(SCRIM_CONTROL, 'absolute top-1 left-1')}
                    >
                      <RotateCw aria-hidden="true" className="size-5" />
                    </Button>
                  )}
                  {offerControls && onDelete && (
                    <Button
                      variant="danger"
                      size="icon"
                      onClick={() => onDelete(item)}
                      disabled={item.deleting}
                      aria-label={labels.remove(item.name)}
                      className="bg-media-scrim-bg hover:bg-media-scrim-bg active:bg-media-scrim-bg absolute top-1 right-1"
                    >
                      <X aria-hidden="true" className="size-5" />
                    </Button>
                  )}
                </AttachmentTile>
                {extra?.(item)}
              </li>
              {moving && item.id === lastMovableId && movingIndex !== order.length - 1 && (
                <li className="snap-start">
                  <div className="bg-surface-recessed relative size-32 shrink-0 overflow-hidden rounded-lg">
                    <MoveTarget label={labels.moveLast} onPress={() => moveTo(order.length - 1)} />
                  </div>
                </li>
              )}
            </Fragment>
          )
        })}
      </ul>
    </div>
  )
}

/** One item's square face (`MediaTile`), its clip's native controls off while the tile is the
 *  press that opens it, since the clip plays in the large view instead. */
function AttachmentTile({
  item,
  onView,
  onError,
  onLoad,
  children,
}: {
  item: AttachmentItem
  onView?: (item: AttachmentItem) => void
  onError?: () => void
  onLoad?: () => void
  children: ReactNode
}) {
  const viewable = item.state === 'saved' || !!item.viewable
  return (
    <MediaTile
      kind={item.kind}
      src={item.previewUrl}
      alt={item.name}
      width={item.width}
      height={item.height}
      rotation={item.rotation}
      durationMs={item.durationMs}
      contentType={item.contentType}
      // A tile on its way or failed carries no native controls: its status stands over it, and a
      // band over the top would let a press reach a scrubber under it.
      controls={viewable && !onView}
      dimmed={!viewable || !!item.deleting}
      onError={onError}
      onLoad={onLoad}
      reloadKey={item.mediaKey}
    >
      {children}
    </MediaTile>
  )
}

/** The whole tile as the press that opens it large, laid over the picture and ringed inward because
 *  the tile clips anything drawn outside its corners. Rendered before the tile's own corner controls,
 *  so 회전 and delete paint above it and stay presses of their own. */
function ViewTarget({
  label,
  viewed,
  onView,
}: {
  label: string
  /** Set when the caller tracks the viewed one: pressed and ringed while its view is showing. */
  viewed?: boolean
  onView: () => void
}) {
  return (
    <MediaAction
      type="button"
      aria-label={label}
      aria-pressed={viewed}
      onClick={onView}
      className={clsx(
        'absolute inset-0 cursor-zoom-in rounded-lg focus-visible:-outline-offset-2',
        viewed && 'ring-stroke-accent ring-4 ring-inset',
      )}
    />
  )
}

/** The whole tile as the press that chooses it; the chosen one is ringed and marked in words. */
function SelectTarget({
  label,
  chosenLabel,
  selected,
  onSelect,
}: {
  label: string
  chosenLabel: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <MediaAction
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onSelect}
      className={clsx(
        'absolute inset-0 rounded-lg focus-visible:-outline-offset-2',
        selected && 'ring-stroke-accent ring-4 ring-inset',
      )}
    >
      {selected && (
        <span
          className={typographyStyles({
            variant: 'label',
            className:
              'bg-badge-accent-bg text-badge-accent-fg absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-sm px-2 py-0.5',
          })}
        >
          <Check aria-hidden="true" className="size-4" />
          {chosenLabel}
        </span>
      )}
    </MediaAction>
  )
}

/** A tile's whole face as the place a picked-up item goes. */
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

function Overlay({ children, band }: { children: ReactNode; band?: boolean }) {
  return (
    <div
      className={clsx(
        'bg-media-scrim-bg/90 text-media-scrim-fg absolute flex flex-col items-center justify-center gap-2 text-center',
        band ? 'pointer-events-none inset-x-0 top-0 px-2 py-1' : 'inset-0 p-2',
      )}
    >
      {children}
    </div>
  )
}
