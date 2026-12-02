import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CLIP_BROWSER_ANALYSIS_PREPARATION, CLIP_BROWSER_COMPOSITION } from '@/entities/clip-design'
import {
  clipRenderNeedsAudio,
  useClipBrowserRenderCapability,
  type ClipBrowserRenderCapability,
} from '@/entities/clip-preview'
import {
  CLIP_BROWSER_ANALYSIS_PROFILE,
  useReorderClipSources,
  useClipSourceCalls,
  type ClipProject,
  type ClipRenderKind,
} from '@/entities/clip-project'
import { clipRegionElementId, clipRegionRows } from '@/entities/clip-plan'
import { isTerminal, progressLabel, progressRatio } from '@/entities/generation-job'
import { useMyPlan, hasServerExportAccess } from '@/entities/plan'
import { useClipCorrection } from '@/features/correct-clip'
import { useCancelClip } from '@/features/cancel-clip'
import { discardClipDraftQueue, useClipDraftSave } from '@/features/edit-clip-project'
import { discardClipStorylineQueue, flushClipStoryline } from '@/features/edit-clip-storyline'
import {
  discardClipRegionQueue,
  useClipRegionsEditor,
  type ClipRegionPlan,
} from '@/features/edit-clip-regions'
import { confirmationRefusal, useConfirmClip, useFinalizeClip } from '@/features/finalize-clip'
import { useGenerateClip } from '@/features/generate-clip'
import {
  discardClipObservationQueue,
  useClipObservationEditing,
} from '@/features/inspect-clip-observations'
import { usePrepareClipBrowser } from '@/features/prepare-clip-browser'
import { useBrowserRender } from '@/features/render-clip-browser'
import { useClipSourceBinding } from '@/features/bind-clip-source-item'
import { useClipSourceUpload } from '@/features/upload-clip-sources'
import {
  stepAfterJob,
  useDiscardQueueWhenFinalized,
  useSoundBatchHandoff,
  useUploadAttemptLifecycle,
} from './lifecycle'
import { requiredSourcesForStep, soundRetryAction } from './rules'
import { reachedClipStep, stepForProject, type ClipStep } from './steps'

/** Every hook the workspace runs on lives HERE, above the panels: the steps are panels of ONE
 *  mounted widget (CLIP-36), so changing step cannot remount the upload session, restart the job
 *  poll or throw away a correction draft the owner has not saved yet.
 *
 *  The return is handles — one object per concern — rather than a flat list of scalars: the
 *  workspace's ui and the correction feature both read what they need from the same shape, and
 *  a new field on one concern does not widen every signature between here and there. */
