import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { useListingFor, useMarketText, type MarketKind } from '@/entities/market'
import { useSession } from '@/entities/session'
import { TEMPLATE_PARSE_OPTIONS, parse, useTemplates } from '@/entities/template'
import { useThumbnailStyle } from '@/entities/thumbnail'
import {
  ListingForm,
  guessCategory,
  templateLines,
  type ListingSource,
} from '@/features/submit-market-listing'
import {
  Badge,
  Button,
  LoadingState,
  Notice,
  PageFrame,
  Spinner,
  Typography,
  buttonStyles,
  cardStyles,
} from '@/shared/ui'
import type { MarketSubmitSearch } from '../model/search'

/** `/market/submit?kind=&id=` — 진열 신청 (2-6): the public copy checked before it goes, and once
 *  sent, what the operators made of it — in review, published, or back with their reason. */
export function MarketSubmitPage() {
  const { t } = useTranslation('market')
  const { kind, id = '' } = useSearch({ strict: false }) as MarketSubmitSearch
  const { user } = useSession()
  const ownerId = user?.id ?? ''
  const source = useListingSource(kind, id)
  const listing = useListingFor(ownerId, kind ?? 'template', id)
  const [editing, setEditing] = useState(false)
  const showStatus = listing && !editing
  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pt-4 pb-0 sm:pt-8"
      title={
        <span className="flex flex-col">
          {source && source !== 'loading' && (
            <Typography variant="meta" as="span">
              {source.name}
            </Typography>
          )}
          <Typography variant="title" as="h1">
            {showStatus ? t('submitPage.sent') : t('submit.title')}
          </Typography>
        </span>
      }
    >
      {source === 'loading' ? (
        <LoadingState variant="form" label={t('receive.loading')} className="mt-6" />
      ) : !source || !kind ? (
        <Notice tone="danger" role="alert" className="mt-6">
          {t('submitPage.notFound')}
        </Notice>
      ) : showStatus ? (
        <ListingStatus kind={kind} id={id} onEdit={() => setEditing(true)} />
      ) : (
        <div className="mt-6 flex flex-1 flex-col">
          <ListingForm source={source} onSubmitted={() => setEditing(false)} />
        </div>
      )}
    </PageFrame>
  )
}

/** The thing being shared, as the application reads it: a template's lines and structure from its
 *  own body, or a style's look. */
function useListingSource(
  kind: MarketKind | undefined,
  id: string,
): ListingSource | 'loading' | undefined {
  const { user } = useSession()
  const templates = useTemplates(user?.id ?? '')
  const style = useThumbnailStyle(user?.id ?? '', kind === 'style' ? id : '')
  if (kind === 'style')
    return style && style.ready
      ? {
          kind,
          id,
          name: style.name,
          category: guessCategory(style.name),
          summary: '',
          lines: [],
          look: {
            ratio: style.ratio,
            overlay: style.overlay,
            place: style.place,
            font: style.font,
            band: style.band,
          },
        }
      : undefined
  if (kind !== 'template') return undefined
  if (templates.isPending) return 'loading'
  const template = templates.templates.find((each) => each.id === id)
  if (!template) return undefined
  const parsed = parse(template.body, TEMPLATE_PARSE_OPTIONS)
  const { lines, parts } = templateLines(parsed.ok ? parsed.nodes : [])
  return {
    kind,
    id,
    name: template.name,
    category: guessCategory(template.name),
    summary: template.description,
    lines,
    parts,
  }
}

function ListingStatus({ kind, id, onEdit }: { kind: MarketKind; id: string; onEdit: () => void }) {
  const { t } = useTranslation('market')
  const text = useMarketText()
  const { user } = useSession()
  const listing = useListingFor(user?.id ?? '', kind, id)
  if (!listing) return null
  return (
    <section className={cardStyles({ className: 'mt-6 flex flex-col gap-3' })}>
      <div className="flex flex-wrap items-center gap-2">
        <Typography variant="label" as="h2">
          {t('submitPage.status')}
        </Typography>
        <Badge
          tone={
            listing.status === 'published'
              ? 'done'
              : listing.status === 'needsFix'
                ? 'danger'
                : 'info'
          }
        >
          {text.status(listing.status)}
        </Badge>
      </div>
      <Typography variant="body" as="p" role="status" className="flex items-center gap-2">
        {listing.status === 'review' && <Spinner />}
        {listing.status === 'review'
          ? t('submitPage.reviewing')
          : listing.status === 'published'
            ? t('submitPage.published')
            : t('submitPage.needsFix')}
      </Typography>
      {listing.status === 'needsFix' && listing.reason && (
        <Notice tone="danger">{listing.reason}</Notice>
      )}
      <Typography variant="meta" as="p">
        {text.kind(listing.kind)} · {text.price(listing.price)} ·{' '}
        {listing.displayName || t('item.anonymous')}
      </Typography>
      <div className="flex flex-wrap gap-2">
        {listing.status === 'needsFix' && (
          <Button variant="cta" onClick={onEdit}>
            {t('submitPage.again')}
          </Button>
        )}
        <Link to="/market" className={buttonStyles({ variant: 'secondary' })}>
          {t('submitPage.toMarket')}
        </Link>
      </div>
    </section>
  )
}
