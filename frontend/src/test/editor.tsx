// The routed editor's shared test harness: the six EditorPage suites drive the same page, step by
// step, so the ways to reach a step, the brief and the dock fields live here once (ARCH-16).
import { cleanup, screen, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { initializeI18n } from '@/app/providers/i18n'
import { forgetLastTemplates } from '@/entities/template'
import { discardUploadBatches } from '@/features/upload-photos'
import type { FakeQualityReading } from './quality'

export const USER = { id: 'alice' }

const originalClipboard = navigator.clipboard

/** What every editor suite undoes after each case. `clearCaret` is a deep import, so each suite
 *  calls it beside this. */
export function resetEditorTest(): void {
  cleanup()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: originalClipboard })
  discardUploadBatches()
  // A template picked in one case is remembered for the account; the next case starts on none.
  forgetLastTemplates()
  initializeI18n('ko')
  vi.unstubAllGlobals()
}

/** The editor's ONE row of steps (POST-44): ① 생성's screens, then 관찰 · 스토리라인 · 다듬기 · 완성. */
export const POST_STEPS = /^(글 단계|Post steps)$/
const FORWARD = /^(다음|Next|확인하기|Review|건너뛰고 확인|Skip to review)$/
/** Presses a step of the row; a step never reached is no control (THEME-56), so the test walks
 *  there with the step bar's forward action first, as an owner does. */
async function walkTo(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  for (let walked = 0; walked < 14; walked++) {
    const progress = await screen.findByRole('navigation', { name: POST_STEPS })
    const target = within(progress).queryByRole('button', { name })
    if (target) {
      if (target.getAttribute('aria-current') !== 'step') await user.click(target)
      return
    }
    const forward = screen
      .getAllByRole('button', { name: FORWARD })
      .find((button) => !progress.contains(button))
    if (!forward) throw new Error(`no way forward to ${name}`)
    await user.click(forward)
  }
  throw new Error(`never reached ${name}`)
}

/** The editor is one mounted component showing its step panels, so a test reaches a panel the
 *  post's status did not open by pressing its step. ① 생성 is its screens on the row: pressing it
 *  opens 확인, the screen a run starts from. */
export async function openStep(user: ReturnType<typeof userEvent.setup>, label: string) {
  if (GENERATE_STEP.test(label)) return walkTo(user, GUIDE.review)
  await walkTo(user, new RegExp(`^${label}$`))
}

/** The step a post was last shown on, kept on this browser (POST-44): a station the post then
 *  counts as reached, so the row opens it. Set it before the editor mounts. */
export function rememberEditorStep(slug: string, step: string) {
  window.localStorage.setItem(`postpilot:editor-step:${USER.id}:${slug}`, step)
}

/** 요청 기술 보기 and 글 삭제하기 are rows of the editor's ⋯ menu (POST-27). */
export async function pressPostMenu(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('button', { name: /^(글 메뉴|Post menu)$/ }))
  await user.click(await screen.findByRole('menuitem', { name }))
}

/** The segment of the row that is the step on screen. */
export const currentStep = () =>
  within(screen.getByRole('navigation', { name: POST_STEPS }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('[aria-current="step"]'))
    .find(Boolean)?.textContent

/** 글 다듬기's one way out, 확정하기, is the big action of its step bar and finalizes at once
 *  (POST-56): no popover or modal stands between the press and the run. */
export async function finalize(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: '확정하기' }))
}

/** The writing brief — 관찰/작성 모델, 작성 A/B 후보, 목표 언어, 목표 분량 — lives behind ONE trigger
 *  (POST-51), a row of 글 생성's 확인 screen, so a test that drives any of them opens it first.
 *  말투 is a row of the same screen; 템플릿 is chosen on 내용. See `dockField` below. */
export const BRIEF_TRIGGER = /^(글쓰기 옵션|Writing options)$/
const GENERATE_STEP = /^(생성|Create)$/

/** Writing screens are reached through the progress buttons, on the 글 생성 step. */
export const GUIDE = {
  kind: /^(글 종류|Post type)$/,
  requirements: /^(요청|Guide)$/,
  template: /^(템플릿|Template)$/,
  story: /^(덧붙임|Extra)$/,
  photos: /^(사진|Photos)$/,
  details: /^(내용|Details)$/,
  review: /^(확인|Review)$/,
} as const
export async function guideTo(
  user: ReturnType<typeof userEvent.setup>,
  screenName: (typeof GUIDE)[keyof typeof GUIDE],
) {
  await walkTo(user, screenName)
}

export async function openBrief(user: ReturnType<typeof userEvent.setup>) {
  await guideTo(user, GUIDE.review)
  const trigger = await screen.findByRole('button', { name: BRIEF_TRIGGER })
  if (trigger.getAttribute('aria-expanded') !== 'true') await user.click(trigger)
  return screen.getByRole('dialog', { name: BRIEF_TRIGGER })
}

/** A field inside the brief. Its accessible name is "<label> <current value>" — the WAI-APG
 *  select-only combobox shape — so the label is a prefix, not the whole name. */
export async function briefField(user: ReturnType<typeof userEvent.setup>, label: string) {
  await openBrief(user)
  return screen.findByRole('combobox', { name: new RegExp(label) })
}

/** 말투 and 템플릿 are the two parts of the brief that are NOT behind the trigger: 말투 is its own row
 *  of the 확인 summary and 템플릿 has a dedicated card screen, so a wrong voice or template is visible
 *  without opening anything. */
export async function dockField(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
  on: (typeof GUIDE)[keyof typeof GUIDE] = GUIDE.review,
) {
  await guideTo(user, on)
  return screen.findByRole('combobox', { name: label })
}
export const voiceField = (user: ReturnType<typeof userEvent.setup>) => dockField(user, /말투/)
export const templateField = (user: ReturnType<typeof userEvent.setup>) =>
  (async () => {
    await guideTo(user, GUIDE.template)
    return screen.findByRole('group', { name: '템플릿' })
  })()

/** jsdom has no image decoder, canvas encoder or object URLs; these stand in for the
 *  browser so the test can follow a file through the whole upload handshake. */
export function stubBrowserImagePipeline() {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 4032, height: 3024, close: () => {} })),
  )
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return { fillRect() {}, drawImage() {}, fillStyle: '' }
      }
      convertToBlob = async () => new Blob(['jpeg'], { type: 'image/jpeg' })
    },
  )
  // jsdom's URL lacks these two; the class itself must stay (the router constructs URLs).
  URL.createObjectURL = () => 'blob:preview'
  URL.revokeObjectURL = () => {}
  const put = vi.fn(async () => new Response(null, { status: 200 }))
  vi.stubGlobal('fetch', put)
  return { put }
}

/** The account's M1 over band, so the brief's quality rows offer a tick. */
export const M1_OVER_BAND: FakeQualityReading[] = [
  {
    metric: 'title_saturation',
    verdict: 'over_band',
    minimum: 10,
    publishedCount: 12,
    ruleText: '제목마다 “성수 카페”를 반복하지 마세요.',
    values: { share: 0.42, shareWarnAbove: 0.3 },
  },
]
