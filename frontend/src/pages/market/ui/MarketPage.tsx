import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import {
  MARKET_CATEGORIES,
  useAcquisitions,
  useFollows,
  useHiddenCreators,
  useHiddenListings,
  useListings,
  useMarketCreators,
  type Creator,
  type Listing,
  type MarketCategory,
} from '@/entities/market'
import {
  Button,
  ChipToggle,
  ListEmptyState,
  SegmentedControl,
  TextField,
  Typography,
  buttonStyles,
  pageStyles,
  typographyStyles,
} from '@/shared/ui'
import { ListingRow, ListingRows } from '@/widgets/market-shelf'
import { KitScreenHeader } from '@/widgets/writing-kit'

type Tab = 'all' | 'following'

/** 4-3 마켓 — the fifth tab. 팔로우 lists the creators the owner follows, each with what they have
 *  published; 전체 lists everything newest first, narrowed by a search and by 분류. Rows a hairline
 *  apart, never cards. Nothing from here reaches 홈. */
export function MarketPage() {
  const { t } = useTranslation('market')
  const search = useSearch({ strict: false }) as { tab?: Tab; empty?: 1 }
  const listings = useListings()
  const creators = useMarketCreators()
  const storedFollows = useFollows()
  const hiddenListings = useHiddenListings()
  const hiddenCreators = useHiddenCreators()
  const acquisitions = useAcquisitions()
  const follows = search.empty ? [] : storedFollows
  const [tab, setTab] = useState<Tab>(search.tab ?? (follows.length ? 'following' : 'all'))
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<MarketCategory | null>(null)
  const searchId = useId()

  const creatorOf = (listing: Listing) => creators.find((each) => each.id === listing.creatorId)
  const words = query.trim().toLowerCase()
  const matches = (listing: Listing) => {
    if (!words) return true
    const creator = creatorOf(listing)
    return [
      listing.name,
      t(`kind.${listing.kind}`),
      creator?.name ?? '',
      ...listing.categories.map((each) => t(`category.${each}`)),
    ].some((text) => text.toLowerCase().includes(words))
  }
  const visible = listings.filter(
    (listing) =>
      !hiddenListings.includes(listing.id) &&
      !hiddenCreators.includes(listing.creatorId) &&
      matches(listing),
  )
  const received = (listing: Listing) => acquisitions.some((each) => each.listingId === listing.id)
  const newest = visible
    .filter((listing) => !category || listing.categories.includes(category))
    .toSorted((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
  const followed = follows
    .map((id) => creators.find((creator) => creator.id === id))
    .filter((creator): creator is Creator => !!creator && !hiddenCreators.includes(creator.id))

  return (
    <main className={pageStyles({ width: 'wide', className: 'pt-2 pb-10 sm:pt-6' })}>
      <KitScreenHeader
        title={t('page.title')}
        statement={t('page.statement')}
        actions={
          <Link to="/market/publish" className={buttonStyles({ variant: 'secondary' })}>
            {t('page.share')}
          </Link>
        }
      />
      <div className="mt-6 grid gap-3">
        <SegmentedControl
          value={tab}
          onChange={(value: Tab) => setTab(value)}
          options={(['all', 'following'] as const).map((value) => ({
            value,
            label: t(`page.tabs.${value}`),
          }))}
          ariaLabel={t('page.tabsAria')}
        />
        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            {t('page.searchLabel')}
          </label>
          <Search
            aria-hidden="true"
            className="text-content-tertiary pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <TextField
            id={searchId}
            type="search"
            value={query}
            placeholder={t('page.search')}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {tab === 'following' ? (
        followed.length === 0 ? (
          <ListEmptyState className="mt-8">
            <span className="grid justify-items-center gap-3">
              <span>{t('page.followEmpty')}</span>
              <Button variant="secondary" onClick={() => setTab('all')}>
                {t('page.seeAll')}
              </Button>
            </span>
          </ListEmptyState>
        ) : (
          <div className="mt-6 grid gap-8">
            {followed.map((creator) => {
              const own = visible.filter((listing) => listing.creatorId === creator.id)
              return (
                <section key={creator.id} aria-labelledby={`creator-${creator.id}`}>
                  <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
                    <Typography variant="title" as="h2" id={`creator-${creator.id}`}>
                      {creator.name}
                    </Typography>
                    <Link
                      to="/market/creators/$creatorId"
                      params={{ creatorId: creator.id }}
                      aria-label={t('page.creatorViewAria', { name: creator.name })}
                      className={buttonStyles({ variant: 'ghost', size: 'compact' })}
                    >
                      {t('page.creatorView')}
                    </Link>
                  </div>
                  {own.length === 0 ? (
                    <Typography variant="meta" as="p">
                      {t('page.noMatch')}
                    </Typography>
                  ) : (
                    <ListingRows label={creator.name}>
                      {own.map((listing) => (
                        <ListingRow
                          key={listing.id}
                          listing={listing}
                          received={received(listing)}
                        />
                      ))}
                    </ListingRows>
                  )}
                </section>
              )
            })}
          </div>
        )
      ) : (
        <>
          <fieldset className="mt-6">
            <legend className={typographyStyles({ variant: 'label', className: 'mb-2' })}>
              {t('page.categories')}
            </legend>
            <div className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {MARKET_CATEGORIES.map((each) => (
                <ChipToggle
                  key={each}
                  pressed={category === each}
                  onClick={() => setCategory(category === each ? null : each)}
                >
                  {t(`category.${each}`)}
                </ChipToggle>
              ))}
            </div>
          </fieldset>
          <section aria-labelledby="market-newest" className="mt-6">
            <Typography variant="title" as="h2" id="market-newest" className="mb-1">
              {t('page.newest')}
            </Typography>
            {newest.length === 0 ? (
              <Typography variant="body" as="p" className="text-content-secondary py-6">
                {t('page.noMatch')}
              </Typography>
            ) : (
              <ListingRows label={t('page.newest')}>
                {newest.map((listing) => (
                  <ListingRow
                    key={listing.id}
                    listing={listing}
                    creatorName={creatorOf(listing)?.name}
                    mine={creatorOf(listing)?.mine}
                    received={received(listing)}
                  />
                ))}
              </ListingRows>
            )}
          </section>
        </>
      )}
    </main>
  )
}
