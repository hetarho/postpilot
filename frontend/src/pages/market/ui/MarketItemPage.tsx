import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import { useCollageTemplates, useCoversOf } from '@/entities/collage'
import {
  MarketItemStructure,
  addReview,
  hideItem,
  isVariant,
  reportItem,
  unhideItem,
  useChangeText,
  useHiddenItems,
  useMarketItem,
  useMarketItems,
  useMarketNickname,
  useReportedItems,
  type MarketItem,
} from '@/entities/market'
import { usePost } from '@/entities/post'
import {
  ActionBar,
  Badge,
  Button,
  FieldLabel,
  Notice,
  PageFrame,
  RadioGroup,
  SegmentedControl,
  Sheet,
  Textarea,
  TitleRow,
  Typography,
  buttonStyles,
} from '@/shared/ui'
import { marketItemSearchSchema } from '../model/search'

/** 5-4 형식 상세 — one item: who shared it and from which original, its structure (a variant can
 *  be read against its original), what changed and why, its other variants, the lines written by
 *  accounts that used it, and 내 용도로 바꾸기 — the one way to take it. 한 줄 쓰기 opens only for an
 *  account that applied this form to a post and took it to ⑤ 완성; it says the form was used, never
 *  that anything was published. */
export function MarketItemPage() {
  const { itemId } = useParams({ strict: false }) as { itemId?: string }
  const item = useMarketItem(itemId)
  const { t } = useTranslation('market')
  if (!item)
    return (
      <PageFrame width="prose">
        <Notice tone="danger" role="alert" className="mt-4">
          {t('detail.notFound')}
        </Notice>
      </PageFrame>
    )
  return <ItemDetail key={item.id} item={item} />
}

