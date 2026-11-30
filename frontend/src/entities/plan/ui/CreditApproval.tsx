import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { formatAppFailure } from '@/shared/lib'
import { Button, Typography, buttonStyles } from '@/shared/ui'
import type { CreditBalance } from '../model/types'

/** The ONE approval a charged AI action gets (CLIP-19, CLIP-81): what it may cost at most, the
 *  refusal when the balance does not cover that — before anything starts — and the action, with
 *  the ceiling on its label. A clip's generation and a cover's drawing are different requests but
 *  the same promise, so neither writes its own; each passes what it adds above the refusal.
 *
 *  `run` names the work in a line of its own with the ceiling and the balance beside it — the
 *  cover's 초안 4장 · 최대 8 크레딧 / 현재 120 크레딧 — for an action whose label does not carry
 *  them. */
export function CreditApproval({
  ceiling,
  balance,
  run,
  approveLabel,
  approveDisabled = false,
  approveVariant = 'cta',
  pending = false,
  onApprove,
  children,
}: {
  /** The most the action may cost; absent while it is being worked out, which keeps it shut. */
  ceiling?: number
  /** The owner's balance, when it is known. */
  balance?: Pick<CreditBalance, 'credits' | 'unlimited' | 'renewsAt'>
  run?: string
  approveLabel: string
  approveDisabled?: boolean
  approveVariant?: 'cta' | 'secondary'
  pending?: boolean
  onApprove: () => void
  children?: ReactNode
}) {
  const { t } = useTranslation('plans')
  const insufficient =
    ceiling !== undefined && !!balance && !balance.unlimited && ceiling > balance.credits
  return (
    <div className="w-full min-w-0 space-y-2">
      {children}
      {run && ceiling !== undefined && (
        <Typography variant="body" as="p" className="tabular-nums">
          {t('creditRun.line', { run, ceiling })}
          {balance && !balance.unlimited && (
            <span className="text-content-secondary">
              {' / '}
              {t('creditRun.balance', { credits: balance.credits })}
            </span>
          )}
        </Typography>
      )}
      {insufficient && balance && (
        <div role="alert" className="mb-3 space-y-2">
          <Typography variant="body">
            {formatAppFailure({
              reason: 'INSUFFICIENT_CREDITS',
              params: {
                required: String(ceiling),
                balance: String(balance.credits),
                renews_at: balance.renewsAt,
              },
            })}
          </Typography>
          <Link to="/plans" className={buttonStyles({ variant: 'secondary' })}>
            {t('creditRun.plans')}
          </Link>
        </div>
      )}
      <Button
        variant={approveVariant}
        className="w-full whitespace-normal"
        disabled={ceiling === undefined || approveDisabled || insufficient}
        pending={pending}
        onClick={() => {
          if (ceiling !== undefined && !insufficient) onApprove()
        }}
      >
        {approveLabel}
      </Button>
    </div>
  )
}
