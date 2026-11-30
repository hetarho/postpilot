import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import {
  CoverArt,
  isSet,
  updateCoverFrame,
  useCoverFrames,
  usePostCovers,
  type CoverFrame,
  type PostCover,
} from '@/entities/cover'
import { useCoverPhotoUrl } from '@/features/make-cover'
import { formatDate } from '@/shared/lib'
import {
  ActionMenu,
  Badge,
  Button,
  ListEmptyState,
  Typography,
  WorkRow,
  WorkRowList,
  buttonStyles,
  pageStyles,
  typographyStyles,
} from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'

const ALL = ['color', 'ornament', 'layout'] as const

/** 홈 > 썸네일: the account's 썸네일 틀, beside its templates in the writing kit, and the covers
 *  linked to its posts. A frame opens the studio on it; the owner's own frame can be shared to the
 *  market; a received one says where it came from and which version. */
export function ThumbnailsPage() {
  const search = useSearch({ strict: false }) as { empty?: 1 }
  const { t } = useTranslation(['covers', 'common'])
  const stored = useCoverFrames()
  const storedCovers = usePostCovers()
  const frames = search.empty ? [] : stored
  const covers = search.empty ? [] : storedCovers
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader
        kit="thumbnail"
        title={t('page.title')}
        statement={t('page.statement')}
        actions={
          <>
            <Link
              to="/thumbnails/studio"
              search={{ entry: '/thumbnails' }}
              className={buttonStyles({ variant: 'cta' })}
            >
              <Plus aria-hidden="true" className="size-4" />
              {t('page.new')}
            </Link>
            <Link to="/market" className={buttonStyles({ variant: 'secondary' })}>
              {t('page.findMore')}
            </Link>
          </>
        }
      />

      <section aria-labelledby="frames-heading" className="mt-8">
        <Typography variant="title" as="h2" id="frames-heading" className="mb-3">
          {t('page.frames')}
        </Typography>
        {frames.length === 0 ? (
          <ListEmptyState>{t('page.empty')}</ListEmptyState>
        ) : (
          <WorkRowList label={t('page.frames')}>
            {frames.map((frame) => (
              <FrameRow key={frame.id} frame={frame} />
            ))}
          </WorkRowList>
        )}
      </section>

      <section aria-labelledby="covers-heading" className="mt-10 pb-10">
        <Typography variant="title" as="h2" id="covers-heading" className="mb-3">
          {t('page.covers')}
        </Typography>
        {covers.length === 0 ? (
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('page.coversEmpty')}
          </Typography>
        ) : (
          <WorkRowList label={t('page.covers')}>
            {covers.map((cover) => (
              <CoverRow key={cover.postSlug} cover={cover} />
            ))}
          </WorkRowList>
        )}
      </section>
    </main>
  )
}

function FrameRow({ frame }: { frame: CoverFrame }) {
  const { t } = useTranslation('covers')
  const navigate = useNavigate()
  const pending = frame.pairedTemplate && !frame.pairedTemplate.confirmed
  return (
    <>
      <WorkRow
        link={(props) => (
          <Link
            to="/thumbnails/studio"
            search={{ frame: frame.id, entry: '/thumbnails' }}
            {...props}
          />
        )}
        leading={
          <span className="block w-14">
            <CoverArt
              look={frame.look}
              variant={frame.references[0]?.variant ?? 0}
              ratio="1:1"
              follow={ALL}
              label={t('frame.referenceLabel', { name: frame.name, index: 1 })}
              className="rounded-md shadow-none"
            />
          </span>
        }
        title={frame.name}
        meta={
          <>
            {isSet(frame) && <Badge tone="accent">{t('frame.set')}</Badge>}
            <span>
              {frame.source.kind === 'own'
                ? `${t('frame.own')} · ${t('frame.version', { version: frame.version })}`
                : t('frame.received', {
                    creator: frame.source.creatorName,
                    version: frame.source.version,
                  })}
            </span>
            <span>{t('frame.references', { count: frame.references.length })}</span>
            {frame.savedDecor && <span>{t('frame.savedDecor')}</span>}
            {isSet(frame) && frame.pairedTemplate && (
              <span>{t('frame.pairedWith', { name: frame.pairedTemplate.name })}</span>
            )}
          </>
        }
        action={
          <ActionMenu
            label={t('page.menu', { name: frame.name })}
            triggerLabel={t('page.more')}
            triggerVariant="ghost"
            items={[
              {
                id: 'use',
                label: t('page.use'),
                onSelect: () =>
                  void navigate({
                    to: '/thumbnails/studio',
                    search: { frame: frame.id, entry: '/thumbnails' },
                  }),
              },
              frame.source.kind === 'own'
                ? {
                    id: 'share',
                    label: t('page.share'),
                    onSelect: () =>
                      void navigate({ to: '/market/publish', search: { item: frame.id } }),
                  }
                : {
                    id: 'source',
                    label: t('page.source'),
                    onSelect: () =>
                      frame.source.kind === 'received' &&
                      void navigate({
                        to: '/market/items/$listingId',
                        params: { listingId: frame.source.listingId },
                      }),
                  },
            ]}
          />
        }
      />
      {pending && frame.pairedTemplate && (
        <li className="bg-surface-recessed flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <Typography variant="body" as="p" className="min-w-0 flex-1">
            {t('page.pairAsk', { name: frame.pairedTemplate.name })}
          </Typography>
          <Button
            variant="secondary"
            size="compact"
            onClick={() =>
              frame.pairedTemplate &&
              updateCoverFrame(frame.id, {
                pairedTemplate: { ...frame.pairedTemplate, confirmed: true },
              })
            }
          >
            {t('page.pair')}
          </Button>
        </li>
      )}
    </>
  )
}

function CoverRow({ cover }: { cover: PostCover }) {
  const { t } = useTranslation('covers')
  const photoHref = useCoverPhotoUrl(cover.photo)
  return (
    <WorkRow
      link={(props) => <Link to="/posts/$slug" params={{ slug: cover.postSlug }} {...props} />}
      leading={
        <span className="block w-14">
          <CoverArt
            look={cover.look}
            variant={cover.variant}
            ratio={cover.ratio}
            follow={ALL}
            title={cover.title}
            photoHref={photoHref}
            label={t('cover.label', { title: cover.title })}
            className="rounded-md shadow-none"
          />
        </span>
      }
      title={cover.title}
      meta={
        <span
          className={typographyStyles({ variant: 'meta', className: 'flex flex-wrap gap-x-2' })}
        >
          <span>
            {t('cover.linked')} · {formatDate(cover.linkedAt)}
          </span>
          {cover.savedAt && <span>{t('cover.saved')}</span>}
          {cover.naverSetAt && <Badge tone="success">{t('cover.naverSet')}</Badge>}
        </span>
      }
    />
  )
}
