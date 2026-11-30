import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { FileText, Search, Share2 } from 'lucide-react'
import {
  MARKET_CATEGORIES,
  marketStore,
  placeCount,
  structureParts,
  structureSummary,
  useMarketItems,
  type MarketCategory,
  type MarketItem,
  type MarketKind,
} from '@/entities/market-item'
import { ThumbnailCanvas, frameSummary } from '@/entities/thumbnail-frame'
import { SharePickerSheet } from '@/features/share-to-market'
import { marketIllustration } from '@/shared/assets'
import { formatRelativeTime } from '@/shared/lib'
import {
  Badge,
  Button,
  ChipToggle,
  ListEmptyState,
  ListRowIcon,
  SegmentedControl,
  TextField,
  Typography,
  WorkRow,
  WorkRowList,
  pageStyles,
} from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'

type KindFilter = 'all' | MarketKind

/** Guide: 마켓 (1-4) — a tab of its own, a quiet library rather than a shop: everything is free and
 *  nobody has a profile. Under the tab's large title and one line, a search, a switch between 글
 *  구조 and 썸네일 틀, and a chip row of categories narrow ONE list whose rows are a hairline apart,
 *  not cards. A row says what kind it is, what it holds, its category, how many places and when
 *  it was shared; a frame's row shows its 배치 in miniature. 공유하기 starts sharing one of the
 *  owner's own; an empty 마켓 offers the same. */
export function MarketPage() {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const search = useSearch({ strict: false }) as { empty?: true }
  const { items, marks } = useMarketItems()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [category, setCategory] = useState<MarketCategory | 'all'>('all')
  const [sharing, setSharing] = useState(false)
  const [showHidden, setShowHidden] = useState(false)
  const all = search.empty ? [] : items
  const hidden = all.filter((item) => marks.hidden.includes(item.id))
  const needle = query.trim().toLowerCase()
  const shown = all.filter(
    (item) =>
      (showHidden || !marks.hidden.includes(item.id)) &&
      (kind === 'all' || item.kind === kind) &&
      (category === 'all' || item.category === category) &&
      (!needle ||
        item.name.toLowerCase().includes(needle) ||
        t(`market.category.${item.category}`).includes(needle) ||
        (item.body ?? '').toLowerCase().includes(needle)),
  )
  const filtered = !!needle || kind !== 'all' || category !== 'all'

  return (
    <main className={pageStyles({ width: 'wide', className: 'pt-2 sm:pt-6' })}>
      <KitScreenHeader
        title={t('marketPage.title')}
        statement={t('marketPage.lead')}
        illustration={marketIllustration}
        illustrationSize="section"
        actions={
          <Button variant="secondary" onClick={() => setSharing(true)}>
            <Share2 aria-hidden="true" className="size-4" />
            {t('marketPage.share')}
          </Button>
        }
      />
      <div className="mt-6 flex max-w-3xl flex-col gap-4">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="text-content-tertiary pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2"
          />
          <TextField
            type="search"
            aria-label={t('marketPage.search')}
            placeholder={t('marketPage.search')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-10"
          />
        </div>
        <SegmentedControl
          value={kind}
          onChange={setKind}
          ariaLabel={t('marketPage.kind')}
          options={[
            { value: 'all', label: t('marketPage.all') },
            { value: 'structure', label: t('market.kind.structure') },
            { value: 'frame', label: t('market.kind.frame') },
          ]}
        />
        <div
          role="group"
          aria-label={t('marketPage.categories')}
          className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:px-0"
        >
          <ChipToggle pressed={category === 'all'} onClick={() => setCategory('all')}>
            {t('marketPage.all')}
          </ChipToggle>
          {MARKET_CATEGORIES.map((value) => (
            <ChipToggle key={value} pressed={category === value} onClick={() => setCategory(value)}>
              {t(`market.category.${value}`)}
            </ChipToggle>
          ))}
        </div>

        {all.length === 0 ? (
          <div className="flex flex-col items-center">
            <ListEmptyState illustration={marketIllustration}>
              {t('marketPage.empty')}
            </ListEmptyState>
            <Button variant="cta" onClick={() => setSharing(true)}>
              {t('marketPage.shareOwn')}
            </Button>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Typography variant="body" role="status" className="text-content-secondary">
              {t('marketPage.noMatch')}
            </Typography>
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => {
                  setQuery('')
                  setKind('all')
                  setCategory('all')
                }}
              >
                {t('marketPage.clear')}
              </Button>
            )}
          </div>
        ) : (
          <WorkRowList plain label={t('marketPage.items')}>
            {shown.map((item) => (
              <MarketRow
                key={item.id}
                item={item}
                saved={marks.saved.includes(item.id)}
                hidden={marks.hidden.includes(item.id)}
              />
            ))}
          </WorkRowList>
        )}
        {hidden.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2">
            <Typography variant="meta" as="p" id={`${id}-hidden`}>
              {t('marketPage.hidden', { count: hidden.length })}
            </Typography>
            <Button
              variant="ghost"
              size="compact"
              aria-pressed={showHidden}
              aria-describedby={`${id}-hidden`}
              onClick={() => setShowHidden(!showHidden)}
            >
              {t('marketPage.showHidden')}
            </Button>
          </div>
        )}
      </div>
      <SharePickerSheet open={sharing} onClose={() => setSharing(false)} entry="/market" />
    </main>
  )
}

function MarketRow({ item, saved, hidden }: { item: MarketItem; saved: boolean; hidden: boolean }) {
  const { t } = useTranslation('thumbnails')
  const parts = item.body ? structureParts(item.body) : []
  return (
    <WorkRow
      link={(props) => (
        <Link to="/market/$itemId" params={{ itemId: item.id }} search={{}} {...props} />
      )}
      leading={
        item.kind === 'frame' && item.layout ? (
          <span className="block w-12">
            <ThumbnailCanvas
              layout={item.layout}
              variant="layout"
              text=""
              label={t('frame.layoutLabel', {
                name: item.name,
                summary: frameSummary(item.layout),
              })}
            />
          </span>
        ) : (
          <ListRowIcon icon={FileText} />
        )
      }
      title={item.name}
      meta={
        <>
          <Badge tone={item.kind === 'frame' ? 'info' : 'neutral'}>
            {t(`market.kind.${item.kind}`)}
          </Badge>
          {item.mine && <Badge tone="accent">{t('marketPage.mine')}</Badge>}
          {saved && <Badge tone="success">{t('marketPage.saved')}</Badge>}
          <span className="w-full truncate">
            {item.kind === 'structure'
              ? structureSummary(parts)
              : item.layout && frameSummary(item.layout)}
          </span>
          <span>
            {[
              t(`market.category.${item.category}`),
              ...(item.kind === 'structure'
                ? [t('market.places', { count: placeCount(parts) })]
                : []),
              formatRelativeTime(item.sharedAt),
            ].join(' · ')}
          </span>
        </>
      }
      action={
        hidden ? (
          <Button
            variant="ghost"
            size="compact"
            onClick={() => marketStore.mark('hidden', item.id, false)}
          >
            {t('marketPage.showHidden')}
          </Button>
        ) : undefined
      }
    />
  )
}
