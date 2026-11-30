import { useTranslation } from 'react-i18next'
import { clsx } from 'clsx'
import { FileText } from 'lucide-react'
import { CoverArt } from '@/entities/cover'
import type { Listing } from '@/entities/market'

const ALL = ['color', 'ornament', 'layout'] as const

/** A listing's picture: a frame's reference design as the look draws it (shapes, colours and
 *  margins, never a photo), or a template's structure mark. A set shows its frame, marked as
 *  carrying a template too. */
export function ListingPreview({
  listing,
  variant,
  className,
}: {
  listing: Listing
  /** Which reference design to draw; the first by default. */
  variant?: number
  className?: string
}) {
  const { t } = useTranslation('market')
  const thumbnail = listing.thumbnail
  if (!thumbnail)
    return (
      <span
        className={clsx(
          'bg-surface-recessed text-content-secondary flex aspect-square items-center justify-center rounded-lg',
          className,
        )}
      >
        <FileText aria-hidden="true" className="size-1/2 max-h-8 max-w-8" />
        <span className="sr-only">{t('shelf.templateMark')}</span>
      </span>
    )
  return (
    <span className={clsx('relative block', className)}>
      <CoverArt
        look={thumbnail.look}
        variant={variant ?? thumbnail.variants[0] ?? 0}
        ratio="1:1"
        follow={ALL}
        label={t('shelf.referenceLabel', { name: listing.name })}
        className="rounded-lg shadow-none"
      />
      {listing.template && (
        <span className="bg-surface-raised text-content-secondary absolute right-0.5 bottom-0.5 flex size-5 items-center justify-center rounded-md shadow-sm">
          <FileText aria-hidden="true" className="size-3.5" />
        </span>
      )}
    </span>
  )
}
