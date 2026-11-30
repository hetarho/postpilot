import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CoverArt } from '@/entities/cover'
import { useListing, useMarketCreator, useSales } from '@/entities/market'
import { usePost, usePosts } from '@/entities/post'
import { TemplatePreview } from '@/entities/template'
import { AcquireListing } from '@/features/acquire-listing'
import { ListingCurateActions } from '@/features/curate-listing'
import { FollowButton } from '@/features/follow-creator'
import { slotCount } from '@/features/publish-listing'
import {
  Button,
  Carousel,
  ListEmptyState,
  Notice,
  PageFrame,
  Sheet,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'

const ALL = ['color', 'ornament', 'layout'] as const

/** 4-4 세트 상세: the listing's examples to swipe — each reference design, the photo's place filled
 *  with one of the owner's own photos, the template's structure — then what it is and who made
 *  it, what is in it and what is not, its usage terms and how many received it, and 받기 with its
 *  price against the balance. A later version than the one received is offered as a separate
 *  copy. */
export function ListingPage() {
  const { t } = useTranslation('market')
  const { listingId } = useParams({ strict: false }) as { listingId?: string }
  const search = useSearch({ strict: false }) as { published?: 1 }
  const listing = useListing(listingId)
  const creator = useMarketCreator(listing?.creatorId)
  const sales = useSales().filter((sale) => sale.listingId === listingId)
  const latestPost = usePosts().posts[0]?.slug ?? ''
  const { post } = usePost(latestPost, { enabled: !!latestPost })
  const sample = post?.images[0]?.viewUrl
  const [slide, setSlide] = useState(0)
  const [sheet, setSheet] = useState<'usage' | 'structure' | null>(null)
  const [publishedSeen, setPublishedSeen] = useState(false)
  const usageId = useId()
  const structureId = useId()

  if (!listing || !creator)
    return (
      <PageFrame width="prose">
        <ListEmptyState>
          <span className="grid justify-items-center gap-3">
            <span>{t('listing.notFound')}</span>
            <Link to="/market" className={buttonStyles({ variant: 'secondary' })}>
              {t('listing.backToMarket')}
            </Link>
          </span>
        </ListEmptyState>
      </PageFrame>
    )

  const thumbnail = listing.thumbnail
  const slides: { key: string; label: string; body: ReactNode }[] = [
    ...(thumbnail?.variants.map((variant, index) => ({
      key: `reference-${index}`,
      label: t('listing.slideReference', { index: index + 1 }),
      body: (
        <CoverArt
          look={thumbnail.look}
          variant={variant}
          ratio="1:1"
          follow={ALL}
          label={t('listing.slideReference', { index: index + 1 })}
        />
      ),
    })) ?? []),
    ...(thumbnail
      ? [
          {
            key: 'example',
            label: t('listing.slideExample'),
            body: (
              <CoverArt
                look={thumbnail.look}
                variant={thumbnail.variants[0] ?? 0}
                ratio="1:1"
                follow={ALL}
                title={t('listing.exampleTitle')}
                photoHref={sample}
                label={t('listing.slideExample')}
              />
            ),
          },
        ]
      : []),
    ...(listing.template
      ? [
          {
            key: 'template',
            label: t('listing.slideTemplate'),
            body: (
              <div className="bg-surface-raised aspect-square overflow-hidden rounded-lg p-4 shadow-sm">
                <TemplatePreview
                  titleArea={listing.template.titleArea}
                  body={listing.template.body}
                  variant="thumbnail"
                />
              </div>
            ),
          },
        ]
      : []),
  ]
  const index = Math.min(slide, slides.length - 1)

  return (
    <PageFrame width="prose" className="flex flex-1 flex-col pb-0">
      <div className="flex flex-col gap-6 pb-6">
        {search.published && !publishedSeen && (
          <Notice tone="success" role="status">
            <span className="flex flex-wrap items-center gap-x-3">
              <span>{t('listing.published')}</span>
              <Button variant="ghost" size="compact" onClick={() => setPublishedSeen(true)}>
                {t('listing.done')}
              </Button>
            </span>
          </Notice>
        )}
        <div className="grid gap-2">
          <Carousel index={index} onIndexChange={setSlide} label={t('listing.slides')}>
            {slides.map((each) => (
              <div key={each.key} className="mx-auto w-full max-w-sm">
                {each.body}
              </div>
            ))}
          </Carousel>
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('listing.previous')}
              disabled={index === 0}
              onClick={() => setSlide(index - 1)}
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Button>
            <Typography variant="meta" as="p" role="status" className="min-w-32 text-center">
              {slides[index]?.label} ·{' '}
              {t('listing.position', { index: index + 1, count: slides.length })}
            </Typography>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('listing.next')}
              disabled={index >= slides.length - 1}
              onClick={() => setSlide(index + 1)}
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </Button>
          </div>
        </div>

        <header className="grid gap-3">
          <Typography variant="title" as="h1">
            {t('listing.heading', {
              name: listing.name,
              kind: t(`kind.${listing.kind}`),
              version: listing.version,
            })}
          </Typography>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/market/creators/$creatorId"
              params={{ creatorId: creator.id }}
              className={typographyStyles({
                variant: 'fieldTitle',
                className:
                  'text-link-fg hover:text-link-fg-hover inline-flex min-h-11 items-center',
              })}
            >
              {creator.name}
            </Link>
            {!creator.mine && <FollowButton creatorId={creator.id} name={creator.name} />}
          </div>
        </header>

        {creator.mine && (
          <Notice tone="info">
            <span className="grid gap-1">
              <span>{t('listing.mineNote')}</span>
              <span>
                {t('listing.mineSales', {
                  count: sales.length,
                  credits: sales.reduce((sum, sale) => sum + sale.credits, 0),
                })}
              </span>
            </span>
          </Notice>
        )}

        <dl className="divide-divider border-divider grid divide-y border-y">
          <div className="grid gap-1 py-3">
            <dt className={typographyStyles({ variant: 'label' })}>{t('listing.contains')}</dt>
            {thumbnail && (
              <dd className={typographyStyles({ variant: 'body' })}>
                {t('listing.containsThumbnail', {
                  count: thumbnail.variants.length,
                  layouts: thumbnail.layouts.join(' · '),
                })}
                {thumbnail.memo ? ` · ${t('listing.containsMemo')}` : ''}
              </dd>
            )}
            {listing.template && (
              <dd
                className={typographyStyles({
                  variant: 'body',
                  className: 'flex flex-wrap items-center gap-x-2',
                })}
              >
                <span>
                  {t('listing.containsTemplate', { count: slotCount(listing.template.body) })}
                </span>
                <Button
                  variant="ghost"
                  size="compact"
                  className="-ml-2"
                  onClick={() => setSheet('structure')}
                >
                  {t('listing.structure')}
                </Button>
              </dd>
            )}
          </div>
          <div className="grid gap-1 py-3">
            <dt className={typographyStyles({ variant: 'label' })}>{t('listing.notContains')}</dt>
            <dd className={typographyStyles({ variant: 'body' })}>
              {t('listing.notContainsList')}
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 py-3">
            <dt className={typographyStyles({ variant: 'label' })}>{t('listing.usage')}</dt>
            <dd className="flex items-center gap-3">
              <Button variant="ghost" size="compact" onClick={() => setSheet('usage')}>
                {t('listing.usageDetails')}
              </Button>
              <span className={typographyStyles({ variant: 'meta' })}>
                {t('received', { count: listing.received })}
              </span>
            </dd>
          </div>
          {listing.version > 1 && (
            <div className="grid gap-1 py-3">
              <dt className={typographyStyles({ variant: 'label' })}>
                {t('listing.changes', { version: listing.version })}
              </dt>
              <dd className={typographyStyles({ variant: 'body' })}>{listing.changeNote}</dd>
            </div>
          )}
        </dl>

        {!creator.mine && <ListingCurateActions listingId={listing.id} name={listing.name} />}
      </div>

      {!creator.mine && (
        <div className="mt-auto">
          <AcquireListing listing={listing} />
        </div>
      )}

      <Sheet
        open={sheet === 'usage'}
        labelledBy={usageId}
        onClose={() => setSheet(null)}
        header={
          <Typography variant="title" as="h2" id={usageId} className="px-5 pt-5 sm:px-6">
            {t('listing.usage')}
          </Typography>
        }
        bodyClassName="px-5 pb-6 sm:px-6"
      >
        <Typography variant="body" as="p" className="mb-3">
          {listing.usage.summary}
        </Typography>
        <ul className="grid list-disc gap-2 pl-5">
          {listing.usage.details.map((line) => (
            <li key={line} className={typographyStyles({ variant: 'body' })}>
              {line}
            </li>
          ))}
        </ul>
      </Sheet>
      {listing.template && (
        <Sheet
          open={sheet === 'structure'}
          labelledBy={structureId}
          onClose={() => setSheet(null)}
          size="wide"
          header={
            <Typography variant="title" as="h2" id={structureId} className="px-5 pt-5 sm:px-6">
              {t('listing.structureTitle', { name: listing.template.name })}
            </Typography>
          }
          bodyClassName="px-5 pb-6 sm:px-6"
        >
          <TemplatePreview titleArea={listing.template.titleArea} body={listing.template.body} />
        </Sheet>
      )}
    </PageFrame>
  )
}