export function useClipWorkspace(ownerId: string, project: ClipProject) {
  const { t } = useTranslation('clips')
  const { myPlan } = useMyPlan()
  // Follow a lifecycle change immediately; a successful render stays in correction.
  // Manual tab selection otherwise stands until the derived step or a creation job changes.
  // It opens on the later of that and the step last shown on this browser (CLIP-36).
  const derived = stepForProject(project)
  const [step, setStep] = useState<ClipStep>(() => reachedClipStep(ownerId, project))
  const [followed, setFollowed] = useState(derived)
  if (followed !== derived) {
    setFollowed(derived)
    setStep(derived)
  }
  const [uploadAllowed, setUploadAllowed] = useState(false)
  // The settings' autosave is watched HERE, not inside ①: the queue outlives the panel, so a save
  // in flight or failing has to stay on the line while the owner is on ② or ③ (CLIP-39).
  const save = useClipDraftSave(project.id)
  const correction = useClipCorrection(ownerId, project)
  const plan = project.editing
  const required = requiredSourcesForStep(step, correction.draft, plan)
  const upload = useClipSourceUpload(project.id, required, !project.finalized)
  const binding = useClipSourceBinding(
    ownerId,
    project,
    upload.entries.map((entry) => ({
      fingerprint: entry.metadata.fingerprint,
      sourceId: entry.sourceId,
    })),
  )
  useSoundBatchHandoff(correction.soundBatch, upload.acceptSoundBatch)
  const sourceCalls = useClipSourceCalls()
  const analysis = usePrepareClipBrowser({
    ownerId,
    projectId: project.id,
    selectionKey: JSON.stringify([
      project.editPlanRevision,
      upload.readyBatch?.id ?? upload.attempt?.batchId,
      upload.entries.map((entry) => [entry.sourceId, entry.metadata.fingerprint]),
    ]),
    job: project.latestJob,
    resolveAccess: async (sourceId, fingerprint, signal) => {
      signal.throwIfAborted()
      const entry = upload.entries.find(
        (entry) => entry.sourceId === sourceId && entry.metadata.fingerprint === fingerprint,
      )
      if (!entry) throw new Error('CLIP_SOURCE_UNAVAILABLE')
      if (entry.file) return { kind: 'blob', blob: entry.file }
      const capability = await sourceCalls.playback(project.id, sourceId, fingerprint, signal)
      signal.throwIfAborted()
      if (Date.parse(capability.expiresAt) <= Date.now()) throw new Error('CLIP_SOURCE_EXPIRED')
      return { kind: 'url', url: capability.url }
    },
  })
  const preparationRoute =
    CLIP_BROWSER_ANALYSIS_PREPARATION.qualified &&
    CLIP_BROWSER_ANALYSIS_PREPARATION.profile === CLIP_BROWSER_ANALYSIS_PROFILE
      ? 'browser'
      : 'server'
  const generation = useGenerateClip(
    ownerId,
    project,
    upload.attempt?.jobId,
    analysis.preparation,
    preparationRoute,
  )
  const ownership = {
    begin: upload.beginAttempt,
    owned: upload.markOwned,
    rejected: upload.rejectAttempt,
  }
  const browser = useBrowserRender(
    ownerId,
    project.id,
    project.editPlanRevision,
    !!project.finalized,
  )
  const job = generation.job
  // A project that already has a plan stays in the refining lifecycle throughout another
  // storyline/generation run. Follow the successful job too, so a finished run carries the owner
  // to the step showing its result when the focused run view closes: ③ after a storyline, ④
  // after a plan (CLIP-234).
  const [followedJob, setFollowedJob] = useState({
    id: project.latestJob?.id,
    status: project.latestJob?.status,
  })
  if (job && (followedJob.id !== job.id || followedJob.status !== job.status)) {
    setFollowedJob({ id: job.id, status: job.status })
    const landing = job.status === 'done' ? stepAfterJob(job.kind) : undefined
    if (landing) setStep(landing)
  }
  const encoderCapability = useClipBrowserRenderCapability(
    project.ratio,
    clipRenderNeedsAudio(correction.draft),
  )
  // Browser final rendering is released separately from the device's encoders (ARCH-68): until
  // its readiness record qualifies, the server refuses the start, so the option is refused by
  // name here and the server leads, as T707 did for analysis preparation (CLIP-155).
  const browserCapability: ClipBrowserRenderCapability | undefined =
    CLIP_BROWSER_COMPOSITION.qualified
      ? encoderCapability.data
      : { available: false, reason: 'unqualified' }
  useUploadAttemptLifecycle(job, upload)
  const uploading = ['reading', 'uploading', 'cancelling'].includes(upload.phase)
  // While the plan draws a region, its rows are the active slots' words, and a slot typed in ②'s
  // storyline block is the same edit the correction's own row fields make (CLIP-188).
  const regionPlan: ClipRegionPlan | undefined = plan
    ? {
        rows: (kind) => clipRegionRows(correction.draft, kind),
        savedRows: (kind) => clipRegionRows(correction.saved, kind),
        setRow: (kind, index, text) => {
          const id = clipRegionElementId(kind)
          const element = correction.draft.elements?.find((t) => t.instanceId === id)
          if (!element) return
          correction.change(
            {
              type: 'text',
              id,
              patch: { rows: element.rows.map((r, i) => (i === index ? { ...r, text } : r)) },
            },
            `${id}:row-${index}`,
          )
        },
      }
    : undefined
  const regions = useClipRegionsEditor(ownerId, project, {
    plan: regionPlan,
    failures: [save.failure, correction.failure],
    readOnly: !!project.finalized || generation.busy,
    before: () => save.flush(true),
  })
  /** ②'s corrections to the observed scenes: read-only while a job runs or once finalized
   *  (CLIP-235, CLIP-160), and flushed by every committing action (CLIP-39). */
  const observationEditing = useClipObservationEditing(
    ownerId,
    project,
    !!project.finalized || generation.busy,
  )
  /** The storyline's own autosave, which a build or a request from it must not outrun. */
  const storyline = {
    flush: (failFast = false) => flushClipStoryline(project.id, failFast),
  }
  /** Every queue the owner types into, in the order their writes depend on each other: the
   *  settings (a preset reshapes the regions), the region slots (they project into the plan),
   *  the observation corrections (every writing call reads them), the storyline (이 스토리로 만들기 builds from the saved one), then the correction, whose
   *  revision is what a committing action runs against (CLIP-39, CLIP-188). An invalid slot or
   *  plan refuses the action and keeps its error. */
  const flushAll = async (failFast = false) => {
    await save.flush(failFast)
    await regions.flush(failFast)
    await observationEditing.flush(failFast)
    await storyline.flush(failFast)
    return correction.flush()
  }
  const finalization = useFinalizeClip(ownerId, project, () => flushAll(true))
  // 확정하기 flushes every queue, confirms the saved revision and carries the owner to ③ at once
  // (CLIP-75), where the one-shot request starts the browser render (CLIP-153).
  const [startRenderOnFinish, setStartRenderOnFinish] = useState(false)
  const confirm = useConfirmClip({
    ownerId,
    project,
    flush: () => flushAll(true),
    onConfirmed: () => {
      setStartRenderOnFinish(true)
      setStep('finish')
      window.scrollTo(0, 0)
    },
  })
  const cancellation = useCancelClip(ownerId, project.id, job)
  // A revision runs WITHOUT the focused job view: it rewrites the plan the owner
  // is looking at, and ② is where that change shows up (CLIP-131). Every other
  // clip job still takes the whole screen (CLIP-78).
  // ② owns a revision and a storyline request: both run with ② on screen (CLIP-131, CLIP-181).
  const revising =
    (job?.kind === 'revise_clip' ||
      job?.kind === 'revise_storyline_clip' ||
      job?.kind === 'speech_clip') &&
    !isTerminal(job)
  const writingUploadText = job?.kind === 'clip_upload_text' && !isTerminal(job)
  const focused =
    !project.finalized && (generation.busy || analysis.busy) && !revising && !writingUploadText
  const pending =
    generation.busy ||
    analysis.busy ||
    uploading ||
    finalization.busy ||
    confirm.pending ||
    browser.busy
  useDiscardQueueWhenFinalized(project.id, project.finalized, discardClipDraftQueue)
  useDiscardQueueWhenFinalized(project.id, project.finalized, discardClipRegionQueue)
  useDiscardQueueWhenFinalized(project.id, project.finalized, discardClipStorylineQueue)
  useDiscardQueueWhenFinalized(project.id, project.finalized, discardClipObservationQueue)
  const reorderSources = useReorderClipSources()
  const localSources = upload.entries.map((entry) => {
    const lease = {
      version: 1 as const,
      availability: entry.availability,
      retentionExpiresAt: entry.retentionExpiresAt,
      playbackError: entry.playbackError,
      batchId: entry.batchId,
      confirmed: entry.confirmed,
    }
    return {
      sourceId: entry.sourceId,
      file: entry.file,
      fingerprint: entry.metadata.fingerprint,
      url: entry.previewURL,
      retainedAccess:
        entry.playbackGeneration === undefined
          ? undefined
          : {
              generation: entry.playbackGeneration,
              state: JSON.stringify([
                lease.availability,
                lease.retentionExpiresAt,
                lease.playbackError,
              ]),
              lease,
            },
    }
  })
  /** Everything a run has to say while it owns the screen. */
  const run = {
    focused,
    job,
    cancellation,
    progress: job ? progressRatio(job) : undefined,
    title: cancellation.cancelling
      ? t('cancellation.cancelling')
      : job
        ? analysis.jobId === job.id && job.stage === 'prepare'
          ? t('analysisPreparation.verifying')
          : progressLabel(job)
        : t('generation.running'),
  }
  const sources = {
    upload,
    binding,
    required,
    localSources,
    resolvePlayback: upload.ensurePlayback,
    allowed: uploadAllowed,
    allow: setUploadAllowed,
    sound: {
      value: correction.soundValue,
      change: correction.setSourceSound,
      disabled: pending || !!project.finalized,
      pending: correction.pending,
      failed: correction.hasUnsavedSound && !!correction.failure,
      retry: soundRetryAction(correction),
    },
    // The order the footage plays in when no instruction directs otherwise (CLIP-136). It is
    // stored on the batch, so the refreshed batch is what the strip then shows.
    order: {
      // Arranging is refused while a generation runs or after finalization; an upload in flight
      // is not a reason, since the strip itself hides the control until the footage is there.
      disabled: generation.busy || browser.busy || finalization.busy || !!project.finalized,
      change: (sourceIds: string[]) => {
        const batchId = upload.readyBatch?.id
        if (!batchId) return
        void reorderSources({ projectId: project.id, batchId, sourceIds }).then(
          upload.acceptSourceOrder,
        )
      },
    },
  }
  const render = {
    browser,
    capability: browserCapability,
    // A slot whose words its preset cannot draw holds every committing action (CLIP-188).
    ready:
      !!upload.readyBatch && correction.revision === project.editPlanRevision && !regions.invalid,
    pending: generation.starting || browser.busy,
    lastKind: project.lastRenderKind,
    current:
      !!project.result && !correction.dirty && project.renderedPlanRevision === correction.revision,
    serverWindow: myPlan?.serverExportWindow,
    serverPlan: myPlan?.plan,
    serverEntitled: hasServerExportAccess(myPlan),
    // A revision states its own refusal beside its composer: the dock's alert is about the
    // work ② committed.
    failure: job?.kind === 'revise_clip' ? undefined : generation.failure,
    /** A server render that stopped, for ③'s step bar and its 다시 렌더 (CLIP-153). */
    server:
      job?.kind === 'render_clip' && (job.status === 'failed' || job.status === 'cancelled')
        ? { outcome: job.status as 'failed' | 'cancelled', failure: generation.failure }
        : undefined,
    // The draft's queue is flushed BEFORE the render starts, so the render always runs against
    // the revision the server took rather than against one the owner has since typed past
    // (CLIP-39). A failed save stops the start; the status line already says so.
    start: (kind: ClipRenderKind) => {
      if (correction.pending || browser.busy) return
      if (kind === 'browser') {
        if (!browserCapability?.available || !upload.readyBatch) return
        void browser.start({
          batchId: upload.readyBatch.id,
          localSources,
          resolvePlayback: upload.ensurePlayback,
          flush: () => flushAll(true),
        })
        return
      }
      void flushAll(true)
        .then((revision) =>
          generation.render(
            upload.readyBatch,
            revision,
            ownership,
            !!project.result &&
              project.result.renderKind === 'server' &&
              project.renderedPlanRevision === revision &&
              !correction.dirty,
          ),
        )
        .catch(() => undefined)
    },
  }
  const revision = {
    job,
    revising,
    // A revision is refused while any other clip job holds the project, and after finalization;
    // its own run is not a reason, since the composer then shows that run instead of the field.
    disabled:
      uploading ||
      finalization.busy ||
      browser.busy ||
      regions.invalid ||
      (generation.busy && !revising),
    // The same chain a generation runs before it starts (CLIP-39): the writer answers from the
    // SAVED plan, so an unflushed edit would be silently dropped from what it rewrites.
    flush: () => flushAll(),
    cancellation,
  }
  /** 확정하기 and why it is held: what this page knows first — work in flight, a draft the
   *  validation refuses — then the saved project's verdict (CLIP-75). */
  const confirmation = {
    action: confirm,
    refusal:
      uploading || generation.busy || browser.busy || finalization.busy
        ? ('busy' as const)
        : !correction.validation?.valid || regions.invalid
          ? ('invalid_plan' as const)
          : confirmationRefusal(project, { unsaved: correction.dirty }),
  }
  const observations = {
    editing: observationEditing,
    localSources,
    resolvePlayback: upload.ensurePlayback,
    /** Adding a cut from recorded evidence is ②'s, and only while nothing else holds the plan. */
    addCut:
      step === 'refine' && !pending && plan?.plan.nativeComposition ? correction.addCut : undefined,
    draftPlan: step === 'refine' ? correction.draft : undefined,
    soundOf: (selection: { source: { id: string; fingerprint: string } }) =>
      upload.readyBatch?.sources.find(
        (source) =>
          source.id === selection.source.id &&
          source.metadata.fingerprint === selection.source.fingerprint,
      )?.retainOriginalAudio,
  }
  // The one status line hears the region slots' save as it hears the settings' (CLIP-38): a
  // failing save first, then whichever is saying something.
  const saves = [save, regions.status, observationEditing.status]
  const saveStatus =
    saves.find((status) => status.failing) ?? saves.find((status) => status.label) ?? save
  return {
    project,
    ownerId,
    plan,
    step: { value: step, set: setStep },
    save,
    saveStatus,
    flushAll,
    regions,
    storyline,
    correction,
    generation: {
      ...generation,
      busy: generation.busy || analysis.busy,
      starting: generation.starting || analysis.busy,
      ownership,
      analysis,
    },
    sources,
    render,
    revision,
    observations,
    finalization,
    confirmation,
    finish: {
      startRender: startRenderOnFinish,
      handled: () => setStartRenderOnFinish(false),
    },
    run,
    pending,
    uploading,
  }
}

export type ClipWorkspace = ReturnType<typeof useClipWorkspace>
