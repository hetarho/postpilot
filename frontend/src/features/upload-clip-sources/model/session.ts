import { appFailureFromConnect } from '@/shared/api'
import type {
  ClipSourceAvailability,
  ClipSourceBatch,
  ClipSourceMetadata,
  ReadyClipBatch,
} from '@/entities/clip-project'

export interface SourcePipeline {
  retained?(projectId: string, signal?: AbortSignal): Promise<ClipSourceBatch[]>
  playback?(
    projectId: string,
    id: string,
    fingerprint: string,
    signal?: AbortSignal,
  ): Promise<{ url: string; expiresAt: string }>
  read(files: readonly File[], signal: AbortSignal): Promise<ClipSourceMetadata[]>
  reserve(
    projectId: string,
    manifest: ClipSourceMetadata[],
    signal?: AbortSignal,
  ): Promise<{
    batch: ClipSourceBatch
    uploads: Array<{ sourceId: string; putUrl: string; headers: Record<string, string> }>
  }>
  put(
    url: string,
    headers: Record<string, string>,
    file: File,
    progress: (percent: number) => void,
    signal: AbortSignal,
  ): Promise<void>
  confirm(batchId: string, sourceId: string, signal?: AbortSignal): Promise<ClipSourceBatch>
  discard(batchId: string): Promise<void>
  createURL(file: File): string
  revokeURL(url: string): void
}
export interface LocalClipSource {
  file?: File
  sourceId?: string
  batchId?: string
  current?: boolean
  retainOriginalAudio?: boolean
  retentionExpiresAt?: string
  playbackExpiresAt?: string
  /** Runtime publication history; never part of a retained manifest or plan. */
  playbackGeneration?: number
  availability?: ClipSourceAvailability
  playbackError?: 'expired' | 'missing' | 'unavailable'
  previewURL: string
  metadata: ClipSourceMetadata
  percent: number
  confirmed: boolean
}
export interface ClipUploadState {
  phase:
    | 'idle'
    | 'reading'
    | 'uploading'
    | 'ready'
    | 'accepting'
    | 'owned'
    | 'finished'
    | 'cancelling'
    | 'failed'
  entries: readonly LocalClipSource[]
  summaries?: readonly { filename: string; status: 'done' | 'failed' | 'cancelled' }[]
  attempt?: { batchId: string; jobId?: string }
  readyBatch?: ReadyClipBatch
  error?: unknown
}

export class ClipSourceAccessError extends Error {
  constructor(public readonly reason: 'expired' | 'missing' | 'unavailable') {
    super(`Clip source ${reason}`)
  }
}

const activeSessions = new Set<ClipSourceSession>()
/** Logout/expired authentication releases runtime media immediately, before navigation. */
export function discardClipSourceSessions() {
  for (const session of activeSessions) session.dispose()
}

/** A page-owned session, never a singleton or a query-cache value. */
export class ClipSourceSession {
  private active = false
  private epoch = 0
  private mediaEpoch = 0
  private soundEpoch = 0
  private playbackController = new AbortController()
  private controller?: AbortController
  private batchId?: string
  private requiredFingerprints?: readonly string[]
  private lastFinishedJob?: string
  private refreshing?: Promise<void>
  private playbackRequests = new Map<string, Promise<string>>()
  private playbackRetried = new Set<string>()
  private retainedController?: AbortController
  private attempt?: { batch: ReadyClipBatch; epoch: number; jobId?: string }
  private entries = new Map<string, LocalClipSource>()
  private listeners = new Set<() => void>()
  private state: ClipUploadState = { phase: 'idle', entries: [] }
  constructor(
    private projectId: string,
    private pipeline: SourcePipeline,
  ) {}
  getSnapshot = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  activate() {
    this.active = true
    if (this.playbackController.signal.aborted) this.playbackController = new AbortController()
    activeSessions.add(this)
    void this.refreshRetained()
  }
  requireSources(fingerprints: readonly string[] | undefined) {
    this.requiredFingerprints = fingerprints
    void this.refreshRetained()
  }