function ItemDetail({ item }: { item: MarketItem }) {
  const { t } = useTranslation(['market', 'covers'])
  const search = marketItemSearchSchema(useSearch({ strict: false }) as Record<string, unknown>)
  const changeText = useChangeText()
  const items = useMarketItems()
  const hidden = useHiddenItems().includes(item.id)
  const reported = useReportedItems().includes(item.id)
  const origin = items.find((each) => each.id === item.originId)
  const family = items.filter(
    (each) =>
      each.id !== item.id &&
      (each.originId ?? each.id) === (item.originId ?? item.id) &&
      isVariant(each),
  )
  const [side, setSide] = useState<'origin' | 'variant'>('variant')
  const [sheet, setSheet] = useState<'variants' | 'review' | 'report'>()
  const shown = side === 'origin' && origin ? origin : item
  const taken = useCollageTemplates().filter((template) => template.origin?.itemId === item.id)
  const eligible = useUsedToFinish(taken.map((template) => template.id))
  const variant = isVariant(item)
  return (
    <PageFrame width="prose" className="flex flex-1 flex-col">
      {search.published && (
        <Notice tone="success" role="status" className="mb-4">
          {t('detail.published')}
        </Notice>
      )}
      <TitleRow>
        <Typography variant="largeTitle" as="h1">
          {t('detail.title', { name: item.name, kind: t(`kinds.${item.kind}`) })}
        </Typography>
      </TitleRow>
      <Typography variant="body" as="p" className="text-content-secondary mt-1">
        {t('byline', { nickname: item.nickname })}
        {origin && (
          <>
            {' · '}
            <Link
              to="/market/$itemId"
              params={{ itemId: origin.id }}
              className="text-link-fg underline underline-offset-2"
            >
              {t('originLine', { name: origin.name })}
            </Link>
          </>
        )}
        {!variant && ` · ${t('original')}`}
      </Typography>
      {hidden && (
        <Notice tone="info" role="status" className="mt-4">
          <span className="flex flex-wrap items-center gap-2">
            {t('detail.hidden')}
            <Button variant="ghost" size="compact" onClick={() => unhideItem(item.id)}>
              {t('detail.unhide')}
            </Button>
          </span>
        </Notice>
      )}
      {reported && (
        <Notice tone="info" role="status" className="mt-4">
          {t('detail.reported')}
        </Notice>
      )}

      {variant && origin && (
        <SegmentedControl
          value={side}
          options={[
            { value: 'origin', label: t('detail.seeOrigin') },
            { value: 'variant', label: t('detail.seeVariant') },
          ]}
          onChange={setSide}
          ariaLabel={t('detail.sideAria')}
          className="mt-6"
        />
      )}
      <div className="mx-auto mt-4 w-full max-w-xs">
        <MarketItemStructure item={shown} />
      </div>

      {variant && (
        <section aria-label={t('detail.changesAria')} className="mt-6 flex flex-col gap-1">
          <Typography variant="body" as="p">
            {t('detail.changes', { list: changeText.all(item.changes, item.kind).join(' · ') })}
          </Typography>
          {item.reason && (
            <Typography variant="body" as="p" className="text-content-secondary">
              {t('detail.reason', { reason: item.reason })}
            </Typography>
          )}
        </section>
      )}

      <section
        aria-labelledby="family"
        className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1"
      >
        <Typography variant="label" as="h2" id="family">
          {variant
            ? t('detail.otherVariants', { variants: family.length })
            : t('detail.variantsOf', { variants: family.length })}
        </Typography>
        {family.length > 0 ? (
          <Button variant="ghost" size="compact" onClick={() => setSheet('variants')}>
            {t('detail.seeAll')}
          </Button>
        ) : (
          <Typography variant="meta" as="p" className="w-full">
            {item.reshare ? t('detail.noVariants') : t('detail.noReshare')}
          </Typography>
        )}
      </section>

      <section aria-labelledby="reviews" className="mt-6 flex flex-col gap-2">
        <Typography variant="label" as="h2" id="reviews">
          {t('detail.reviews', { reviews: item.reviews.length })}
        </Typography>
        {item.reviews.length === 0 ? (
          <Typography variant="meta" as="p">
            {t('detail.noReviews')}
          </Typography>
        ) : (
          <ul className="divide-divider border-divider divide-y border-y">
            {item.reviews.map((review) => (
              <li key={review.id} className="py-2">
                <Typography variant="body" as="p">
                  “{review.text}”
                </Typography>
                <Typography variant="meta" as="p">
                  {t('byline', { nickname: review.nickname })}
                </Typography>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Badge tone="neutral">{t('free')}</Badge>
        {item.reshare && <Badge tone="accent">{t('detail.reshareAllowed')}</Badge>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={!eligible}
          aria-describedby="review-rule"
          onClick={() => setSheet('review')}
        >
          {t('detail.writeReview')}
        </Button>
        <Button variant="secondary" disabled={hidden} onClick={() => hideItem(item.id)}>
          {t('detail.hide')}
        </Button>
        <Button variant="secondary" disabled={reported} onClick={() => setSheet('report')}>
          {t('detail.report')}
        </Button>
      </div>
      <Typography variant="meta" as="p" id="review-rule" className="mt-2">
        {eligible ? t('detail.reviewOpen') : t('detail.reviewRule')}
      </Typography>

      {taken.length > 0 && (
        <Notice tone="info" role="status" className="mt-6">
          <span className="flex flex-wrap items-center gap-2">
            {t('detail.taken', { name: taken[0].name })}
            <Link
              to="/thumbnails/$templateId"
              params={{ templateId: taken[0].id }}
              className={buttonStyles({ variant: 'secondary', size: 'compact' })}
            >
              {t('detail.seeTaken')}
            </Link>
          </span>
        </Notice>
      )}

      <ActionBar dock="list" className="mt-auto w-full sm:w-fit">
        <Link
          to="/market/$itemId/adapt"
          params={{ itemId: item.id }}
          className={buttonStyles({ variant: 'cta', size: 'hero', className: 'w-full sm:w-auto' })}
        >
          {t('detail.adapt')}
        </Link>
      </ActionBar>

      <Sheet
        open={sheet === 'variants'}
        label={t('detail.familyTitle')}
        onClose={() => setSheet(undefined)}
        header={
          <Typography variant="title" as="h2" className="mb-2">
            {t('detail.familyTitle')}
          </Typography>
        }
      >
        <ul className="divide-divider border-divider divide-y border-y">
          {family.map((each) => (
            <li key={each.id}>
              <Link
                to="/market/$itemId"
                params={{ itemId: each.id }}
                onClick={() => setSheet(undefined)}
                className="hover:bg-row-bg-hover flex min-h-14 flex-col justify-center py-2"
              >
                <Typography variant="label" as="span" className="text-content-primary">
                  {each.headline || each.name}
                </Typography>
                <Typography variant="meta" as="span">
                  {t('byline', { nickname: each.nickname })} ·{' '}
                  {changeText.all(each.changes, each.kind).join(' · ')}
                </Typography>
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
      <ReviewSheet open={sheet === 'review'} itemId={item.id} onClose={() => setSheet(undefined)} />
      <ReportSheet open={sheet === 'report'} itemId={item.id} onClose={() => setSheet(undefined)} />
    </PageFrame>
  )
}

/** Whether one of `templateIds` is on a post that reached ⑤ 완성 — read from the post itself. */
function useUsedToFinish(templateIds: readonly string[]): boolean {
  const cover = useCoversOf(templateIds)[0]
  const { post } = usePost(cover?.slug ?? '', { enabled: !!cover })
  return !!post && (post.status === 'finalized' || post.status === 'published')
}

function ReviewSheet({
  open,
  itemId,
  onClose,
}: {
  open: boolean
  itemId: string
  onClose: () => void
}) {
  const { t } = useTranslation('market')
  const nickname = useMarketNickname()
  const [text, setText] = useState('')
  const id = useId()
  return (
    <Sheet
      open={open}
      label={t('detail.writeReview')}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" className="mb-2">
          {t('detail.writeReview')}
        </Typography>
      }
      footer={
        <div className="pt-3">
          <Button
            variant="cta"
            size="hero"
            className="w-full"
            disabled={!text.trim()}
            onClick={() => {
              addReview(itemId, { nickname, text: text.trim() })
              setText('')
              onClose()
            }}
          >
            {t('detail.reviewSubmit')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-2">
        <FieldLabel htmlFor={id}>{t('detail.reviewLabel')}</FieldLabel>
        <Textarea
          id={id}
          rows={2}
          maxLength={40}
          value={text}
          placeholder={t('detail.reviewPlaceholder')}
          onChange={(event) => setText(event.target.value)}
        />
        <Typography variant="meta" as="p">
          {t('detail.reviewAs', { nickname })}
        </Typography>
      </div>
    </Sheet>
  )
}

const REPORT_REASONS = ['personal', 'copied', 'promotion', 'other'] as const

function ReportSheet({
  open,
  itemId,
  onClose,
}: {
  open: boolean
  itemId: string
  onClose: () => void
}) {
  const { t } = useTranslation('market')
  const [reason, setReason] = useState<string>('personal')
  return (
    <Sheet
      open={open}
      label={t('detail.report')}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" className="mb-2">
          {t('detail.reportTitle')}
        </Typography>
      }
      footer={
        <div className="pt-3">
          <Button
            variant="cta"
            size="hero"
            className="w-full"
            onClick={() => {
              reportItem(itemId)
              onClose()
            }}
          >
            {t('detail.reportSubmit')}
          </Button>
        </div>
      }
    >
      <RadioGroup
        label={t('detail.reportTitle')}
        value={reason}
        onChange={setReason}
        options={REPORT_REASONS.map((value) => ({
          value,
          label: t(`detail.reportReasons.${value}`),
        }))}
      />
    </Sheet>
  )
}
