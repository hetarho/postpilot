import { clipState, type ClipProject, type ClipState } from '@/entities/clip-project'
import { clipPreparationScreens, type ClipPreparationScreen } from '@/features/edit-clip-project'
import { LIFECYCLE_STATIONS, lifecycleStationLabel, type LifecycleStation } from '@/shared/config'
import { laterStep, rememberStep, rememberedStep } from '@/shared/lib'

export type ClipStep = LifecycleStation

/** The project's lifecycle as the five shared stations (CLIP-36, THEME-39). One list, so the bar
 *  and the panels cannot drift, and the same short names the post editor runs (→POST-44). */
export function clipSteps(): ReadonlyArray<{ value: ClipStep; label: string }> {
  return LIFECYCLE_STATIONS.map((value) => ({ value, label: lifecycleStationLabel(value) }))
}

export function clipStepLabel(step: ClipStep): string {
  return lifecycleStationLabel(step)
}

const BY_STATE: Record<Exclude<ClipState, 'draft' | 'refining'>, ClipStep> = {
  confirmed: 'finish',
  completed: 'finish',
  published: 'finish',
}

/** The step a project's persisted facts put it in (CLIP-36): nothing new is persisted, so a
 *  reload, the list badge and this screen cannot disagree.
 *
 *  - a confirmed or finalized project opens ⑤ 완성;
 *  - an unconfirmed one holding an edit plan (or a render of one) opens ④ 다듬기;
 *  - one holding a storyline and no plan opens ③ 스토리라인;
 *  - one holding observations only opens ② 관찰;
 *  - any other opens ① 생성. */
export function stepForProject(project: ClipProject): ClipStep {
  const state = clipState(project)
  if (state !== 'draft' && state !== 'refining') return BY_STATE[state]
  if (project.editPlanRevision > 0 || project.result) return 'refine'
  if (project.storyline) return 'storyline'
  if (hasObservations(project)) return 'observe'
  return 'generate'
}

/** Whether the project holds stored observations of at least one source (CLIP-234). */
function hasObservations(project: ClipProject): boolean {
  return project.observations?.status === 'available' && project.observations.sources.length > 0
}

/** ①'s first screen: a project holding an instruction, a source or a running job opens on 확인,
 *  any other on 영상 종류 (CLIP-225). */
export function preparationOpening(material: {
  instruction?: string
  sources: number
  running: boolean
}): 'review' | 'kind' {
  return material.instruction?.trim() || material.sources > 0 || material.running
    ? 'review'
    : 'kind'
}

/** The step a project was last shown on, kept per account and project on this browser only
 *  (CLIP-36, THEME-39); storage that throws or holds an unknown value reads as none. */
const memoryKey = (ownerId: string, clipId: string) => `postpilot:clip-step:${ownerId}:${clipId}`

export function rememberedClipStep(ownerId: string, clipId: string): ClipStep | undefined {
  if (!ownerId || !clipId) return undefined
  return rememberedStep(memoryKey(ownerId, clipId), LIFECYCLE_STATIONS)
}

export function rememberClipStep(ownerId: string, clipId: string, step: ClipStep): void {
  if (ownerId && clipId) rememberStep(memoryKey(ownerId, clipId), step)
}

/** The furthest step the project has reached: the later of its facts' step and the one it was
 *  last shown on here. It opens there, and every station up to it is a button on the row. */
export function reachedClipStep(ownerId: string, project: ClipProject): ClipStep {
  return laterStep(
    LIFECYCLE_STATIONS,
    stepForProject(project),
    rememberedClipStep(ownerId, project.id),
  )
}

/** One segment of the clip's guided row: ①'s preparation screens, then the stations after it. */
export type ClipFlowStep = ClipPreparationScreen | Exclude<ClipStep, 'generate'>

/** The clip's ONE guided row (CLIP-36, CLIP-225): ①'s screens as its first segments — 요청 only
 *  while sponsored — then 관찰 · 스토리라인 · 다듬기 · 완성 under the shared short names. */
export function clipFlowSteps(
  campaign: boolean,
  screenLabel: (screen: ClipPreparationScreen) => string,
): ReadonlyArray<{ value: ClipFlowStep; label: string }> {
  return [
    ...clipPreparationScreens(campaign).map((value) => ({ value, label: screenLabel(value) })),
    ...clipSteps().filter(
      (each): each is { value: Exclude<ClipStep, 'generate'>; label: string } =>
        each.value !== 'generate',
    ),
  ]
}

export function isPreparationScreen(
  campaign: boolean,
  value: ClipFlowStep,
): value is ClipPreparationScreen {
  return (clipPreparationScreens(campaign) as readonly string[]).includes(value)
}

/** The segment on screen: inside ① the preparation cursor, 요청 reading as 영상 once 체험단 글 is
 *  off (as the guide draws it), otherwise the station. */
export function clipFlowCurrent(
  campaign: boolean,
  step: ClipStep,
  screen: ClipPreparationScreen,
): ClipFlowStep {
  if (step !== 'generate') return step
  return isPreparationScreen(campaign, screen) ? screen : 'sources'
}

/** Whether a reached segment ahead may be entered now (THEME-56): never past a screen `held`
 *  names — the seam 내용's required answers fill (CLIP-225) — and never a station of an
 *  unminted project. */
export function canEnterClipFlowStep(
  steps: ReadonlyArray<{ value: ClipFlowStep }>,
  current: ClipFlowStep,
  target: ClipFlowStep,
  { minted, held = {} }: { minted: boolean; held?: Partial<Record<ClipPreparationScreen, string>> },
): boolean {
  const from = steps.findIndex((each) => each.value === current)
  const to = steps.findIndex((each) => each.value === target)
  if (to < 0) return false
  if (!minted && (LIFECYCLE_STATIONS as readonly string[]).includes(target)) return false
  return !steps
    .slice(Math.max(0, from), to)
    .some((each) => !!held[each.value as ClipPreparationScreen])
}