  refreshRetained = (): Promise<void> => {
    if (!this.active || !this.pipeline.retained || this.attempt || this.controller)
      return Promise.resolve()
    if (this.refreshing) return this.refreshing
    const epoch = this.epoch
    const soundEpoch = this.soundEpoch
    const controller = new AbortController()
    this.retainedController?.abort()
    this.retainedController = controller
    const request = (async () => {
      try {
        const batches = await this.pipeline.retained!(this.projectId, controller.signal)
        if (!this.current(epoch) || this.attempt || soundEpoch !== this.soundEpoch) return
        const current = batches.find((b) => b.current)
        const seen = new Set<string>()
        for (const batch of [...batches].sort((a, b) => Number(b.current) - Number(a.current)))
          for (const source of batch.sources) {
            const fp = source.metadata.fingerprint
            if (seen.has(fp)) continue
            seen.add(fp)
            const prior = this.entries.get(fp)
            this.entries.set(fp, {
              ...prior,
              metadata: source.metadata,
              sourceId: source.id,
              batchId: batch.id,
              current: batch.current,
              retainOriginalAudio: source.retainOriginalAudio,
              previewURL:
                prior?.file || prior?.sourceId === source.id ? (prior?.previewURL ?? '') : '',
              playbackGeneration:
                prior && (prior.file || prior.sourceId === source.id)
                  ? prior.playbackGeneration
                  : 0,
              percent: source.state === 'ready' ? 100 : 0,
              confirmed: source.state === 'ready',
              retentionExpiresAt: source.retentionExpiresAt,
              availability: source.availability,
            })
          }
        for (const [fp, entry] of this.entries)
          if (!seen.has(fp) && !entry.file) this.entries.delete(fp)
        const needed =
          this.requiredFingerprints ?? current?.sources.map((s) => s.metadata.fingerprint) ?? []
        const ready =
          current?.state === 'ready' &&
          needed.length > 0 &&
          needed.every((fp) =>
            current.sources.some(
              (source) =>
                source.metadata.fingerprint === fp &&
                source.availability === 'available' &&
                !!source.retentionExpiresAt &&
                Date.parse(source.retentionExpiresAt) > Date.now(),
            ),
          )
        this.batchId = current?.id
        this.publish(
          ready
            ? 'ready'
            : current?.state === 'consuming' && !!this.lastFinishedJob
              ? 'finished'
              : 'idle',
          {
            ...(ready ? { readyBatch: { ...current, state: 'ready' } } : {}),
            summaries: this.state.summaries,
          },
        )
      } catch (error) {
        if (this.current(epoch) && !controller.signal.aborted)
          this.publish(this.state.phase, { readyBatch: this.state.readyBatch, error })
      }
    })().finally(() => {
      if (this.refreshing === request) this.refreshing = undefined
    })
    this.refreshing = request
    return request
  }
  acceptSoundBatch = (batch: ClipSourceBatch) => {
    if (!this.active || batch.projectId !== this.projectId) return
    this.soundEpoch++
    for (const source of batch.sources) {
      const entry = this.entries.get(source.metadata.fingerprint)
      if (entry?.batchId !== batch.id || entry.sourceId !== source.id) continue
      this.entries.set(source.metadata.fingerprint, {
        ...entry,
        retainOriginalAudio: source.retainOriginalAudio,
        retentionExpiresAt: source.retentionExpiresAt,
        availability: source.availability,
      })
    }
    this.publish(this.state.phase, {
      summaries: this.state.summaries,
      error: this.state.error,
      readyBatch:
        this.state.readyBatch?.id === batch.id && batch.state === 'ready'
          ? { ...batch, state: 'ready' }
          : this.state.readyBatch,
    })
  }
  /** The order the owner arranged the footage in, as the server now holds it
   *  (CLIP-136). The entries are rebuilt in that order; a local file the batch
   *  does not name keeps its place at the end. */
  acceptSourceOrder = (batch: ClipSourceBatch) => {
    if (!this.active || batch.projectId !== this.projectId) return
    const ordered = new Map<string, LocalClipSource>()
    for (const source of batch.sources) {
      const entry = this.entries.get(source.metadata.fingerprint)
      if (entry) ordered.set(source.metadata.fingerprint, entry)
    }
    for (const [fingerprint, entry] of this.entries)
      if (!ordered.has(fingerprint)) ordered.set(fingerprint, entry)
    this.entries = ordered
    this.publish(this.state.phase, {
      summaries: this.state.summaries,
      error: this.state.error,
      readyBatch:
        this.state.readyBatch?.id === batch.id && batch.state === 'ready'
          ? { ...batch, state: 'ready' }
          : this.state.readyBatch,
    })
  }
  /** The owner's own 다시 시도: a press starts a fresh acquisition even when the one automatic
   *  refresh `ensurePlayback(…, true)` allows was already spent, so a source whose access failed
   *  during an outage recovers once the network does; automatic refreshes stay bounded to one. */
  retryPlayback = (fingerprint: string): Promise<string> => {
    this.playbackRetried.delete(fingerprint)
    return this.ensurePlayback(fingerprint, true)
  }
  ensurePlayback = (fingerprint: string, refresh = false): Promise<string> => {
    const entry = this.entries.get(fingerprint)
    // A reopened editor may request pixels while its retained manifest is still
    // loading. Wait for that owned read without treating missing metadata as a
    // permanent playback failure or starting another request.
    if (this.active && !entry && this.refreshing) {
      const epoch = this.mediaEpoch
      return this.refreshing.then(() => {
        if (!this.active || epoch !== this.mediaEpoch || !this.entries.has(fingerprint))
          throw new ClipSourceAccessError('unavailable')
        return this.ensurePlayback(fingerprint, refresh)
      })
    }
    if (!this.active || !entry) return Promise.reject(new ClipSourceAccessError('unavailable'))
    if (entry.file && entry.previewURL) return Promise.resolve(entry.previewURL)
    let authorityError: unknown
    try {
      this.checkRetainedAccess(entry)
    } catch (error) {
      authorityError = error
    }
    if (!authorityError && this.playbackRequests.has(fingerprint))
      return this.playbackRequests.get(fingerprint)!
    if (
      !authorityError &&
      !refresh &&
      entry.previewURL &&
      entry.playbackExpiresAt &&
      Date.parse(entry.playbackExpiresAt) > Date.now()
    )
      return Promise.resolve(entry.previewURL)
    const epoch = this.mediaEpoch
    const currentMedia = () => this.active && epoch === this.mediaEpoch
    let resolveRequest!: (url: string) => void, rejectRequest!: (error: unknown) => void
    const request = new Promise<string>((resolve, reject) => {
      resolveRequest = resolve
      rejectRequest = reject
    }).finally(() => {
      if (this.playbackRequests.get(fingerprint) === request)
        this.playbackRequests.delete(fingerprint)
    })
    // Own the pending slot before synchronous authority/quota refusals publish.
    this.playbackRequests.set(fingerprint, request)
    const currentRequest = () =>
      currentMedia() && this.playbackRequests.get(fingerprint) === request
    void (async () => {
      try {
        if (authorityError) throw authorityError
        if (refresh) {
          if (this.playbackRetried.has(fingerprint)) throw new ClipSourceAccessError('unavailable')
          this.playbackRetried.add(fingerprint)
        }
        const capability = await this.pipeline.playback!(
          this.projectId,
          entry.sourceId!,
          fingerprint,
          this.playbackController.signal,
        )
        if (!currentMedia()) throw new ClipSourceAccessError('unavailable')
        const current = this.entries.get(fingerprint)
        if (!current || current.sourceId !== entry.sourceId)
          throw new ClipSourceAccessError('unavailable')
        this.checkRetainedAccess(current)
        if (!currentRequest()) throw new ClipSourceAccessError('unavailable')
        this.entries.set(fingerprint, {
          ...current,
          previewURL: capability.url,
          playbackGeneration: this.nextPlaybackGeneration(current, capability.url),
          playbackExpiresAt: capability.expiresAt,
          playbackError: undefined,
        })
        this.publish(this.state.phase, {
          readyBatch: this.state.readyBatch,
          summaries: this.state.summaries,
        })
        return capability.url
      } catch (error) {
        const failure = appFailureFromConnect(error)
        const reason =
          error instanceof ClipSourceAccessError
            ? error.reason
            : failure.reason === 'CLIP_SOURCE_EXPIRED'
              ? 'expired'
              : failure.reason === 'CLIP_SOURCE_MISSING'
                ? 'missing'
                : 'unavailable'
        const current = this.entries.get(fingerprint)
        if (currentRequest() && current && current.sourceId === entry.sourceId) {
          this.entries.set(fingerprint, {
            ...current,
            previewURL: '',
            playbackError: reason,
            playbackGeneration: this.nextPlaybackGeneration(current, '', reason),
          })
          this.publish(this.state.phase, {
            readyBatch: this.state.readyBatch,
            summaries: this.state.summaries,
          })
        }
        throw new ClipSourceAccessError(reason)
      }
    })().then(resolveRequest, rejectRequest)
    return request
  }

