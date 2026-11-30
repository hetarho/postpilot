import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import type { Listing } from '@/entities/market'
import { formatDate } from '@/shared/lib'
import {
  AppFailureMessage,
  Button,
  Notice,
  StepBar,
  StepBarActions,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'
import { useAcquireListing } from '../model/useAcquireListing'

/** A listing's price against the balance, and its one action: 받기, the credits it takes, or —
 *  once received — where the copies went. Sits in the screen's bottom bar. */
export function AcquireListing({ listing }: { listing: Listing }) {
  const { t } = useTranslation('market')
  const acquire = useAcquireListing(listing)
  const { latest, newer } = acquire
  const received = !!latest && !newer
  return (
    <StepBar ariaLabel={t('acquire.aria')}>
      {received && latest && (
        <div className="grid gap-2">
          <Typography variant="body" as="p" role="status">
            {t('acquire.received', { version: latest.version, at: formatDate(latest.at) })}
          </Typography>
          {latest.frameId && latest.templateId && (
            <Typography variant="meta" as="p">
              {t('acquire.pairNote')}
            </Typography>
          )}
        </div>
      )}
      {newer && latest && (
        <Typography variant="body" as="p">
          {t('acquire.newer', { version: listing.version, received: latest.version })}
        </Typography>
      )}
      {!latest && (
        <Typography variant="body" as="p" className="flex flex-wrap gap-x-2">
          <span className={typographyStyles({ variant: 'fieldTitle' })}>
            {listing.price ? t('price.credits', { count: listing.price }) : t('price.free')}
          </span>
          <span className="text-content-secondary">
            / {t('acquire.balance', { count: acquire.balance.credits ?? 0 })}
          </span>
        </Typography>
      )}
      {acquire.insufficient && (
        <Notice tone="danger" role="alert">
          <span className="grid gap-2">
            <AppFailureMessage
              failure={{
                reason: 'INSUFFICIENT_CREDITS',
                params: {
                  required: String(acquire.price),
                  balance: String(acquire.balance.credits ?? 0),
                  renews_at: acquire.balance.renewsAt,
                },
              }}
            />
            <Link
              to="/plans"
              className={buttonStyles({ variant: 'secondary', className: 'w-fit' })}
            >
              {t('acquire.plans')}
            </Link>
          </span>
        </Notice>
      )}
      {acquire.failed && (
        <Notice tone="danger" role="alert">
          {t('acquire.failed')}
        </Notice>
      )}
      <StepBarActions>
        {received && latest ? (
          <>
            {latest.templateId && (
              <Link
                to="/templates/$templateId"
                params={{ templateId: latest.templateId }}
                className={buttonStyles({ variant: 'secondary', className: 'min-w-0 flex-1' })}
              >
                {t('acquire.openTemplate')}
              </Link>
            )}
            {latest.frameId && (
              <Link
                to="/thumbnails/studio"
                search={{ frame: latest.frameId }}
                className={buttonStyles({
                  variant: 'cta',
                  size: 'hero',
                  className: 'min-w-0 flex-1',
                })}
              >
                {t('acquire.useInStudio')}
              </Link>
            )}
          </>
        ) : (
          <Button
            variant="cta"
            size="hero"
            className="min-w-0 flex-1"
            pending={acquire.pending}
            disabled={acquire.insufficient}
            onClick={() => void acquire.acquire()}
          >
            {newer
              ? t('acquire.newVersion')
              : listing.price
                ? t('acquire.buy', { count: listing.price })
                : t('acquire.free')}
          </Button>
        )}
      </StepBarActions>
    </StepBar>
  )
}
