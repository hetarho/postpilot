import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** Navigate the actual retained guide, `/clips/new`'s unminted one included. Finalized and
 *  focused-job views keep their own UI. */
export type ClipGuidePart =
  'kind' | 'requirements' | 'sources' | 'template' | 'content' | 'style' | 'note' | 'review'
const ROW = /^(클립 단계|Clip steps)$/
const LATER_STATIONS = /^(스토리라인|다듬기|완성|Storyline|Refine|Finish)$/
export async function clipGuideTo(part: ClipGuidePart) {
  await screen.findByRole('link', { name: /돌아가기|Back to/ })
  // The return link is also painted while GetClipProject is pending. Wait for the
  // actual workspace before deciding whether this creation has a retained guide.
  await waitFor(() => {
    if (screen.queryByRole('navigation', { name: ROW })) return
    throw new Error('Clip workspace is still loading')
  })
  const progress = screen.getByRole('navigation', { name: ROW })
  // The one row runs ①'s screens then the stations (CLIP-36); a later station than ② keeps its
  // own view, and from ② 관찰 the screens are one jump back.
  const current = progress.querySelector('[aria-current="step"]')?.textContent ?? ''
  if (LATER_STATIONS.test(current)) return
  const names: Record<ClipGuidePart, RegExp> = {
    kind: /^(영상 종류|Video type)$/,
    requirements: /^(요청|Requests)$/,
    sources: /^(영상|Footage)$/,
    template: /^(템플릿|Template)$/,
    content: /^(내용|Content)$/,
    style: /^(스타일|Style)$/,
    note: /^(덧붙임|Note)$/,
    review: /^(확인|Review)$/,
  }
  // A screen never reached is no control on the progress (THEME-56): walk there with the step
  // bar's forward action, as an owner does, then jump.
  for (let walked = 0; walked < 12; walked++) {
    const target = within(progress).queryByRole('button', { name: names[part] })
    if (target) {
      if (target.getAttribute('aria-current') !== 'step') await userEvent.click(target)
      return
    }
    const forward = screen
      .getAllByRole('button', {
        name: /^(다음|Next|건너뛰고 확인|Skip to review|확인하기|Review)$/,
      })
      .find((button) => !progress.contains(button))
    if (!forward) throw new Error(`no way forward to ${part}`)
    await userEvent.click(forward)
  }
  throw new Error(`never reached ${part}`)
}

/** ②'s step bar holds the generation actions (CLIP-40): pass ①'s 확인 and open ② 관찰. */
export async function clipGuideToActions() {
  await clipGuideTo('review')
  const progress = screen.getByRole('navigation', { name: ROW })
  const observe = within(progress).queryByRole('button', { name: /^(관찰|Observe)$/ })
  if (observe) {
    if (observe.getAttribute('aria-current') !== 'step') await userEvent.click(observe)
    return
  }
  // ② not reached yet: 확인's 다음 moves there without a call when nothing lacks an observation.
  const next = screen
    .queryAllByRole('button', { name: /^(다음|Next)$/ })
    .find((button) => !progress.contains(button))
  if (next) await userEvent.click(next)
}
