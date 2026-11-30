import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { MarketItemStructure, useChangeText, type MarketItem } from '@/entities/market'
import { Badge, Typography, typographyStyles } from '@/shared/ui'

/** One market item as a line between hairlines, not a card: what it is called, its structure in
 *  miniature (a variant's original → itself), what changed, who shared it and how many wrote a
 *  line after using it. The whole line opens it. */
export function MarketRow({
  item,
  origin,
  variants,
}: {
  item: MarketItem
  origin?: MarketItem
  /** How many variants an original has. */
  variants?: number
}) {
  const { t } = useTranslation('market')
  const changeText = useChangeText()
  const variant = item.originId !== undefined
  return (
    <li>
      <Link
        to="/market/$itemId"
        params={{ itemId: item.id }}
        className="hover:bg-row-bg-hover active:bg-row-bg-active flex flex-col gap-2 py-3"
      >
        <span
          className={typographyStyles({ variant: 'fieldTitle', className: 'text-content-primary' })}
        >
          {variant ? item.headline || item.name : item.name}
        </span>
        <span className="flex items-center gap-3">
          <span aria-hidden="true" className="flex shrink-0 items-center gap-1">
            {variant && origin && (
              <>
                <MarketItemStructure item={origin} mini className="w-12 shadow-none" />
                <ArrowRight className="text-content-tertiary size-3.5" />
              </>
            )}
            <MarketItemStructure item={item} mini className="w-12 shadow-none" />
          </span>
          <Typography variant="body" as="span" className="min-w-0 flex-1">
            {variant && item.changes.length > 0
              ? t('list.changed', { list: changeText.all(item.changes, item.kind).join(' · ') })
              : variant
                ? item.name
                : t('list.variants', { variants: variants ?? 0 })}
          </Typography>
        </span>
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span
            className={typographyStyles({
              variant: 'meta',
              className: 'flex flex-wrap items-center gap-x-2 gap-y-0.5',
            })}
          >
            <Badge tone="neutral">{t(`kinds.${item.kind}`)}</Badge>
            <span>{t('byline', { nickname: item.nickname })}</span>
            <span>{t('list.reviews', { reviews: item.reviews.length })}</span>
            {item.mine && <Badge tone="success">{t('list.mine')}</Badge>}
          </span>
          <span
            className={typographyStyles({
              variant: 'label',
              className: 'text-link-fg-current ml-auto flex shrink-0 items-center',
            })}
          >
            {variant ? t('list.openVariant') : t('list.openOriginal')}
            <ChevronRight aria-hidden="true" className="size-4" />
          </span>
        </span>
      </Link>
    </li>
  )
}
