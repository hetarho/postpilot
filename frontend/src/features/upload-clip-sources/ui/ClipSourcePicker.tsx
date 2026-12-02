import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { appFailureFromConnect } from '@/shared/api'
import { CLIP_SOURCE_CONTAINERS } from '@/entities/clip-design'
import { DirectUploadError } from '@/shared/lib/upload'
import {
  AppFailureMessage,
  AttachmentPicker,
  Attachments,
  Button,
  FieldLabel,
  Listbox,
  ProgressBar,
  Switch,
  Typography,
  type AttachmentItem,
  type AttachmentsLabels,
} from '@/shared/ui'
import { ClipSelectionError } from '../model/manifest'
import { ClipSourceMismatchError } from '../model/reselection'
import type { useClipSourceUpload } from '../model/useClipSourceUpload'
import { pickableClipSource, stashClipSourcePick } from '../model/pick-handoff'
import type { LocalClipSource } from '../model/session'

const ACCEPT = [
  ...Object.keys(CLIP_SOURCE_CONTAINERS).map((v) => `.${v}`),
  ...new Set(Object.values(CLIP_SOURCE_CONTAINERS).flat()),
].join(',')

/** Availability states whose original can no longer be played or reused (CLIP-50, CLIP-74). */
const LOST = ['expired', 'missing', 'cleanup_pending']

/** The clip's sources drawn through the one attachment slot (THEME-84, CLIP-225): each source a
 *  tile in source order with its readiness or failure, reordered through the slot's move, its
 *  original-sound switch and item binding under it; a press opens it in the larger player
 *  (CLIP-47). The upload session, browser preparation and batch reservation stay this picker's. */
