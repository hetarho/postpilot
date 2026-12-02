import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { clsx } from 'clsx'
import { FailureNotice } from '@/entities/generation-job'
import { useMyPlan } from '@/entities/plan'
import {
  THUMBNAIL_REQUEST_MAX_CHARS,
  ThumbnailExampleView,
  ThumbnailImage,
  type TextChoice,
  type ThumbnailResult,
  type ThumbnailRunPhoto,
} from '@/entities/thumbnail-template'
import {
  Button,
  CreditApproval,
  CreditSettlement,
  FieldLabel,
  Notice,
  Textarea,
  Typography,
  buttonStyles,
} from '@/shared/ui'
import { useThumbnailRun } from '../model/useThumbnailRun'

/** Guide: one run of the image AI, wherever a thumbnail is made — a post's 대표 이미지 and a
 *  template's 견본 alike. The 썸네일 stage's model row, then the shared credit approval: the model
 *  and the most it may cost, with the balance now, a balance short of that ceiling stopping it
 *  before it starts. Under the action the square: while the AI works, the photo it was given,
 *  faded; once done, the result with the caller's own actions under it and the settlement saying
 *  what was used and what came back. A run that fails shows the shared failure and leaves nothing
 *  behind. 다시 만들기 asks again at the same ceiling; 수정하기 sends the square on screen back with
 *  the owner's one change, at the same ceiling, and the new square takes its place. A caller that keeps each result elsewhere (a
 *  template's examples) passes no `result`, and the square stands only while the AI works. */
