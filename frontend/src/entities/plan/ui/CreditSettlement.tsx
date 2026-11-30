import { useTranslation } from 'react-i18next'
import { Typography } from '@/shared/ui'

/** What one AI action cost, as ONE figure (CLIP-81, owner decision 2026-09-19): the credits it used
 *  once settled, and a pending word until then; under it, once settled, the lines the action has —
 *  what was debited, what came back, any compensation and the net. A clip's run and a cover's
 *  drawing both settle this way, so both read it here.
 *
 *  An exempt (master) account is never debited: `used` is then what the run WOULD have cost, and
 *  no breakdown follows it. */
export function CreditSettlement({
  status,
  used = 0,
  exempt = false,
  debit,
  returned,
  compensation,
  net,
}: {
  status: 'pending' | 'settling' | 'settled'
  used?: number
  exempt?: boolean
  debit?: number
  returned?: number
  compensation?: { amount: number; at: string }
  net?: number
}) {
  const { t } = useTranslation('plans')
  const settled = status === 'settled'
  return (
    <section
      aria-label={t('creditRun.title')}
      className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1"
    >
      <Typography variant="meta" as="h2">
        {t('creditRun.title')}
      </Typography>
      <Typography variant="body" role="status">
        {settled
          ? t('creditRun.used', { amount: used })
          : status === 'settling'
            ? t('creditRun.settling')
            : t('creditRun.pendingAmount')}
      </Typography>
      {settled && !exempt && (
        <div className="grid w-full gap-1">
          {debit !== undefined && (
            <Typography variant="meta" as="span">
              {t('creditRun.debit', { amount: debit })}
            </Typography>
          )}
          {(returned ?? 0) > 0 && (
            <Typography variant="meta" as="span">
              {t('creditRun.returned', { amount: returned ?? 0 })}
            </Typography>
          )}
          {compensation && compensation.amount > 0 && (
            <Typography variant="meta" as="span">
              {t('creditRun.compensation', compensation)}
            </Typography>
          )}
          {net !== undefined && (
            <Typography variant="meta" as="span">
              {t('creditRun.net', { amount: net })}
            </Typography>
          )}
        </div>
      )}
    </section>
  )
}
