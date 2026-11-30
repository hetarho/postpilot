import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { clsx } from 'clsx'
import type { Listing } from '@/entities/market'
import { Badge, WorkRow } from '@/shared/ui'
import { ListingPreview } from './ListingPreview'

/** The market's list: rows a hairline apart on the page itself, never cards (공통 전제). */
export function ListingRows({
  label,
  children,
  className,
}: {
  label?: string
  children: ReactNode
  className?: string
}) {
  return (
    <ul
      aria-label={label}
      className={clsx('divide-divider border-divider -mx-4 divide-y border-y sm:mx-0', className)}
    >
      {children}
    </ul>
  )
}

/** One listing as a row: its picture, its name, then what it is, what it costs and who made it.
 *  The whole row opens the listing. */
export function ListingRow({
  listing,
  creatorName,
  mine = false,
  received = false,
}: {
  listing: Listing
  /** Named where the list mixes creators. */
  creatorName?: string
  mine?: boolean
  received?: boolean
}) {
  const { t } = useTranslation('market')
  return (
    <WorkRow
      link={(props) => (
        <Link to="/market/items/$listingId" params={{ listingId: listing.id }} {...props} />
      )}
      leading={<ListingPreview listing={listing} className="size-14" />}
      title={listing.name}
      meta={
        <>
          <span>
            {t(`kind.${listing.kind}`)} ·{' '}
            {listing.price ? t('price.credits', { count: listing.price }) : t('price.free')}
          </span>
          {creatorName && <span>{creatorName}</span>}
          {mine && <Badge tone="accent">{t('mine')}</Badge>}
          {received && <Badge tone="success">{t('shelf.received')}</Badge>}
        </>
      }
    />
  )
}
