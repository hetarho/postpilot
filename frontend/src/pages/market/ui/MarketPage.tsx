import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Search, Share2 } from 'lucide-react'
import { useCollageTemplates } from '@/entities/collage'
import {
  isVariant,
  unhideItem,
  useHiddenItems,
  useMarketItems,
  useTakenTemplates,
} from '@/entities/market'
import {
  ActionBar,
  ActionMenu,
  Badge,
  Button,
  FieldLabel,
  ListEmptyState,
  SegmentedControl,
  Sheet,
  TextField,
  Typography,
  WorkRow,
  WorkRowList,
  buttonStyles,
  pageStyles,
} from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'
import { marketSearchSchema, type MarketKindFilter, type MarketTab } from '../model/search'
import { MarketRow } from './MarketRow'

/** 5-3 장터 — the fifth tab. Forms are taken, made one's own and shared again, free: 새 변형 (the
 *  changed copies, newest first), 원형 (the originals, each with how many variants it has) and 담아
 *  둔 것 (what this account took and saved as its own). Items are lines between hairlines, never
 *  cards. Nothing here is anyone's activity feed, and 홈 shows none of it. */
export function MarketPage() {
  const { t } = useTranslation('market')
  const navigate = useNavigate()
  const search = marketSearchSchema(useSearch({ strict: false }) as Record<string, unknown>)
  const tab: MarketTab = search.tab ?? 'new'
  const kind: MarketKindFilter = search.kind ?? 'all'
  const [query, setQuery] = useState(search.q ?? '')
  const [sharing, setSharing] = useState(false)
  const searchId = useId()
  const stored = useMarketItems()
  const hidden = useHiddenItems()
  const all =
    search.empty === '1'
      ? []
      : search.empty === 'variants'
        ? stored.filter((item) => !isVariant(item))
        : stored
  const words = query.trim().toLowerCase()
  const visible = all.filter(
    (item) =>
      !hidden.includes(item.id) &&
      (kind === 'all' || item.kind === kind) &&
      (!words ||
        [item.name, item.headline, item.nickname, ...item.changes.map((change) => change.kind)]
          .join(' ')
          .toLowerCase()
          .includes(words)),
  )
  const variants = visible
    .filter(isVariant)
    .toSorted((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  const originals = visible.filter((item) => !isVariant(item))
  const originalsAll = all.filter((item) => !isVariant(item))
  const setSearch = (change: Partial<ReturnType<typeof marketSearchSchema>>) =>
    void navigate({
      to: '/market',
      search: { ...search, ...change },
      replace: true,
      resetScroll: false,
    })
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader title={t('page.title')} statement={t('page.statement')} />

      <div className="mt-6 flex items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <FieldLabel htmlFor={searchId} className="sr-only">
            {t('page.search')}
          </FieldLabel>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="text-content-tertiary pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <TextField
              id={searchId}
              type="search"
              value={query}
              placeholder={t('page.search')}
              className="pl-9"
              onChange={(event) => setQuery(event.target.value)}
              onBlur={() => setSearch({ q: query.trim() || undefined })}
            />
          </div>
        </div>
        <ActionMenu
          label={t('page.kind')}
          triggerLabel={t(`page.kindValue.${kind}`)}
          items={(['all', 'collage', 'template'] as const).map((value) => ({
            id: value,
            label: t(`page.kindValue.${value}`),
            onSelect: () => setSearch({ kind: value === 'all' ? undefined : value }),
          }))}
        />
      </div>

      <SegmentedControl
        value={tab}
        options={(['new', 'original', 'kept'] as const).map((value) => ({
          value,
          label: t(`page.tabs.${value}`),
        }))}
        onChange={(value) => setSearch({ tab: value === 'new' ? undefined : value })}
        ariaLabel={t('page.tabsAria')}
        className="mt-4"
      />

      {hidden.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Typography variant="meta" as="p">
            {t('page.hiddenCount', { hidden: hidden.length })}
          </Typography>
          <Button
            variant="ghost"
            size="compact"
            onClick={() => {
              for (const id of hidden) unhideItem(id)
            }}
          >
            {t('page.unhide')}
          </Button>
        </div>
      )}

      <div className="mt-4">
        {tab === 'new' &&
          (variants.length > 0 ? (
            <ItemLines label={t('page.tabs.new')}>
              {variants.map((item) => (
                <MarketRow
                  key={item.id}
                  item={item}
                  origin={all.find((each) => each.id === item.originId)}
                />
              ))}
            </ItemLines>
          ) : originalsAll.length > 0 && !words && kind === 'all' ? (
            <ListEmptyState>
              <span className="flex flex-col items-center gap-3">
                <span>{t('page.onlyOriginals', { originals: originalsAll.length })}</span>
                <Button variant="secondary" onClick={() => setSearch({ tab: 'original' })}>
                  {t('page.seeOriginals')}
                </Button>
              </span>
            </ListEmptyState>
          ) : (
            <ListEmptyState>
              {words || kind !== 'all' ? t('page.noMatch') : t('page.noVariants')}
            </ListEmptyState>
          ))}
        {tab === 'original' &&
          (originals.length > 0 ? (
            <ItemLines label={t('page.tabs.original')}>
              {originals.map((item) => (
                <MarketRow
                  key={item.id}
                  item={item}
                  variants={all.filter((each) => each.originId === item.id).length}
                />
              ))}
            </ItemLines>
          ) : (
            <ListEmptyState>
              {words || kind !== 'all' ? t('page.noMatch') : t('page.firstOriginal')}
            </ListEmptyState>
          ))}
        {tab === 'kept' && <KeptList />}
      </div>

      <ActionBar dock="list" className="mt-auto w-full sm:w-fit">
        <Button
          variant="cta"
          size="hero"
          className="w-full sm:w-auto"
          onClick={() => setSharing(true)}
        >
          <Share2 aria-hidden="true" className="size-5 shrink-0" />
          {t('page.share')}
        </Button>
      </ActionBar>
      <ShareChooser open={sharing} onClose={() => setSharing(false)} />
    </main>
  )
}

