import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { clsx } from 'clsx'
import { useMyPlan } from '@/entities/plan'
import {
  ThumbnailExampleView,
  ThumbnailImage,
  runThumbnail,
  useThumbnailModels,
  useThumbnailSpent,
  type ThumbnailExample,
  type ThumbnailRun as Run,
} from '@/entities/thumbnail-template'
import { CreditApproval, CreditSettlement, Notice, Typography, buttonStyles } from '@/shared/ui'

/** Guide: one run of the image AI, wherever a thumbnail is made — a post's 대표 이미지 and a
 *  template's 견본 alike. The 썸네일 stage's model row, then the shared credit approval: the most
 *  it may cost and the balance now, a balance short of that ceiling stopping it before it
 *  starts. Under the action the square: while the AI works, the photo it was given, faded; once
 *  done, the result with the caller's own actions under it and the settlement saying what was
 *  used and what came back. 다시 만들기 asks again at the same ceiling. A caller that keeps each
 *  result elsewhere (a template's examples) passes no `result`, and the square stands only while
 *  the AI works. */
export function ThumbnailRun({
  request,
  examples,
  photo,
  text,
  conditions,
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
  request: string
  /** The template's examples, which the stand-in AI answers from. */
  examples: readonly ThumbnailExample[]
  /** The chosen photo: its key and where its pixels are. */
  photo?: { key: string; url: string }
  /** The words to write, `''` for none. */
  text: string
  conditions?: readonly string[]
  /** The square that stands now — just made, or the one saved before. */
  result?: { image: string }
  onResult: (run: Run) => void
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
  const spent = useThumbnailSpent()
  const { selected: model } = useThumbnailModels()
  const [running, setRunning] = useState(false)
  const [last, setLast] = useState<Run>()
  const max = model.creditsPerImage
  const balance = myPlan?.balance
  const available = balance ? Math.max(0, balance.credits - spent) : undefined
  const insufficient = !!balance && !balance.unlimited && max > (available ?? 0)
  const quote = !balance
    ? t('make.balanceLoading', { max })
    : balance.unlimited
      ? t('make.quoteUnlimited', { max })
      : t('make.quote', { max, balance: available ?? 0 })

  const make = async () => {
    if (!photo) return
    setRunning(true)
    try {
      const run = await runThumbnail({
        request,
        examples,
        photo: photo.key,
        text,
        conditions,
        model,
      })
      setLast(run)
      onResult(run)
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {modelRow && (
        <div className="bg-card-bg divide-divider overflow-hidden rounded-xl shadow-sm">
          {modelRow}
        </div>
      )}
      <CreditApproval
        status={running ? t('make.running') : ''}
        approveVariant={primary && !result ? 'cta' : 'secondary'}
        approveLabel={result ? t('make.again') : makeLabel}
        approveDisabled={insufficient || !balance || !!blocked || !photo || running}
        pending={running}
        onApprove={() => void make()}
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
            blocked && (
              <Typography variant="meta" as="p">
                {blocked}
              </Typography>
            )
          )
        }
      >
        <Typography variant="body" as="p">
          {quote}
        </Typography>
      </CreditApproval>
      {(running || result) && (
        <div
          className={clsx(
            'flex w-full flex-col gap-3',
            !(beforeAfter && result && !running) && 'max-w-sm',
          )}
        >
          {beforeAfter && result && photo && !running ? (
            <ThumbnailExampleView
              example={{ photo: photo.key, before: photo.url, after: result.image }}
              name={beforeAfter.name}
            />
          ) : (
            <ThumbnailImage
              src={running ? photo?.url : result?.image}
              alt={resultAlt}
              pending={running}
              className="shadow-sm"
            />
          )}
          {result && !running && children}
        </div>
      )}
      {last && !running && (
        <CreditSettlement
          headingLevel={3}
          title={t('make.settlementTitle')}
          value={t('make.used', { amount: last.usedCredits })}
          lines={[
            t('make.usedOfMax', { amount: last.usedCredits, max: last.maxCredits }),
            ...(last.returnedCredits > 0
              ? [t('make.returned', { amount: last.returnedCredits })]
              : []),
            t('make.model', { model: last.modelLabel }),
          ]}
          className="mt-0"
        />
      )}
    </div>
  )
}
