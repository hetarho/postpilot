import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import {
  CollagePreview,
  recordDecorRun,
  useDecorSpent,
  type CollageStructure,
  type CoverDecor,
} from '@/entities/collage'
import { useMyPlan } from '@/entities/plan'
import {
  AppFailureMessage,
  Button,
  CreditApproval,
  CreditSettlement,
  Notice,
  Spinner,
  Typography,
  buttonStyles,
} from '@/shared/ui'
import type { DecorModel } from '../model/decor-models'

/** How long the stand-in for the image model takes to answer. */
const RUN_MS = 1600

type Run =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'compare'; seed: number; used: number; max: number }
  | { state: 'settled'; used: number; max: number }

/** 구분 장식 만들기: one image the owner asked for, never started on its own. Above the action, the
 *  model's ceiling for one image against the balance (a ceiling the balance cannot cover is
 *  refused here, before anything starts); once it is drawn, the new candidate beside the current
 *  cover at the same size, to keep or pass on, and what the run actually used and gave back. */
export function CoverDecorRun({
  model,
  structure,
  photos,
  title,
  decor,
  onUse,
  balanceOverride,
}: {
  model: DecorModel
  structure: CollageStructure
  photos: readonly (string | undefined)[]
  title: string
  decor: CoverDecor
  onUse: (decor: CoverDecor) => void
  /** A balance to show in place of the account's (the showcase's `?balance=`). */
  balanceOverride?: number
}) {
  const { t } = useTranslation('covers')
  const { myPlan } = useMyPlan()
  const spent = useDecorSpent()
  const [run, setRun] = useState<Run>({ state: 'idle' })
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const held = balanceOverride ?? myPlan?.balance.credits
  const balance =
    held === undefined
      ? undefined
      : { credits: Math.max(0, held - spent), unlimited: myPlan?.balance.unlimited ?? false }
  const start = () => {
    setRun({ state: 'running' })
    timer.current = window.setTimeout(() => {
      recordDecorRun(model.price.used)
      setRun({
        state: 'compare',
        seed: Math.floor(Math.random() * 1000) + 1,
        used: model.price.used,
        max: model.price.max,
      })
    }, RUN_MS)
  }
  const settlement = (used: number, max: number) => (
    <CreditSettlement
      title={t('decor.settlement.title')}
      value={t('decor.settlement.used', { amount: used })}
      lines={[t('decor.settlement.returned', { max, amount: max - used })]}
    />
  )
  if (run.state === 'compare') {
    const candidate: CoverDecor = { kind: 'paper', seed: run.seed }
    return (
      <section aria-label={t('decor.compare.title')} className="flex flex-col gap-3">
        <Typography variant="label" as="h3">
          {t('decor.compare.title')}
        </Typography>
        <div className="grid grid-cols-2 gap-3">
          {[
            { key: 'current', decor, caption: t('decor.compare.current') },
            { key: 'candidate', decor: candidate, caption: t('decor.compare.candidate') },
          ].map((side) => (
            <figure key={side.key} className="flex min-w-0 flex-col gap-1">
              <CollagePreview
                structure={structure}
                photos={photos}
                title={title}
                decor={side.decor}
                label={t('decor.compare.aria', { side: side.caption })}
              />
              <Typography variant="meta" as="figcaption" className="text-center">
                {side.caption}
              </Typography>
            </figure>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              onUse(candidate)
              setRun({ state: 'settled', used: run.used, max: run.max })
            }}
          >
            {t('decor.compare.use')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => setRun({ state: 'settled', used: run.used, max: run.max })}
          >
            {t('decor.compare.keep')}
          </Button>
        </div>
        {settlement(run.used, run.max)}
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {run.state === 'running' ? (
        <div role="status" className="flex min-h-11 items-center gap-2">
          <Spinner />
          <Typography variant="body" as="span">
            {t('decor.running', { model: model.label })}
          </Typography>
        </div>
      ) : (
        <CreditApproval
          maxCredits={model.price.max}
          balance={balance}
          head={
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <Typography variant="body" as="p">
                {t('decor.quote', { images: 1, max: model.price.max })}
              </Typography>
              <Typography variant="meta" as="p">
                {balance
                  ? balance.unlimited
                    ? t('decor.unlimited')
                    : t('decor.balance', { credits: balance.credits })
                  : t('decor.balanceLoading')}
              </Typography>
            </div>
          }
          insufficient={
            balance && (
              <Notice tone="danger" role="alert">
                <span className="flex flex-col items-start gap-2">
                  <AppFailureMessage
                    failure={{
                      reason: 'INSUFFICIENT_CREDITS',
                      params: {
                        required: String(model.price.max),
                        balance: String(balance.credits),
                        renews_at: myPlan?.balance.renewsAt ?? '',
                      },
                    }}
                  />
                  <Link to="/plans" className={buttonStyles({ variant: 'secondary' })}>
                    {t('decor.plans')}
                  </Link>
                </span>
              </Notice>
            )
          }
          approveLabel={t('decor.approve', { max: model.price.max })}
          approveVariant="secondary"
          approveDisabled={!balance}
          onApprove={start}
        />
      )}
      {run.state === 'settled' && settlement(run.used, run.max)}
    </div>
  )
}