export function ClipSourcePicker({
  upload,
  disabled,
  processing = false,
  correction = false,
  readOnly = false,
  binding,
  sound,
  order,
  ensureProject,
}: {
  upload: ReturnType<typeof useClipSourceUpload>
  /** An unminted `/clips/new`: a pick mints the project first and its upload goes to the minted
   *  id, handed to the workspace the address change mounts (CLIP-130). */
  ensureProject?: () => Promise<string>
  disabled?: boolean
  processing?: boolean
  correction?: boolean
  readOnly?: boolean
  /** Binding one whole source to one item before generation (CLIP-123). Absent
   *  where the project declares no group, or on a read-only surface. */
  binding?: {
    items: readonly { value: string; label: string }[]
    value: (source: { sourceId: string; fingerprint: string }) => string
    change: (
      source: { sourceId: string; fingerprint: string; durationMs: number },
      item: string,
    ) => void
  }
  /** Arranging the footage the clip follows when no instruction says otherwise
   *  (CLIP-136). Absent on a read-only surface or while a generation runs. */
  order?: { change: (sourceIds: string[]) => void; disabled?: boolean }
  sound?: {
    value: (source: {
      batchId: string
      sourceId: string
      fingerprint: string
      retainOriginalAudio: boolean
    }) => boolean
    change: (
      source: {
        batchId: string
        sourceId: string
        fingerprint: string
        retainOriginalAudio: boolean
      },
      enabled: boolean,
    ) => void
    disabled?: boolean
    pending?: boolean
    failed?: boolean
    retry: () => void
  }
}) {
  const { t } = useTranslation('clips')
  const inputId = useId()
  const [announced, setAnnounced] = useState('')
  const [minting, setMinting] = useState(false)
  const busy = minting || ['reading', 'uploading', 'cancelling'].includes(upload.phase)
  const locked = disabled || !!upload.attempt
  const error = upload.error
  const [selected, setSelected] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      const time = Date.now()
      setNow(time)
      const expires = upload.entries
        .map((e) => Date.parse(e.retentionExpiresAt ?? ''))
        .filter((at) => at > time)
      if (!expires.length) return
      const delay = Math.min(...expires) - time
      if (delay <= 2 ** 31 - 1) timer = setTimeout(refresh, delay)
    }
    refresh()
    return () => clearTimeout(timer)
  }, [upload.entries])
  const [loadingSources, setLoadingSources] = useState(readOnly)
  const [failedPreview, setFailedPreview] = useState<string>()
  // A failed tile stays failed until its media loads. An explicit same-URL retry needs to
  // recreate the media element because React would otherwise leave its original request alone.
  const [tileLoads, setTileLoads] = useState<
    Readonly<Record<string, { failed: boolean; revision: number }>>
  >({})
  const refreshRetained = upload.refreshRetained
  useEffect(() => {
    if (!readOnly) return
    let active = true
    void refreshRetained().finally(() => {
      if (active) setLoadingSources(false)
    })
    return () => {
      active = false
    }
  }, [readOnly, refreshRetained])
  const initialEntry = readOnly
    ? (upload.entries.find((entry) => entry.previewURL || entry.availability === 'available') ??
      upload.entries[0])
    : upload.entries[0]
  const selectedEntry =
    upload.entries.find((entry) => entry.metadata.fingerprint === selected) ?? initialEntry
  const restoreTime = useRef(0)
  const fingerprint = selectedEntry?.metadata.fingerprint
  const ensurePlayback = upload.ensurePlayback
  useEffect(() => {
    restoreTime.current = 0
    if (fingerprint) void ensurePlayback(fingerprint).catch(() => {})
  }, [fingerprint, ensurePlayback])
  // A retained original has no pixels until its playback access is fetched, and a tile without
  // pixels can neither be told apart nor opened. A failed fetch records its reason on the entry,
  // which ends the loop; in-flight requests are shared by fingerprint.
  useEffect(() => {
    for (const entry of upload.entries)
      if (
        entry.sourceId &&
        !entry.file &&
        !entry.previewURL &&
        !entry.playbackError &&
        !LOST.includes(entry.availability ?? '')
      )
        void ensurePlayback(entry.metadata.fingerprint).catch(() => {})
  }, [upload.entries, ensurePlayback])
  const player =
    !correction && selectedEntry?.previewURL ? (
      <video
        key={`${selectedEntry.previewURL}:${tileLoads[selectedEntry.metadata.fingerprint]?.revision ?? 0}`}
        controls
        playsInline
        preload="metadata"
        src={selectedEntry.previewURL}
        onLoadedMetadata={(event) => {
          if (restoreTime.current) event.currentTarget.currentTime = restoreTime.current
          setFailedPreview((failed) => (failed === selectedEntry.previewURL ? undefined : failed))
        }}
        onError={(event) => {
          restoreTime.current = event.currentTarget.currentTime
          setFailedPreview(selectedEntry.previewURL)
          void upload.ensurePlayback(selectedEntry.metadata.fingerprint, true).catch(() => {})
        }}
        width={selectedEntry.metadata.width}
        height={selectedEntry.metadata.height}
        aria-label={selectedEntry.metadata.filename}
        className={`bg-media-canvas-bg aspect-video w-full rounded-md object-contain ${readOnly ? 'max-h-48' : ''}`}
      />
    ) : null
  const pick = (files: File[]) => {
    if (!ensureProject) return void upload.select(files)
    // A pick made only of files the picker would skip mints nothing (CLIP-130).
    if (!files.some(pickableClipSource)) return
    setMinting(true)
    void ensureProject()
      .then((id) => stashClipSourcePick(id, files))
      // A refused mint keeps the page; the status region says the save failed.
      .catch(() => undefined)
      .finally(() => setMinting(false))
  }
  const entryOf = (item: AttachmentItem) =>
    upload.entries.find((entry) => entry.metadata.fingerprint === item.id)
  // The retained original is gone (CLIP-23); the tile still plays while this device holds the
  // matching file, which the session prefers to the retained copy.
  const retainedLost = (entry: LocalClipSource) =>
    LOST.includes(entry.availability ?? '') ||
    (!!entry.retentionExpiresAt && Date.parse(entry.retentionExpiresAt) <= now)
  const brokenTile = (entry: LocalClipSource) => !!tileLoads[entry.metadata.fingerprint]?.failed
  const lost = (entry: LocalClipSource) =>
    (!entry.file && (retainedLost(entry) || !!entry.playbackError)) || brokenTile(entry)
  const reasonOf = (entry: LocalClipSource) =>
    entry.playbackError ??
    (brokenTile(entry) && !retainedLost(entry)
      ? 'unavailable'
      : entry.availability === 'missing'
        ? 'missing'
        : 'expired')
  const reorderable = !readOnly && !!order && !order.disabled && !busy && !upload.attempt
  const items = upload.entries.map((entry): AttachmentItem => {
    const failed = lost(entry)
    // A read-only view during a run shows the originals, never their upload progress.
    const state = failed ? 'failed' : !readOnly && !entry.confirmed ? 'pending' : 'saved'
    const reason = reasonOf(entry)
    return {
      id: entry.metadata.fingerprint,
      kind: 'video',
      name: entry.metadata.filename,
      previewUrl: entry.previewURL || undefined,
      width: entry.metadata.width,
      height: entry.metadata.height,
      durationMs: entry.metadata.durationMs,
      contentType: entry.metadata.contentType,
      mediaKey: tileLoads[entry.metadata.fingerprint]?.revision ?? 0,
      state,
      // A pick still uploading already plays from this device (CLIP-47).
      viewable: state === 'pending' && !!entry.previewURL,
      status:
        state === 'failed'
          ? t(`source.tileState.${reason}`)
          : state === 'pending'
            ? t('source.uploadProgress', { percent: entry.percent })
            : undefined,
      // Only a passing access failure is worth asking again; an expired or missing original
      // needs the file itself (CLIP-23).
      retryable: failed && reason === 'unavailable' && !LOST.includes(entry.availability ?? ''),
      // A picture that could not be fetched leaves the source's place in the order standing.
      movable: reorderable && !!entry.sourceId,
    }
  })
  const move = (from: number, to: number) => {
    if (!order) return
    const movable = items.filter((item) => item.movable && item.state !== 'pending')
    const ids = movable.map((item) => item.id)
    const [moved] = ids.splice(from, 1)
    if (moved === undefined) return
    ids.splice(to, 0, moved)
    let next = 0
    const fingerprints = items.map((item) => (movable.includes(item) ? ids[next++]! : item.id))
    const sourceIds = fingerprints.map(
      (fingerprint) =>
        upload.entries.find((entry) => entry.metadata.fingerprint === fingerprint)?.sourceId,
    )
    if (!sourceIds.every((id): id is string => !!id)) return
    order.change(sourceIds)
    setAnnounced(
      t('source.moved', {
        filename: movable[from]!.name,
        position: fingerprints.indexOf(moved) + 1,
        total: fingerprints.length,
      }),
    )
  }
  const open = (filename: string) => t('source.inspect', { filename })
  const labels: AttachmentsLabels = {
    list: t('source.selected'),
    open,
    choose: open,
    chosen: t('source.chosen'),
    move: (filename) => t('source.moveName', { filename }),
    moveCancel: (filename) => t('source.moveCancelName', { filename }),
    moveHere: t('source.moveHere'),
    moveBefore: (filename) => t('source.moveBeforeName', { filename }),
    moveLast: t('source.moveLast'),
    // A source is neither turned, deleted nor dismissed one by one: the slot draws no control
    // that would speak these.
    rotate: open,
    remove: open,
    dismiss: '',
    failedCount: (count) => t('source.failedCount', { count }),
    empty: '',
  }
  const soundOf = (entry: LocalClipSource) =>
    entry.sourceId && entry.batchId && sound
      ? sound.value({
          batchId: entry.batchId,
          sourceId: entry.sourceId,
          fingerprint: entry.metadata.fingerprint,
          retainOriginalAudio: entry.retainOriginalAudio ?? false,
        })
      : (entry.retainOriginalAudio ?? false)
  const soundDisabled = (entry: LocalClipSource) =>
    !!sound?.disabled ||
    busy ||
    !!upload.attempt ||
    !entry.current ||
    !entry.confirmed ||
    !entry.sourceId ||
    !entry.batchId ||
    entry.availability !== 'available' ||
    !entry.retentionExpiresAt ||
    Date.parse(entry.retentionExpiresAt) <= now
  // The clip's own choices about one source, under its tile (CLIP-18, CLIP-123).
  // The tile's own words name the source and how it stands (CLIP-47): its filename, then its
  // upload readiness, or why its retained original cannot be played.
  const readiness = (entry: LocalClipSource) =>
    lost(entry) || retainedLost(entry)
      ? t(`source.tileState.${reasonOf(entry)}`)
      : readOnly
        ? undefined
        : entry.confirmed
          ? t('source.confirmed')
          : t('source.uploadProgress', { percent: entry.percent })
  const extra = (item: AttachmentItem) => {
    const entry = entryOf(item)
    if (!entry) return null
    const state = readiness(entry)
    const caption = (
      <div className="min-w-0 pt-1">
        {/* The whole name wraps: clips from one camera share a long prefix, and a truncated
            name would leave two tiles reading the same with no way to tell them apart on touch. */}
        <Typography variant="label" as="p" className="break-words">
          {entry.metadata.filename}
        </Typography>
        {state && (
          <Typography variant="meta" as="p" className="break-words">
            {state}
          </Typography>
        )}
      </div>
    )
    const showBinding = !readOnly && !!binding?.items.length && !!entry.sourceId
    if (readOnly || (!sound && !showBinding)) return <div className="w-32 min-w-0">{caption}</div>
    const fingerprint = entry.metadata.fingerprint
    const fieldId = `${inputId}-item-${fingerprint}`
    return (
      <div className="w-40 min-w-0">
        {caption}
        {binding && showBinding && (
          <div className="min-w-0 py-2">
            <FieldLabel htmlFor={fieldId}>{t('source.boundItem')}</FieldLabel>
            <Typography variant="meta" className="text-content-secondary mt-1 block">
              {t('source.boundItemHelp')}
            </Typography>
            <Listbox
              id={fieldId}
              className="mt-2"
              aria-label={t('source.boundItemName', { filename: entry.metadata.filename })}
              value={binding.value({ sourceId: entry.sourceId!, fingerprint })}
              onChange={(value) => {
                if (!entry.sourceId || !entry.current) return
                binding.change(
                  { sourceId: entry.sourceId, fingerprint, durationMs: entry.metadata.durationMs },
                  value,
                )
              }}
              options={[{ value: '', label: t('source.boundItemNone') }, ...binding.items]}
            />
          </div>
        )}
        {sound && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 py-3">
            <Switch
              checked={soundOf(entry)}
              aria-checked={soundOf(entry)}
              aria-label={t('source.originalSoundName', { filename: entry.metadata.filename })}
              disabled={soundDisabled(entry)}
              onChange={(event) => {
                if (
                  !entry.sourceId ||
                  !entry.batchId ||
                  !entry.current ||
                  sound.disabled ||
                  busy ||
                  upload.attempt ||
                  entry.availability !== 'available' ||
                  !entry.retentionExpiresAt ||
                  Date.parse(entry.retentionExpiresAt) <= Date.now()
                )
                  return
                sound.change(
                  {
                    batchId: entry.batchId,
                    sourceId: entry.sourceId,
                    fingerprint,
                    retainOriginalAudio: entry.retainOriginalAudio ?? false,
                  },
                  event.target.checked,
                )
              }}
            />
            <Typography variant="meta" className="min-w-0 break-words">
              {t('source.originalSound')}
            </Typography>
          </label>
        )}
      </div>
    )
  }
  const errorNotice = error !== undefined && (
    <div role="alert">
      {error instanceof ClipSourceMismatchError ? (
        <>
          {!!error.missing.length && (
            <Typography variant="body" className="break-words">
              {t('correction.missingSources', { names: error.missing.join(', ') })}
            </Typography>
          )}
          {!!error.unexpected.length && (
            <Typography variant="body" className="break-words">
              {t('correction.unexpectedSources', { names: error.unexpected.join(', ') })}
            </Typography>
          )}
        </>
      ) : error instanceof ClipSelectionError ? (
        <Typography variant="body">{t(`source.error.${error.reason}`)}</Typography>
      ) : error instanceof DirectUploadError ? (
        <Typography variant="body">{t('source.error.network')}</Typography>
      ) : (
        <AppFailureMessage failure={appFailureFromConnect(error)} />
      )}
    </div>
  )
  return (
    <section
      aria-labelledby={`${inputId}-heading`}
      className={readOnly ? 'min-w-0 space-y-3' : 'mt-10 space-y-4'}
    >
      <Typography variant={readOnly ? 'fieldTitle' : 'title'} id={`${inputId}-heading`}>
        {t(readOnly ? 'source.runningTitle' : 'source.title')}
      </Typography>
      {/* CLIP-22's disclosure stands before the picker. */}
      <Typography variant="body" className="text-content-secondary" id={`${inputId}-disclosure`}>
        {t(
          readOnly
            ? 'source.runningHelp'
            : correction
              ? 'correction.sourceDisclosure'
              : 'source.disclosure',
        )}
      </Typography>
      {!readOnly && disabled && !processing && (
        <Typography variant="body" className="text-content-secondary">
          {t(correction ? 'correction.saveFirst' : 'source.saveFirst')}
        </Typography>
      )}
      {readOnly && !selectedEntry && !error && (
        <Typography variant="body">
          {t(loadingSources ? 'source.previewLoading' : 'source.previewMissing')}
        </Typography>
      )}
      {readOnly && selectedEntry && player}
      <Attachments
        items={items}
        labels={labels}
        readOnly={readOnly}
        add={
          !readOnly && (
            <AttachmentPicker
              onFiles={pick}
              accept={ACCEPT}
              disabled={locked || busy}
              label={t(upload.entries.length ? 'source.replace' : 'source.select')}
              cameraLabel={t('source.record')}
              describedBy={`${inputId}-disclosure`}
            />
          )
        }
        beside={
          !readOnly &&
          (busy || upload.phase === 'ready' || upload.phase === 'failed') && (
            <Button
              variant="ghost"
              pending={upload.phase === 'cancelling'}
              disabled={processing}
              onClick={() => void upload.cancel()}
            >
              {t('source.cancel')}
            </Button>
          )
        }
        notices={errorNotice}
        onView={(item) => setSelected(item.id)}
        viewedId={selectedEntry?.metadata.fingerprint}
        onMove={reorderable ? move : undefined}
        onMediaError={({ id }) =>
          setTileLoads((tiles) => {
            if (tiles[id]?.failed) return tiles
            return { ...tiles, [id]: { failed: true, revision: tiles[id]?.revision ?? 0 } }
          })
        }
        onMediaLoad={({ id }) =>
          setTileLoads((tiles) => {
            const current = tiles[id]
            if (!current?.failed) return tiles
            return { ...tiles, [id]: { ...current, failed: false } }
          })
        }
        onRetry={(item) => {
          void upload
            .retryPlayback(item.id)
            .then((url) => {
              if (url !== item.previewUrl) return
              setTileLoads((tiles) => {
                const current = tiles[item.id]
                return {
                  ...tiles,
                  [item.id]: {
                    failed: current?.failed ?? false,
                    revision: (current?.revision ?? 0) + 1,
                  },
                }
              })
            })
            .catch(() => {
              // The entry records the reason; its tile says it.
            })
        }}
        extra={extra}
      >
        <Typography variant="meta" role="status" aria-live="polite" className="block">
          {announced}
        </Typography>
        {selectedEntry && (
          <>
            {!readOnly && sound?.failed && (
              <div role="alert" className="space-y-2">
                <Typography variant="body">{t('source.soundFailed')}</Typography>
                <Button variant="secondary" pending={sound.pending} onClick={sound.retry}>
                  {t('source.soundRetry')}
                </Button>
              </div>
            )}
            {!readOnly && selectedEntry.retentionExpiresAt && (
              <Typography variant="meta" className="text-content-secondary">
                {t('source.retainedUntil', {
                  time: new Date(selectedEntry.retentionExpiresAt).toLocaleString(),
                })}
              </Typography>
            )}
            {(selectedEntry.playbackError ||
              (readOnly && !!failedPreview && failedPreview === selectedEntry.previewURL)) && (
              <Typography variant="body" role="status">
                {t(
                  readOnly
                    ? 'source.previewUnavailable'
                    : `source.access.${selectedEntry.playbackError ?? 'unavailable'}`,
                )}
              </Typography>
            )}
            {readOnly && !selectedEntry.previewURL && !selectedEntry.playbackError && (
              <Typography variant="body">{t('source.previewLoading')}</Typography>
            )}
            {!readOnly && player}
            {!readOnly && !selectedEntry.confirmed && (
              <ProgressBar
                label={selectedEntry.metadata.filename}
                done={selectedEntry.percent}
                total={100}
              />
            )}
          </>
        )}
        {!readOnly && !!upload.summaries?.length && (
          <ul
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2"
            aria-label={t('source.completed')}
          >
            {upload.summaries.map((entry, index) => (
              <li key={index} className="w-60 min-w-0 shrink-0 snap-start">
                <Typography variant="body" className="break-words">
                  {entry.filename} · {t(`source.outcome.${entry.status}`)}
                </Typography>
              </li>
            ))}
          </ul>
        )}
      </Attachments>
    </section>
  )
}
