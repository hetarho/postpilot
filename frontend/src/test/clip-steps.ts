import { screen, within } from '@testing-library/react'

/** The clip workspace's one guided row (CLIP-36): ①'s screens, then the stations. A test still
 *  names the lifecycle by its stations, ① 생성 reading as its 확인 screen, the one a run starts
 *  from. */
const ROW = /^(클립 단계|Clip steps)$/
const STATIONS = [
  '관찰',
  '스토리라인',
  '다듬기',
  '완성',
  'Observe',
  'Storyline',
  'Refine',
  'Finish',
]
const segment = (name: string) => (name === '생성' ? '확인' : name === 'Create' ? 'Review' : name)

export const clipRow = () => screen.getByRole('navigation', { name: ROW })

/** The row's segment for a station, as a jump button. */
export const clipStep = (name: string) =>
  within(clipRow()).getByRole('button', { name: segment(name) })

export const findClipStep = async (name: string) =>
  within(await screen.findByRole('navigation', { name: ROW })).findByRole('button', {
    name: segment(name),
  })

/** The station on screen: a ① screen reads as 생성. */
export function currentClipStep(): string | undefined {
  const label = clipRow().querySelector('[aria-current="step"]')?.textContent ?? undefined
  if (!label || STATIONS.includes(label)) return label
  return /[가-힣]/.test(label) ? '생성' : 'Create'
}

/** The station on screen once the workspace has drawn its row. */
export async function findCurrentClipStep(): Promise<string | undefined> {
  await screen.findByRole('navigation', { name: ROW })
  return currentClipStep()
}

/** The step a clip was last shown on, kept on this browser (CLIP-36): a station the clip then
 *  counts as reached, so the row offers it. Set it before the workspace mounts. */
export function rememberClipStep(clipId: string, step: string, ownerId = 'alice') {
  window.localStorage.setItem(`postpilot:clip-step:${ownerId}:${clipId}`, step)
}