/** The market's lines: a hairline above, between and below, and no card behind them. */
function ItemLines({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul aria-label={label} className="divide-divider border-divider divide-y border-y">
      {children}
    </ul>
  )
}

/** 담아 둔 것: the forms this account took from the market and saved as its own copies. */
function KeptList() {
  const { t } = useTranslation(['market', 'covers'])
  const collages = useCollageTemplates().filter((template) => template.origin)
  const taken = useTakenTemplates()
  if (collages.length + taken.length === 0)
    return <ListEmptyState>{t('page.keptEmpty')}</ListEmptyState>
  return (
    <WorkRowList label={t('page.tabs.kept')}>
      {collages.map((template) => (
        <WorkRow
          key={template.id}
          link={(props) => (
            <Link to="/thumbnails/$templateId" params={{ templateId: template.id }} {...props} />
          )}
          title={template.name}
          meta={
            <>
              <Badge tone="neutral">{t('kinds.collage')}</Badge>
              <span>
                {t('page.keptOrigin', {
                  name: template.origin!.name,
                  nickname: template.origin!.nickname,
                })}
              </span>
              {template.purpose && <span>{template.purpose}</span>}
            </>
          }
        />
      ))}
      {taken.map((each) => (
        <WorkRow
          key={each.id}
          link={(props) => (
            <Link to="/market/$itemId" params={{ itemId: each.itemId }} {...props} />
          )}
          title={each.name}
          meta={
            <>
              <Badge tone="neutral">{t('kinds.template')}</Badge>
              <span>
                {t('page.keptOrigin', { name: each.originName, nickname: each.nickname })}
              </span>
              {each.purpose && <span>{each.purpose}</span>}
              <span>{t('page.keptSlots', { slots: each.structure.slots.length })}</span>
            </>
          }
        />
      ))}
    </WorkRowList>
  )
}

/** 내 형식 나누기: which of the account's collage templates to share, each saying whether it can
 *  be (a copy of an original that forbids re-sharing cannot). */
function ShareChooser({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation(['market', 'covers'])
  const navigate = useNavigate()
  const templates = useCollageTemplates()
  return (
    <Sheet
      open={open}
      label={t('page.share')}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" className="mb-2">
          {t('page.share')}
        </Typography>
      }
    >
      <div className="flex flex-col gap-3">
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('page.shareHelp')}
        </Typography>
        {templates.length === 0 ? (
          <Link to="/thumbnails/new" className={buttonStyles({ variant: 'secondary' })}>
            {t('thumbnails.create', { ns: 'covers' })}
          </Link>
        ) : (
          <ul className="divide-divider border-divider divide-y border-y">
            {templates.map((template) => {
              const blocked = template.origin && !template.origin.reshare
              return (
                <li key={template.id} className="flex min-h-14 items-center gap-3 py-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Typography variant="label" as="span" className="text-content-primary">
                      {template.name}
                    </Typography>
                    <Typography variant="meta" as="span">
                      {blocked
                        ? t('page.shareBlocked', { nickname: template.origin!.nickname })
                        : template.origin
                          ? t('page.shareAsVariant', { name: template.origin.name })
                          : t('page.shareAsOriginal')}
                    </Typography>
                  </span>
                  <Button
                    variant="secondary"
                    size="compact"
                    disabled={blocked}
                    onClick={() => {
                      onClose()
                      void navigate({
                        to: '/thumbnails/$templateId/share',
                        params: { templateId: template.id },
                      })
                    }}
                  >
                    {t('page.shareThis')}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
