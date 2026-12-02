import { useEffect, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RequirementsTracker, type RequirementsCoverage } from '@/entities/advertiser-guide'
import { focusPreparationField } from '../lib/preparation-focus'
import type { ClipObserveCorrection } from './ClipObserveBar'
import {
  clipPreparationScreens,
  type ClipPreparationRow,
  type ClipPreparationScreen,
} from '@/features/edit-clip-project'
import {
  Button,
  StepBar,
  StepBarActions,
  StepBarBack,
  StepBarCta,
  StepBarReason,
  StepScreen,
  Typography,
  cardStyles,
} from '@/shared/ui'

/** Retained questions and a single shared dock. The keyed workspace owns the cursor. A minted
 *  project's 확인 ends on 이전 and its big action: `관찰하기` while a selected source lacks an
 *  observation, with that run's reason and refusal above it, otherwise 다음, which moves to ②
 *  without a call; the generation actions are ②'s step bar's (CLIP-40, `ClipObserveBar`). An
 *  unminted one has no ② to move to, so its 확인 holds only the reason with the way to fix it. */
export function ClipPreparationGuide({
  screen,
  onSelect,
  onNext,
  analyze,
  screens,
  rows,
  models,
  refusal,
  correction,
  reasonId,
  campaign,
  requirements,
  noteEmpty,
  rowTotal,
  onCampaign,
  missing = [],
  onHeld,
}: {
  screen: ClipPreparationScreen
  onSelect: (screen: ClipPreparationScreen) => void
  /** 확인's 다음: on to ② 관찰; absent before the project is minted. */
  onNext?: () => void
  /** 확인's `관찰하기`, standing in 다음's place while a source lacks an observation (CLIP-234). */
  analyze?: ReactNode
  screens: Record<Exclude<ClipPreparationScreen, 'review'>, ReactNode>
  /** 체험단으로 다녀왔어요 adds 요청 and the tracker on every screen after it (CLIP-228). */
  campaign: boolean
  requirements?: { coverage: RequirementsCoverage; hashtags: readonly string[] }
  /** 덧붙임's 다음 reads 건너뛰고 확인 while the instruction is empty (CLIP-225). */
  noteEmpty: boolean
  /** How many segments the workspace's one guided row holds (CLIP-36): ①'s screens are its first
   *  ones, so each screen's eyebrow counts its place in the whole row (`2 / 12`). The guide draws
   *  no row of its own. */
  rowTotal: number
  /** The 체험단 글 answer as the form holds it now, for the row's 요청 segment. */
  onCampaign?: (campaign: boolean) => void
  /** The selected template's required answers still empty, by label: 내용's 다음 is held while
   *  any is, with the reason naming them above it (CLIP-225). */
  missing?: readonly string[]
  /** The reason as the workspace's row needs it, to refuse every jump past 내용 for the same cause
   *  (THEME-56); absent once the answers are filled. */
  onHeld?: (reason: string | undefined) => void
  rows: readonly ClipPreparationRow[]
  models: ReactNode
  refusal?: ReactNode
  /** Why 확인 cannot go on: with a route or a retry when the owner can fix it, or only the
   *  reason. */
  correction?: ClipObserveCorrection
  reasonId?: string
}) {
  const { t } = useTranslation('clips')
  const ownReasonId = useId()
  const id = reasonId ?? ownReasonId
  const heldReasonId = useId()
  const SCREENS = clipPreparationScreens(campaign)
  // 요청 leaves with 체험단 글: a cursor still on it reads as the screen that took its place.
  const current = SCREENS.includes(screen) ? screen : 'sources'
  const [shown, setShown] = useState(current)
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  if (shown !== current) {
    setDirection(SCREENS.indexOf(current) < SCREENS.indexOf(shown) ? 'back' : 'forward')
    setShown(current)
  }
  const index = SCREENS.indexOf(current)
  useEffect(() => {
    onCampaign?.(campaign)
  }, [campaign, onCampaign])
  const go = (next: ClipPreparationScreen, focusInvalid = false) => {
    if (next === current) return focusInvalid ? focusPreparationField(next) : undefined
    onSelect(next)
    window.scrollTo(0, 0)
    if (focusInvalid) focusPreparationField(next)
  }
  const held = missing.length ? t('guide.requiredHeld', { fields: missing.join(', ') }) : undefined
  const holding = current === 'content' && !!held
  useEffect(() => {
    onHeld?.(held)
  }, [held, onHeld])
  const tracked = campaign && requirements && index > SCREENS.indexOf('requirements')
  const back = (target: ClipPreparationScreen) => (
    <StepBarBack
      label={t('guide.backTo', { screen: t(`guide.${target}`) })}
      onClick={() => go(target)}
    />
  )
  return (
    <>
      {tracked && (
        <RequirementsTracker
          coverage={requirements.coverage}
          list={current === 'content' || current === 'note'}
          onEdit={() => go('requirements')}
          notes={current === 'review' && <TrackerNotes requirements={requirements} />}
        />
      )}
      {SCREENS.map((value, position) => (
        <StepScreen
          key={value}
          hidden={current !== value}
          direction={direction}
          eyebrow={t('guide.position', { current: position + 1, total: rowTotal })}
          title={t(`guide.questions.${value}`)}
          className="mt-6 mb-8"
        >
          {value !== 'review' ? (
            <div
              className={cardStyles({ className: 'mt-6 min-w-0 space-y-6' })}
              data-clip-screen={value}
            >
              {screens[value]}
            </div>
          ) : (
            <>
              <dl className={cardStyles({ className: 'mt-6 min-w-0 space-y-6' })}>
                {current === 'review' &&
                  rows.map((row) => (
                    // A group holds only its term and definitions; the grid puts the change
                    // route beside the term while it is read after the value.
                    <div
                      key={row.id}
                      className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3"
                    >
                      <Typography variant="fieldTitle" as="dt" className="min-w-0">
                        {row.label}
                      </Typography>
                      <Typography
                        variant="body"
                        as="dd"
                        className="col-span-2 mt-2 break-words whitespace-pre-wrap"
                      >
                        {row.value}
                      </Typography>
                      <dd className="col-start-2 row-start-1">
                        <Button
                          type="button"
                          variant="ghost"
                          aria-label={t('guide.change', { row: row.label })}
                          onClick={() => go(row.screen)}
                        >
                          {t('guide.changeShort')}
                        </Button>
                      </dd>
                    </div>
                  ))}
              </dl>
              {models}
            </>
          )}
        </StepScreen>
      ))}
      <StepBar ariaLabel={t('guide.actions')}>
        {holding && <StepBarReason id={heldReasonId}>{held}</StepBarReason>}
        {current !== 'review' && (
          <StepBarActions back={index > 0 ? back(SCREENS[index - 1]!) : undefined}>
            <StepBarCta
              type="button"
              forward
              disabled={holding}
              aria-describedby={holding ? heldReasonId : undefined}
              onClick={() => go(SCREENS[index + 1]!)}
            >
              {current !== 'note'
                ? t('guide.next')
                : noteEmpty
                  ? t('guide.skipNote')
                  : t('guide.toReview')}
            </StepBarCta>
          </StepBarActions>
        )}
        {current === 'review' && (
          <>
            {refusal}
            {correction && (
              <div className="flex flex-wrap items-center gap-2">
                <StepBarReason id={id}>{correction.label}</StepBarReason>
                {('screen' in correction || 'retry' in correction) && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      'screen' in correction ? go(correction.screen, true) : correction.retry()
                    }
                  >
                    {t('guide.fix')}
                  </Button>
                )}
              </div>
            )}
            <StepBarActions back={back('note')}>
              {analyze ??
                (onNext && (
                  <StepBarCta type="button" forward onClick={onNext}>
                    {t('guide.next')}
                  </StepBarCta>
                ))}
            </StepBarActions>
          </>
        )}
      </StepBar>
    </>
  )
}

/** 확인's own lines under the tracker: what is still missing, and what ③ checks (CLIP-228). */
function TrackerNotes({
  requirements,
}: {
  requirements: { coverage: RequirementsCoverage; hashtags: readonly string[] }
}) {
  const { t } = useTranslation('clips')
  const missing = requirements.coverage.keywords.filter((item) => !item.held)
  return (
    <>
      <Typography variant="meta" as="p">
        {t('guide.trackerRemaining', {
          keywords: missing.map((item) => item.keyword).join(', ') || t('guide.trackerNone'),
        })}
      </Typography>
      {requirements.hashtags.length > 0 && (
        <Typography variant="meta" as="p" className="break-words">
          {t('guide.trackerTags', {
            tags: requirements.hashtags.map((tag) => `#${tag}`).join(' '),
          })}
        </Typography>
      )}
      <Typography variant="meta" as="p">
        {t('guide.trackerAdvisory')}
      </Typography>
    </>
  )
}
