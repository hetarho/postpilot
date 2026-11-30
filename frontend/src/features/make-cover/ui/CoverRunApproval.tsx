import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import {
  AppFailureMessage,
  CreditApproval,
  Notice,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'
import { coverQuote } from '../model/cover-run'

/** What a decoration run asks to be approved, above its one button (공통 전제): the model, how
 *  many images, the most it may use and the balance now. A balance that cannot cover the ceiling
 *  is said here and the run is not offered. */
export function CoverRunApproval({
  modelId,
  count,
  balance,
  heldReason,
  onApprove,
}: {
  modelId: string
  count: 1 | 2
  balance: { credits: number | undefined; unlimited: boolean; renewsAt: string }
  /** Why the run cannot start yet (no photo), said over the button. */
  heldReason?: string
  onApprove: () => void
}) {
  const { t } = useTranslation('covers')
  const quote = coverQuote(modelId, count)
  const insufficient =
    balance.credits !== undefined && !balance.unlimited && quote.max > balance.credits
  return (
    <CreditApproval
      detailsLabels={{ show: t('run.detailsShow'), hide: t('run.detailsHide') }}
      details={
        <ul className="space-y-1">
          {[
            t('run.detailDecorOnly'),
            t('run.detailNoGuarantee'),
            t('run.detailHold', { count: quote.perImage }),
          ].map((line) => (
            <li key={line}>
              <Typography variant="meta">{line}</Typography>
            </li>
          ))}
        </ul>
      }
      approveLabel={t('run.approve')}
      approveDisabled={insufficient || !!heldReason || balance.credits === undefined}
      onApprove={onApprove}
    >
      <Typography variant="body" as="p" className="flex flex-wrap gap-x-2">
        <span className={typographyStyles({ variant: 'fieldTitle' })}>
          {t('run.ceiling', { count, max: quote.max })}
        </span>
        <span className="text-content-secondary">
          / {t('run.balance', { balance: balance.credits ?? '—' })}
        </span>
      </Typography>
      {heldReason && (
        <Typography variant="meta" as="p" role="status">
          {heldReason}
        </Typography>
      )}
      {insufficient && (
        <Notice tone="danger" role="alert">
          <span className="grid gap-2">
            <AppFailureMessage
              failure={{
                reason: 'INSUFFICIENT_CREDITS',
                params: {
                  required: String(quote.max),
                  balance: String(balance.credits),
                  renews_at: balance.renewsAt,
                },
              }}
            />
            <Link
              to="/plans"
              className={buttonStyles({ variant: 'secondary', className: 'w-fit' })}
            >
              {t('run.plans')}
            </Link>
          </span>
        </Notice>
      )}
    </CreditApproval>
  )
}
