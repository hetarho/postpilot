import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import { Bookmark, EyeOff, Flag } from 'lucide-react'
import { marketStore, placeCount, structureParts, useMarketItem } from '@/entities/market-item'
import { useSession } from '@/entities/session'
import { TemplatePreview } from '@/entities/template'
import { ThumbnailCanvas, frameSummary } from '@/entities/thumbnail-frame'
import { ImportMarketItem } from '@/features/import-market-item'
import { formatRelativeTime } from '@/shared/lib'
import { Button, Dialog, Notice, PageFrame, TitleRow, Typography, buttonStyles } from '@/shared/ui'

/** Guide: one 마켓 item (1-5). Its kind and numbers first — category, kind, how many places, who
 *  shared it as a number, how many took it, when — then one line on what was emptied, then the
 *  shape itself: a structure as the template preview every template screen draws, a frame as its
 *  배치 with nothing in it. Under it the item is free, and can be kept, hidden or reported; the
 *  screen ends on its one action, taking a copy. */
export function MarketItemPage() {
  const { t } = useTranslation('thumbnails')
  const { itemId = '' } = useParams({ strict: false }) as { itemId?: string }
  const search = useSearch({ strict: false }) as { published?: true }
  const { user } = useSession()
  const { item, marks } = useMarketItem(itemId)
  const [reporting, setReporting] = useState(false)
  if (!item)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{t('item.missing')}</span>
          <Link to="/market" search={{}} className={buttonStyles({ variant: 'ghost' })}>
            {t('item.backToMarket')}
          </Link>
        </Notice>
      </PageFrame>
    )
  const parts = item.body ? structureParts(item.body) : []
  const saved = marks.saved.includes(item.id)
  const hidden = marks.hidden.includes(item.id)
  const reported = marks.reported.includes(item.id)
  const goals = [
    item.targetLength ? t('item.goalLength', { length: item.targetLength }) : undefined,
    item.tagCount ? t('item.goalTags', { tags: item.tagCount }) : undefined,
  ].filter(Boolean)
  return (
    <PageFrame width="prose" className="flex flex-col gap-5 py-4 sm:py-8">
      {search.published && (
        <Notice tone="success" role="status">
          {t('item.published')}
        </Notice>
      )}
      <header className="flex flex-col gap-1">
        <TitleRow variant="largeTitle">
          <Typography variant="largeTitle" as="h1" className="break-words">
            {item.name}
          </Typography>
        </TitleRow>
        <Typography variant="label" as="p">
          {t('market.structureMeta', {
            category: t(`market.category.${item.category}`),
            kind: t(`market.kind.${item.kind}`),
            count: item.kind === 'structure' ? placeCount(parts) : 2,
          })}
        </Typography>
        <Typography variant="meta" as="p">
          {t('item.sharedBy', {
            sharer: item.sharer,
            count: item.receivers,
            when: formatRelativeTime(item.sharedAt),
          })}
        </Typography>
      </header>
      <Typography variant="body" className="text-content-secondary">
        {item.kind === 'structure' ? t('item.structureEmpty') : t('item.frameEmpty')}
      </Typography>
      {item.kind === 'structure' ? (
        <>
          <TemplatePreview titleArea={item.titleArea ?? ''} body={item.body ?? ''} />
          {goals.length > 0 && (
            <Typography variant="label" as="p">
              {goals.join(' · ')}
            </Typography>
          )}
        </>
      ) : (
        item.layout && (
          <div className="flex flex-col gap-2">
            <div className="w-full max-w-xs">
              <ThumbnailCanvas
                layout={item.layout}
                variant="layout"
                text=""
                label={t('frame.layoutLabel', {
                  name: item.name,
                  summary: frameSummary(item.layout),
                })}
                className="shadow-sm"
              />
            </div>
            <Typography variant="label" as="p">
              {frameSummary(item.layout)} ·{' '}
              {t('item.frameDetail', {
                font: t(`frame.font.${item.layout.font}`),
                margin: t(`frame.swatch.${item.layout.margin}`),
              })}
            </Typography>
          </div>
        )
      )}
      <div
        role="group"
        aria-label={t('item.actions')}
        className="border-divider flex flex-wrap items-center gap-2 border-y py-3"
      >
        <Typography variant="fieldTitle" as="span" className="mr-auto">
          {t('market.free')}
        </Typography>
        <Button
          variant="secondary"
          size="compact"
          aria-pressed={saved}
          onClick={() => marketStore.mark('saved', item.id, !saved)}
        >
          <Bookmark aria-hidden="true" className="size-4" />
          {t('item.save')}
        </Button>
        <Button
          variant="secondary"
          size="compact"
          onClick={() => marketStore.mark('hidden', item.id, !hidden)}
        >
          <EyeOff aria-hidden="true" className="size-4" />
          {hidden ? t('item.unhide') : t('item.hide')}
        </Button>
        <Button
          variant="ghost"
          size="compact"
          disabled={reported}
          onClick={() => setReporting(true)}
        >
          <Flag aria-hidden="true" className="size-4" />
          {t('item.report')}
        </Button>
      </div>
      <Typography variant="meta" as="p" role="status" className="-mt-3 min-h-4">
        {reported ? t('item.reported') : ''}
      </Typography>
      <ImportMarketItem key={item.id} item={item} ownerId={user?.id ?? ''} />
      {reporting && (
        <Dialog
          open
          title={t('item.reportTitle')}
          confirmLabel={t('item.reportConfirm')}
          onConfirm={() => {
            marketStore.mark('reported', item.id, true)
            marketStore.mark('hidden', item.id, true)
            setReporting(false)
          }}
          onClose={() => setReporting(false)}
        >
          {t('item.reportBody')}
        </Dialog>
      )}
    </PageFrame>
  )
}