  private checkRetainedAccess(entry: LocalClipSource) {
    if (!entry.sourceId || !this.pipeline.playback) throw new ClipSourceAccessError('unavailable')
    if (
      !entry.retentionExpiresAt ||
      Date.parse(entry.retentionExpiresAt) <= Date.now() ||
      ['expired', 'cleanup_pending'].includes(entry.availability ?? '')
    )
      throw new ClipSourceAccessError('expired')
    if (entry.availability === 'missing') throw new ClipSourceAccessError('missing')
  }
  private nextPlaybackGeneration(
    entry: LocalClipSource,
    url: string,
    error?: LocalClipSource['playbackError'],
  ) {
    const generation = entry.playbackGeneration
    if (generation === undefined || !Number.isSafeInteger(generation) || generation < 0)
      return undefined
    if (entry.previewURL === url && entry.playbackError === error) return generation
    const next =
      generation === 0 && !entry.previewURL && !entry.playbackError && url && !error
        ? 1
        : Math.max(2, generation + 1)
    return Number.isSafeInteger(next) ? next : undefined
  }

  private publish(
    phase: ClipUploadState['phase'],
    extras: Pick<ClipUploadState, 'readyBatch' | 'error' | 'summaries'> = {},
  ) {
    this.state = {
      phase,
      entries: [...this.entries.values()],
      ...extras,
      ...(this.attempt
        ? { attempt: { batchId: this.attempt.batch.id, jobId: this.attempt.jobId } }
        : {}),
    }
    if (this.active) for (const listener of this.listeners) listener()
  }
  private clearFiles() {
    this.mediaEpoch++
    this.playbackController.abort()
    this.playbackController = new AbortController()
    this.playbackRequests.clear()
    for (const entry of this.entries.values())
      if (entry.file) this.pipeline.revokeURL(entry.previewURL)
    this.playbackRetried.clear()
    this.entries.clear()
  }
  private current(token: number) {
    return this.active && token === this.epoch
  }
  dispose() {
    this.active = false
    activeSessions.delete(this)
    this.epoch++
    this.controller?.abort()
    this.controller = undefined
    this.retainedController?.abort()
    this.refreshing = undefined
    this.clearFiles()
    this.playbackController.abort()
    this.batchId = undefined
    this.attempt = undefined
    this.publish('idle')
    for (const listener of this.listeners) listener()
    // No asynchronous discard from unmount/unload. The server's lease and orphan sweep own it.
  }
  /** Freeze selection before sending a start: a lost response must not expose cancel. */
  beginAttempt(batchId: string) {
    const batch = this.state.readyBatch
    if (!this.active || this.attempt || !batch || batch.id !== batchId) return false
    this.controller = undefined
    this.attempt = { batch, epoch: ++this.epoch }
    this.publish('accepting')
    return true
  }
  markOwned(batchId: string, jobId: string) {
    if (
      !this.active ||
      !jobId ||
      this.attempt?.batch.id !== batchId ||
      this.attempt.epoch !== this.epoch ||
      (this.attempt.jobId && this.attempt.jobId !== jobId)
    )
      return
    this.attempt.jobId = jobId
    this.batchId = undefined
    this.publish('owned')
  }
  /** Only a definite pre-acceptance refusal makes a batch selectable again. */
  rejectAttempt(batchId: string) {
    if (
      !this.active ||
      this.attempt?.batch.id !== batchId ||
      this.attempt.jobId ||
      this.attempt.epoch !== this.epoch
    )
      return
    const batch = this.attempt.batch
    this.attempt = undefined
    this.publish('ready', { readyBatch: batch })
  }
  finishAttempt(jobId: string, status: 'done' | 'failed' | 'cancelled') {
    if (!this.active) return
    if (!this.attempt) {
      if (this.lastFinishedJob !== jobId) {
        this.lastFinishedJob = jobId
        void this.refreshRetained()
      }
      return
    }
    if (this.attempt.jobId !== jobId || this.attempt.epoch !== this.epoch) return
    this.lastFinishedJob = jobId
    const summaries = [...this.entries.values()].map((e) => ({
      filename: e.metadata.filename,
      status,
    }))
    this.epoch++
    this.controller?.abort()
    this.controller = undefined
    this.batchId = this.attempt.batch.id
    this.attempt = undefined
    this.publish('finished', { summaries })
    void this.refreshRetained()
  }
  async cancel() {
    if (!this.active || this.attempt) return
    const token = ++this.epoch
    this.controller?.abort()
    this.clearFiles()
    const batchId = this.batchId
    this.publish(batchId ? 'cancelling' : 'idle')
    if (!batchId) return
    try {
      await this.pipeline.discard(batchId)
      if (this.current(token)) {
        this.batchId = undefined
        this.publish('idle')
      }
    } catch (error) {
      if (this.current(token)) this.publish('failed', { error })
    }
  }
  async select(files: readonly File[], validate?: (manifest: ClipSourceMetadata[]) => void) {
    if (!files.length || !this.active || this.attempt) return
    const token = ++this.epoch
    this.controller?.abort()
    const controller = new AbortController()
    this.controller = controller
    this.clearFiles()
    this.publish('reading')
    try {
      const manifest = await this.pipeline.read(files, controller.signal)
      if (!this.current(token)) return
      validate?.(manifest)
      for (const [index, metadata] of manifest.entries()) {
        const file = files[index]!
        this.entries.set(metadata.fingerprint, {
          file,
          previewURL: this.pipeline.createURL(file),
          playbackGeneration: 0,
          metadata,
          percent: 0,
          confirmed: false,
        })
      }
      this.publish('uploading')
      const reservation = await this.pipeline.reserve(this.projectId, manifest, controller.signal)
      if (!this.current(token)) {
        // An explicit cancel/replacement can beat reservation. If still on the page,
        // discard the newly learned id; an unloaded page leaves this to the server TTL.
        if (this.active) await this.pipeline.discard(reservation.batch.id)
        return
      }
      this.batchId = reservation.batch.id
      if (
        reservation.batch.projectId !== this.projectId ||
        reservation.batch.sources.length !== files.length ||
        reservation.uploads.length !== files.length
      )
        throw new Error('Invalid source reservation')
      let confirmed = reservation.batch
      for (const source of reservation.batch.sources) {
        const entry = this.entries.get(source.metadata.fingerprint)
        const upload = reservation.uploads.find((v) => v.sourceId === source.id)
        if (!entry?.file || !upload) throw new Error('Missing reserved source')
        // The last published `{ percent, state }`: an equal percent is a no-op only while
        // nothing else published in between (state identity), so no published state changes.
        let reported: { percent: number; state: ClipUploadState } | undefined
        await this.pipeline.put(
          upload.putUrl,
          upload.headers,
          entry.file,
          (percent) => {
            if (!this.current(token)) return
            if (reported?.percent === percent && reported.state === this.state) return
            this.entries.set(source.metadata.fingerprint, { ...entry, percent })
            this.publish('uploading')
            reported = { percent, state: this.state }
          },
          controller.signal,
        )
        if (!this.current(token)) return
        confirmed = await this.pipeline.confirm(reservation.batch.id, source.id, controller.signal)
        if (!this.current(token)) return
        const lease = confirmed.sources.find((v) => v.id === source.id)
        this.entries.set(source.metadata.fingerprint, {
          ...entry,
          sourceId: source.id,
          batchId: confirmed.id,
          current: confirmed.current,
          retainOriginalAudio: lease?.retainOriginalAudio,
          percent: 100,
          confirmed: true,
          retentionExpiresAt: lease?.retentionExpiresAt,
          availability: lease?.availability,
        })
        this.publish('uploading')
      }
      if (confirmed.id !== reservation.batch.id || confirmed.state !== 'ready')
        throw new Error('Sources are not ready')
      this.publish('ready', { readyBatch: { ...confirmed, state: 'ready' } })
      this.controller = undefined
    } catch (error) {
      if (!this.current(token)) return
      const batchId = this.batchId
      if (batchId) {
        try {
          await this.pipeline.discard(batchId)
          if (this.current(token)) this.batchId = undefined
        } catch {
          /* Keep the id so an explicit retry can discard again. */
        }
      }
      if (this.current(token)) {
        this.clearFiles()
        this.publish('failed', { error })
      }
    }
  }
}
