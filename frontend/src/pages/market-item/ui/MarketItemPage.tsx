import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import { Bookmark, Eye, EyeOff, Flag } from 'lucide-react'
import { placeCount, structureParts, useMarkListing, useMarketItem } from '@/entities/market-item'
import { PostPicker } from '@/entities/post'
import { useSession } from '@/entities/session'
import { TemplatePreview } from '@/entities/template'
import { ThumbnailExampleView } from '@/entities/thumbnail-template'
import { ImportMarketItem } from '@/features/import-market-item'
import { formatRelativeTime } from '@/shared/lib'
import {
  Button,
  Dialog,
  LoadingState,
  Notice,
  PageFrame,
  Sheet,
  TextField,
  TitleRow,
  Typography,
  buttonStyles,
} from '@/shared/ui'
import { PhotoPreview } from './PhotoPreview'
import { PostInStructure } from './PostInStructure'

/** Guide: one 마켓 item (1-5). Its kind and numbers first — category, kind, how many places, who
 *  shared it as a number, how many took it, when — with the heading's one action under them: 내
 *  글로 미리보기 for a structure, 내 사진으로 미리보기 for a thumbnail template, each opening the
 *  one post picker. Then the thing itself: a structure, after one line on what was emptied, as
 *  the template preview every template screen draws, or — once a post is picked — that post laid
 *  out in it; a thumbnail template as its examples, before → after, or — once a post is picked —
 *  the try on the owner's own photo, and the request the image AI receives. Under it the item is
 *  free, and can be kept, hidden or reported; the screen ends on its one action, taking a copy. */
export function MarketItemPage() {
  const { t } = useTranslation(['thumbnails', 'common'])
  const { itemId = '' } = useParams({ strict: false }) as { itemId?: string }
  const search = useSearch({ strict: false }) as { published?: true }
  const { user } = useSession()
  const { item, isPending } = useMarketItem(itemId)
  const marks = useMarkListing()
  // The market answers a listing hidden or reported by this viewer like any other, so what the
  // viewer did on this screen is held here to offer its undo.
  const [hidden, setHidden] = useState(false)
  const [reported, setReported] = useState(false)
  const [reason, setReason] = useState('')
  const [needReason, setNeedReason] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [picking, setPicking] = useState(false)
  // The post the owner previews this item with; none shows the item as it was shared.
  const [previewSlug, setPreviewSlug] = useState<string>()
  const pickerId = useId()
  if (isPending)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <LoadingState variant="detail" label={t('state.loading', { ns: 'common' })} />
      </PageFrame>
    )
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
          {item.kind === 'structure'
            ? t('market.structureMeta', {
                category: t(`market.category.${item.category}`),
                kind: t(`market.kind.${item.kind}`),
                count: placeCount(parts),
              })
            : `${t(`market.category.${item.category}`)} · ${t(`market.kind.${item.kind}`)}`}
        </Typography>
        <Typography variant="meta" as="p">
          {t('item.sharedBy', {
            handle: item.handle,
            count: item.receivers,
            when: formatRelativeTime(item.sharedAt),
          })}
        </Typography>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setPicking(true)}>
            <Eye aria-hidden="true" className="size-4" />
            {item.kind === 'structure' ? t('item.previewPost') : t('item.previewPhoto')}
          </Button>
        </div>
      </header>
      {item.kind === 'structure' ? (
        <>
          <Typography variant="body" className="text-content-secondary">
            {t('item.structureEmpty')}
          </Typography>
          {previewSlug ? (
            <PostInStructure
              key={previewSlug}
              slug={previewSlug}
              body={item.body ?? ''}
              onClose={() => setPreviewSlug(undefined)}
            />
          ) : (
            <TemplatePreview titleArea={item.titleArea ?? ''} body={item.body ?? ''} />
          )}
          {goals.length > 0 && (
            <Typography variant="label" as="p">
              {goals.join(' · ')}
            </Typography>
          )}
        </>
      ) : (
        item.thumbnail && (
          <div className="flex flex-col gap-5">
            {previewSlug ? (
              <PhotoPreview
                key={previewSlug}
                slug={previewSlug}
                listingId={item.id}
                name={item.name}
                thumbnail={item.thumbnail}
                onClose={() => setPreviewSlug(undefined)}
              />
            ) : (
              <ul className="flex flex-col gap-4" aria-label={t('item.examples')}>
                {item.thumbnail.examples.map((example) => (
                  <li key={example.photo}>
                    <ThumbnailExampleView example={example} name={item.name} />
                  </li>
                ))}
              </ul>
            )}
            <section className="flex flex-col gap-1.5" aria-labelledby={`${item.id}-request`}>
              <Typography variant="fieldTitle" as="h2" id={`${item.id}-request`}>
                {t('item.request')}
              </Typography>
              <Typography variant="body" as="p" className="break-words whitespace-pre-line">
                {item.thumbnail.request}
              </Typography>
              <Typography variant="label" as="p">
                {t('item.text')} · {t(`template.text.${item.thumbnail.text}`)}
              </Typography>
            </section>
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
          aria-pressed={item.kept}
          onClick={() => void marks.keep(item.id, !item.kept).catch(() => undefined)}
        >
          <Bookmark aria-hidden="true" className="size-4" />
          {t('item.save')}
        </Button>
        <Button
          variant="secondary"
          size="compact"
          onClick={() =>
            void marks
              .hide(item.id, !hidden)
              .then(() => setHidden(!hidden))
              .catch(() => undefined)
          }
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
        {marks.failure ? t('item.markFailed') : reported ? t('item.reported') : ''}
      </Typography>
      <ImportMarketItem key={item.id} item={item} ownerId={user?.id ?? ''} />
      <Sheet
        open={picking}
        labelledBy={pickerId}
        onClose={() => setPicking(false)}
        header={
          <Typography variant="title" as="h2" id={pickerId} className="px-5 pt-5 sm:px-6">
            {item.kind === 'structure' ? t('item.pickPost') : t('item.pickPhotoPost')}
          </Typography>
        }
        bodyClassName="px-5 pb-5 sm:px-6"
      >
        <PostPicker
          withPhoto
          accepts={item.kind === 'structure' ? undefined : () => true}
          onPick={(post) => {
            setPreviewSlug(post.slug)
            setPicking(false)
          }}
        />
      </Sheet>
      {reporting && (
        <Dialog
          open
          title={t('item.reportTitle')}
          confirmLabel={t('item.reportConfirm')}
          pending={marks.isPending}
          onConfirm={() => {
            if (!reason.trim()) {
              setNeedReason(true)
              return
            }
            void marks
              .report(item.id, reason.trim())
              .then(() => {
                setReported(true)
                setHidden(true)
                setReason('')
              })
              .catch(() => undefined)
              .finally(() => setReporting(false))
          }}
          onClose={() => setReporting(false)}
        >
          <Typography variant="body" as="p">
            {t('item.reportBody')}
          </Typography>
          <TextField
            aria-label={t('item.reportReason')}
            placeholder={t('item.reportReason')}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value)
              setNeedReason(false)
            }}
            aria-invalid={needReason}
            className="mt-3"
          />
          {needReason && (
            <Typography variant="meta" as="p" role="alert" className="mt-1.5">
              {t('item.reportNeedReason')}
            </Typography>
          )}
        </Dialog>
      )}
    </PageFrame>
  )
}
