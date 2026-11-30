import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { LayoutTemplate, Image as ImageIcon } from 'lucide-react'
import {
  MARKET_CATEGORIES,
  phraseDecided,
  useMarketAccount,
  useMarketItems,
  useMarketText,
  type MarketCategory,
  type MarketItem,
} from '@/entities/market'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import { useThumbnailStyles } from '@/entities/thumbnail'
import {
  Badge,
  Button,
  ListEmptyState,
  ListRowIcon,
  SegmentedControl,
  Sheet,
  Typography,
  WorkRow,
  listRowStyles,
  pageStyles,
} from '@/shared/ui'
import type { MarketSearch } from '../model/search'

type Section = 'all' | MarketCategory

/** Guide: 마켓 — the tab for looking, after the four that make. It opens on what the operators put
 *  on the shelf this time and why, then everything shelved as thin-ruled rows (never cards), by
 *  section. Taking one home starts from its row; sharing one's own starts from 진열 신청 at the
 *  foot, and what came of each application stands under it. */
export function MarketPage() {
  const { t } = useTranslation('market')
  const { empty } = useSearch({ strict: false }) as MarketSearch
  const items = useMarketItems()
  const { user } = useSession()
  const { listings, received } = useMarketAccount(user?.id ?? '')
  const text = useMarketText()
  const [section, setSection] = useState<Section>('all')
  const [applying, setApplying] = useState(false)
  const shelf = empty ? [] : items
  const featured = shelf.filter((item) => item.featured)
  const rows = shelf.filter((item) => section === 'all' || item.category === section)
  return (
    <main
      className={pageStyles({
        width: 'wide',
        className: 'flex flex-1 flex-col gap-8 pt-4 sm:pt-8',
      })}
    >
      <header className="flex flex-col gap-1">
        <Typography variant="largeTitle" as="h1">
          {t('page.title')}
        </Typography>
        <Typography variant="body" className="text-content-secondary">
          {t('page.lead')}
        </Typography>
      </header>

      {shelf.length === 0 ? (
        <ListEmptyState>{t('page.empty')}</ListEmptyState>
      ) : (
        <>
          {featured.length > 0 && (
            <section aria-labelledby="market-featured" className="flex flex-col gap-2">
              <Typography variant="title" as="h2" id="market-featured">
                {t('page.featured')}
              </Typography>
              <ul className="divide-divider border-divider divide-y border-y">
                {featured.map((item) => (
                  <WorkRow
                    key={item.id}
                    tint
                    link={(props) => (
                      <Link to="/market/$itemId" params={{ itemId: item.id }} {...props} />
                    )}
                    title={item.name}
                    meta={
                      <span className="flex flex-col gap-0.5">
                        {item.reason && (
                          <span className="text-content-secondary">“{item.reason}”</span>
                        )}
                        <span>
                          {text.line(item)} · {text.taken(item)}
                        </span>
                      </span>
                    }
                  />
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="market-list" className="flex flex-col gap-3">
            <Typography variant="title" as="h2" id="market-list" className="sr-only">
              {t('page.list')}
            </Typography>
            <SegmentedControl<Section>
              value={section}
              options={(['all', ...MARKET_CATEGORIES] as const).map((value) => ({
                value,
                label: t(`item.category.${value}`),
              }))}
              onChange={setSection}
              ariaLabel={t('page.categories')}
            />
            {rows.length === 0 ? (
              <ListEmptyState>{t('page.emptyCategory')}</ListEmptyState>
            ) : (
              <ul className="divide-divider border-divider divide-y border-y">
                {rows.map((item) => (
                  <ItemRow key={item.id} item={item} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <div>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setApplying(true)}>
          {t('page.apply')}
        </Button>
      </div>

      {listings.length > 0 && (
        <section aria-labelledby="market-mine" className="flex flex-col gap-2">
          <Typography variant="label" as="h2" id="market-mine">
            {t('page.mine')}
          </Typography>
          <ul className="divide-divider border-divider divide-y border-y">
            {listings.map((listing) => (
              <WorkRow
                key={listing.id}
                link={(props) => (
                  <Link
                    to="/market/submit"
                    search={{ kind: listing.kind, id: listing.sourceId, entry: '/market' }}
                    {...props}
                  />
                )}
                title={listing.sourceName}
                meta={
                  <>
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
                    <span>
                      {text.kind(listing.kind)} · {text.price(listing.price)}
                      {listing.status === 'published' &&
                        ` · ${t('listing.sold', { count: listing.sold })}`}
                    </span>
                  </>
                }
                cue={listing.status === 'needsFix' ? t('page.fix') : undefined}
              />
            ))}
          </ul>
        </section>
      )}

      {received.length > 0 && (
        <section aria-labelledby="market-received" className="flex flex-col gap-2 pb-6">
          <Typography variant="label" as="h2" id="market-received">
            {t('page.received')}
          </Typography>
          <ul className="divide-divider border-divider divide-y border-y">
            {received.map((copy) => {
              const left = copy.phrases.filter((each) => !phraseDecided(each)).length
              return (
                <WorkRow
                  key={copy.id}
                  link={(props) =>
                    copy.templateId ? (
                      <Link
                        to="/templates/$templateId"
                        params={{ templateId: copy.templateId }}
                        {...props}
                      />
                    ) : (
                      <Link to="/market/adopt/$copyId" params={{ copyId: copy.id }} {...props} />
                    )
                  }
                  title={copy.templateId ? copy.finalName : copy.itemName}
                  meta={
                    copy.templateId ? (
                      <Badge tone="done">{t('page.receivedDone')}</Badge>
                    ) : (
                      <Badge tone="warning">
                        {left > 0
                          ? t('page.receivedPreparing', { count: left })
                          : t('page.receivedReady')}
                      </Badge>
                    )
                  }
                  cue={copy.templateId ? undefined : t('page.continue')}
                />
              )
            })}
          </ul>
        </section>
      )}

      <ApplySheet open={applying} onClose={() => setApplying(false)} />
    </main>
  )
}

function ItemRow({ item }: { item: MarketItem }) {
  const text = useMarketText()
  const { user } = useSession()
  return (
    <WorkRow
      link={(props) => <Link to="/market/$itemId" params={{ itemId: item.id }} {...props} />}
      leading={<ListRowIcon icon={item.kind === 'template' ? LayoutTemplate : ImageIcon} />}
      title={item.name}
      meta={
        <span>
          {text.line(item)} · {text.creator(item, user?.id ?? '')}
        </span>
      }
    />
  )
}

/** What the owner can put up: their templates and their own styles, each opening the application
 *  that checks its public copy. */
function ApplySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('market')
  const headingId = useId()
  const { user } = useSession()
  const { templates } = useTemplates(user?.id ?? '')
  const { ready } = useThumbnailStyles(user?.id ?? '')
  const styles = ready.filter((style) => style.origin === 'mine')
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('page.applyTitle')}
        </Typography>
      }
      bodyClassName="px-5 pb-5 sm:px-6"
      footer={
        <div className="flex justify-end px-5 pt-2 pb-5 sm:px-6">
          <Button variant="ghost" onClick={onClose}>
            {t('page.close')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pt-2">
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('page.applyHelp')}
        </Typography>
        {templates.length === 0 && styles.length === 0 && (
          <Typography variant="body" as="p">
            {t('page.applyNone')}
          </Typography>
        )}
        {[
          { key: 'template' as const, heading: t('page.applyTemplates'), rows: templates },
          { key: 'style' as const, heading: t('page.applyStyles'), rows: styles },
        ].map(
          (group) =>
            group.rows.length > 0 && (
              <section key={group.key} className="flex flex-col gap-1">
                <Typography variant="label" as="h3">
                  {group.heading}
                </Typography>
                <ul className="divide-divider border-divider divide-y border-y">
                  {group.rows.map((row) => (
                    <li key={row.id}>
                      <Link
                        to="/market/submit"
                        search={{ kind: group.key, id: row.id, entry: '/market' }}
                        onClick={onClose}
                        className={listRowStyles()}
                      >
                        {row.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
      </div>
    </Sheet>
  )
}
