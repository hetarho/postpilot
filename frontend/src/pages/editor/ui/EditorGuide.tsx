import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  StepBar,
  StepBarActions,
  StepBarBack,
  StepBarCta,
  StepBarReason,
  StepScreen,
} from '@/shared/ui'
import {
  GUIDE_STEPS,
  activeGuideSteps,
  guideIndex,
  nextGuideStep,
  previousGuideStep,
  type GuideStep,
} from '../model/guide'

/** One question per screen and the next action in the thumb zone; the row of steps above the
 *  editor (one for the whole flow) shows where the owner is.
 *  Sponsored posts include a requirements screen; closing notes are optional.
 *
 *  The screens are PANELS, not routes, for the same reason the lifecycle steps are: the page owns
 *  the post's fields and their autosave, so a screen change can never strand a queued save. */
export function EditorGuide({
  step,
  onStepChange,
  screens,
  actions,
  notice,
  sponsored,
  closingHasText,
  tracker,
  held = {},
  flowTotal,
}: {
  sponsored: boolean
  /** Why a screen's 다음 is held, by screen — 내용 while a template's required field is empty. */
  held?: Partial<Record<GuideStep, string>>
  /** How many steps the whole flow has, when these screens are its first ones. */
  flowTotal?: number
  closingHasText: boolean
  tracker?: ReactNode
  step: GuideStep
  onStepChange: (step: GuideStep) => void
  /** Each screen's content, under the question the screen asks. */
  screens: Record<GuideStep, ReactNode>
  /** The summary's committing row — 생성 — given the way back to lead it. Absent while the draft
   *  has no post to start a run on, in which case the summary's bar holds 이전 alone. */
  actions?: (back: ReactNode) => ReactNode
  /** What the last run has to say (a failure and its retry), above the bar's buttons. */
  notice?: ReactNode
}) {
  const { t } = useTranslation('posts')
  const emptyReasonId = useId()
  const heldReasonId = useId()
  // Which way the owner is moving, so a step back slides in from the left — derived from the step
  // last drawn, adjusted during render (React's "state from a changed prop" pattern).
  const [shown, setShown] = useState(step)
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  if (shown !== step) {
    setDirection(guideIndex(step) < guideIndex(shown) ? 'back' : 'forward')
    setShown(step)
  }
  const steps = activeGuideSteps(sponsored)
  const previous = previousGuideStep(step, sponsored)
  const next = nextGuideStep(step, sponsored)
  const go = (target: GuideStep) => {
    onStepChange(target)
    window.scrollTo(0, 0)
  }
  const backTo = (target: GuideStep | undefined) =>
    target ? <StepBarBack label={t('guide.back')} onClick={() => go(target)} /> : undefined
  const back = backTo(previous)
  const summary = GUIDE_STEPS[GUIDE_STEPS.length - 1]
  return (
    <>
      {tracker}
      {/* Every screen stays mounted and only the current one is shown: an upload started on 사진
          keeps reporting, and an answer half-typed on 내용 keeps its caret, while the owner looks
          at another screen. Showing a screen again replays its entrance. */}
      {GUIDE_STEPS.map((value) => (
        <StepScreen
          key={value}
          hidden={value !== step || !steps.includes(value)}
          direction={direction}
          eyebrow={t('guide.position', {
            current: guideIndex(value, sponsored) + 1,
            total: flowTotal ?? steps.length,
          })}
          title={t(`guide.questions.${value}`)}
          className="mt-6 mb-8"
        >
          {screens[value]}
        </StepScreen>
      ))}
      {/* The step dock meets the screen's bottom edge even under a short screen (글 종류); the
          screen's `mb-8` is the gap a long one ends on above it. */}
      <StepBar ariaLabel={t('editor.actionAria')}>
        {notice}
        {next && held[step] && <StepBarReason id={heldReasonId}>{held[step]}</StepBarReason>}
        {next && (
          <StepBarActions back={back}>
            <StepBarCta
              forward
              disabled={!!held[step]}
              aria-describedby={held[step] ? heldReasonId : undefined}
              onClick={() => go(next)}
            >
              {t(
                step === 'story'
                  ? closingHasText
                    ? 'guide.toReview'
                    : 'guide.skipMemo'
                  : 'guide.next',
              )}
            </StepBarCta>
          </StepBarActions>
        )}
        {/* The summary's row stays MOUNTED on the other screens, hidden, so what it holds keeps
            its state while the owner steps back to fix an answer. */}
        {actions ? (
          <div hidden={step !== summary}>
            {actions(backTo(previousGuideStep(summary, sponsored)))}
          </div>
        ) : (
          // A draft nothing has been entered into has not been saved, so there is no post to move
          // on to ② with. The button still stands where the owner expects it, disabled, with
          // the reason above it and the shortest way to fix it — a bar holding only ← left them
          // wondering where the button went.
          !next && (
            <>
              <div className="flex flex-wrap items-center gap-x-2">
                <StepBarReason id={emptyReasonId}>{t('guide.emptyDraft.reason')}</StepBarReason>
                <Button variant="ghost" size="compact" onClick={() => go('photos')}>
                  {t('guide.emptyDraft.addPhotos')}
                </Button>
              </div>
              <StepBarActions back={back}>
                <StepBarCta forward disabled aria-describedby={emptyReasonId}>
                  {t('guide.next')}
                </StepBarCta>
              </StepBarActions>
            </>
          )
        )}
      </StepBar>
    </>
  )
}
