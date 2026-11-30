import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from '@tanstack/react-router'
import {
  MARKET_KINDS,
  useAcquisitions,
  useListings,
  useMarketCreator,
  type MarketKind,
} from '@/entities/market'
import { CreatorCurateActions } from '@/features/curate-listing'
import { FollowButton } from '@/features/follow-creator'
import {
  ListEmptyState,
  Notice,
  PageFrame,
  SegmentedControl,
  Typography,
  buttonStyles,
} from '@/shared/ui'
import { ListingRow, ListingRows } from '@/widgets/market-shelf'

/** 4-5 크리에이터 페이지: the public name, what they make and their one line, 팔로우, and what they
 *  published by kind. Nothing of their account — no email, no blog address, no post — is here. */
export function CreatorPage() {
  const { t } = useTranslation('market')
  const { creatorId } = useParams({ strict: false }) as { creatorId?: string }
  const creator = useMarketCreator(creatorId)
  const listings = useListings().filter((listing) => listing.creatorId === creatorId)
  const acquisitions = useAcquisitions()
  const firstKind = MARKET_KINDS.find((kind) => listings.some((listing) => listing.kind === kind))
  const [kind, setKind] = useState<MarketKind | undefined>(undefined)
  const shown = kind ?? firstKind ?? 'set'

  if (!creator)
    return (
      <PageFrame width="prose">
        <ListEmptyState>
          <span className="grid justify-items-center gap-3">
            <span>{t('creator.notFound')}</span>
            <Link to="/market" className={buttonStyles({ variant: 'secondary' })}>
              {t('listing.backToMarket')}
            </Link>
          </span>
        </ListEmptyState>
      </PageFrame>
    )

  const rows = listings.filter((listing) => listing.kind === shown)
  return (
    <PageFrame width="prose" className="pb-10">
      <header className="grid gap-2">
        <Typography variant="largeTitle" as="h1">
          {creator.name}
        </Typography>
        <Typography variant="meta" as="p">
          {creator.categories.map((each) => t(`category.${each}`)).join(' · ')}
        </Typography>
        {creator.intro && (
          <Typography variant="body" as="p" className="text-content-secondary">
            “{creator.intro}”
          </Typography>
        )}
        <div className="mt-2">
          {creator.mine ? (
            <Notice tone="info">{t('creator.mine')}</Notice>
          ) : (
            <FollowButton creatorId={creator.id} name={creator.name} variant="cta" />
          )}
        </div>
      </header>

      <div className="mt-8">
        <SegmentedControl
          value={shown}
          onChange={(value: MarketKind) => setKind(value)}
          options={MARKET_KINDS.map((value) => ({ value, label: t(`kind.${value}`) }))}
          ariaLabel={t('creator.kinds')}
        />
      </div>
      {rows.length === 0 ? (
        <Typography variant="body" as="p" className="text-content-secondary py-6">
          {t('creator.empty')}
        </Typography>
      ) : (
        <ListingRows label={t(`kind.${shown}`)} className="mt-4">
          {rows.map((listing) => (
            <ListingRow
              key={listing.id}
              listing={listing}
              received={acquisitions.some((each) => each.listingId === listing.id)}
            />
          ))}
        </ListingRows>
      )}

      <Typography variant="meta" as="p" className="mt-6">
        {t('creator.privacy')}
      </Typography>
      {!creator.mine && (
        <div className="mt-4">
          <CreatorCurateActions creatorId={creator.id} name={creator.name} />
        </div>
      )}
    </PageFrame>
  )
}