export function ThumbnailRun({
  request,
  templateId,
  listingId,
  runPhoto,
  blankAllowed = false,
  photo,
  choice,
  text,
  result,
  onResult,
  makeLabel,
  resultAlt,
  blocked,
  modelRow,
  primary = true,
  beforeAfter,
  children,
}: {
  /** The owner's description, run as it stands while no saved template is named. */
  request: string
  /** The saved template to run; its request and word choice are the server's own. */
  templateId?: string
  /** A market listing to try instead: its snapshot request and word choice are the server's own
   *  and nothing but the run is saved (MARKET-8). */
  listingId?: string
  /** Which of the owner's photos the AI draws on. */
  runPhoto?: ThumbnailRunPhoto
  /** A template sample may be made with no photo: the AI draws the frame alone on a plain
   *  canvas, and its window takes a real photo when the template is used. */
  blankAllowed?: boolean
  /** The chosen photo as the screen shows it: its key and where its pixels are. */
  photo?: { key: string; url: string }
  choice: TextChoice
  /** The words to write; ignored for 글자 없음. */
  text: string
  /** The square that stands now — just made, or the one saved before. A run's own result names
   *  its run, so 수정하기 can change it even after this screen was left and opened again. */
  result?: { image: string; runId?: string }
  /** A run finished: its square result, to keep or confirm. Reported once per run. */
  onResult: (run: ThumbnailResult) => void
  makeLabel: string
  resultAlt: string
  /** Why it cannot start yet, said beside the action. */
  blocked?: string
  /** The 썸네일 stage's model row (`StageModelRow`), AI 토너먼트's own. */
  modelRow?: ReactNode
  /** Whether making is the screen's main act until a result stands; a screen whose own big
   *  action is something else (a template's 저장) keeps it secondary. */
  primary?: boolean
  /** Shows the result beside the photo it was made from, before → after, the way a template's
   *  examples are shown; `name` describes the result. */
  beforeAfter?: { name: string }
  /** What the caller offers on the result: 내려받기. */
  children?: ReactNode
}) {
  const { t } = useTranslation('thumbnails')
  const { myPlan } = useMyPlan()
  const run = useThumbnailRun()
  const { estimate } = run
  const max = estimate?.credits ?? 0
  const balance = myPlan?.balance
  const available = balance?.credits
  const insufficient =
    !!estimate && !!balance && !balance.unlimited && max > (available ?? 0) && !estimate.free
  const quote = !estimate
    ? t('make.estimateLoading')
    : estimate.free
      ? t('make.quoteFree', { model: estimate.model })
      : !balance
        ? t('make.balanceLoading', { max, model: estimate.model })
        : balance.unlimited
          ? t('make.quoteUnlimited', { max, model: estimate.model })
          : t('make.quote', { max, balance: available ?? 0, model: estimate.model })
  // A paid run starts only once the estimate and the balance are both on screen (THUMB-8).
  const approvable =
    !!estimate?.available &&
    !insufficient &&
    (estimate.free || !!balance) &&
    !blocked &&
    (!!runPhoto || blankAllowed) &&
    !run.running
  const unavailable = run.estimateFailed
    ? t('make.estimateFailed')
    : estimate && !estimate.available
      ? t('make.unavailable')
      : undefined

  const reported = useRef('')
  useEffect(() => {
    if (!run.runId || !run.image || reported.current === run.runId) return
    reported.current = run.runId
    onResult({
      runId: run.runId,
      image: run.image,
      photo: photo?.key ?? '',
      text: choice === 'none' ? '' : text,
      modelLabel: run.runModel,
    })
  }, [run.runId, run.image, onResult, photo?.key, choice, text, run.runModel])

  const make = (revise?: { runId: string; revision: string }) => {
    if (!approvable) return
    void run
      .start({
        photo: runPhoto,
        source: templateId ? { templateId } : listingId ? { listingId } : { request },
        choice,
        words: text,
        revise,
      })
      .catch(() => undefined)
  }
  const shown = run.running ? undefined : (result ?? (run.image ? { image: run.image } : undefined))
  // 수정하기 changes the square on screen, so it needs the run that made it.
  const shownRun = run.runId || result?.runId || ''
  const reviseId = useId()
  const [revising, setRevising] = useState(false)
  const [revision, setRevision] = useState('')
  const revise = () => {
    if (!shownRun || !revision.trim()) return
    make({ runId: shownRun, revision: revision.trim() })
    setRevising(false)
    setRevision('')
  }

  return (
    <div className="flex flex-col gap-4">
      {modelRow && (
        <div className="bg-card-bg divide-divider overflow-hidden rounded-xl shadow-sm">
          {modelRow}
        </div>
      )}
      <CreditApproval
        status={run.running ? t('make.running') : ''}
        approveVariant={primary && !shown ? 'cta' : 'secondary'}
        approveLabel={shown ? t('make.again') : makeLabel}
        approveDisabled={!approvable}
        pending={run.running}
        onApprove={() => make()}
        refusal={
          insufficient ? (
            <Notice tone="danger" role="alert">
              <span className="min-w-0">
                {t('make.insufficient', { max, balance: available ?? 0 })}
              </span>
              <Link to="/plans" className={buttonStyles({ variant: 'ghost' })}>
                {t('make.plans')}
              </Link>
            </Notice>
          ) : (
            (blocked ?? unavailable) && (
              <Typography variant="meta" as="p">
                {blocked ?? unavailable}
              </Typography>
            )
          )
        }
      >
        {(!estimate || estimate.available) && !run.estimateFailed && (
          <Typography variant="body" as="p">
            {quote}
          </Typography>
        )}
      </CreditApproval>
      {run.failed && !run.running && (
        <FailureNotice
          failure={run.failure}
          message={t('make.failed')}
          onRetry={approvable ? () => make() : undefined}
        />
      )}
      {(run.running || shown) && (
        <div
          className={clsx(
            'flex w-full flex-col gap-3',
            !(beforeAfter && shown && !run.running) && 'max-w-sm',
          )}
        >
          {beforeAfter && shown && photo && !run.running ? (
            <ThumbnailExampleView
              example={{ photo: photo.key, before: photo.url, after: shown.image }}
              name={beforeAfter.name}
            />
          ) : (
            <ThumbnailImage
              src={run.running ? photo?.url : shown?.image}
              alt={resultAlt}
              pending={run.running}
              className="shadow-sm"
            />
          )}
          {shown && !run.running && children}
        </div>
      )}
      {/* 수정하기: a small change to the square on screen, rather than a whole new one. */}
      {shown && shownRun && !run.running && (
        <section aria-labelledby={`${reviseId}-label`} className="flex flex-col gap-3">
          {revising ? (
            <>
              <div className="flex flex-col gap-1.5">
                <FieldLabel id={`${reviseId}-label`} htmlFor={reviseId}>
                  {t('make.reviseLabel')}
                </FieldLabel>
                <Textarea
                  id={reviseId}
                  value={revision}
                  rows={3}
                  autoFocus
                  maxLength={THUMBNAIL_REQUEST_MAX_CHARS}
                  placeholder={t('make.revisePlaceholder')}
                  onChange={(event) => setRevision(event.target.value)}
                />
                <Typography variant="meta" as="p">
                  {t('make.reviseHelp')}
                </Typography>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="cta"
                  disabled={!approvable || !revision.trim()}
                  aria-describedby={revision.trim() ? undefined : `${reviseId}-need`}
                  onClick={revise}
                >
                  {t('make.reviseStart')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setRevising(false)
                    setRevision('')
                  }}
                >
                  {t('make.reviseCancel')}
                </Button>
              </div>
              {!revision.trim() && (
                <span id={`${reviseId}-need`} className="sr-only">
                  {t('make.needRevision')}
                </span>
              )}
            </>
          ) : (
            <>
              <span id={`${reviseId}-label`} className="sr-only">
                {t('make.revise')}
              </span>
              <Button variant="secondary" className="self-start" onClick={() => setRevising(true)}>
                {t('make.revise')}
              </Button>
            </>
          )}
        </section>
      )}
      {run.settlement && !run.running && (
        <CreditSettlement
          headingLevel={3}
          title={t('make.settlementTitle')}
          value={t('make.used', { amount: run.settlement.usedCredits })}
          lines={[
            t('make.usedOfMax', {
              amount: run.settlement.usedCredits,
              max: run.settlement.maxCredits,
            }),
            ...(run.settlement.returnedCredits > 0
              ? [t('make.returned', { amount: run.settlement.returnedCredits })]
              : []),
            t('make.model', { model: run.runModel }),
          ]}
          className="mt-0"
        />
      )}
    </div>
  )
}
