import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { MoreHorizontal, Plus } from 'lucide-react'
import { useListingFor, useMarketText } from '@/entities/market'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import { CoverImage, useThumbnailStyles, type ThumbnailStyle } from '@/entities/thumbnail'
import { thumbnailIllustration } from '@/shared/assets'
import { ActionMenu, Badge, ListEmptyState, WorkRow, buttonStyles, pageStyles } from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'
import type { ThumbnailSearch } from '../model/search'

/** Guide: 썸네일 — the second half of 홈's 템플릿 piece. Each style is a row: its look in a small
 *  frame, its name, what it sets and which template starts on it, and whether it is on the shelf.
 *  A row opens the style; its menu also applies to put it on the shelf. */
export function ThumbnailsPage() {
  const { t } = useTranslation('market')
  const { empty } = useSearch({ strict: false }) as ThumbnailSearch
  const { user } = useSession()
  const { styles } = useThumbnailStyles(user?.id ?? '')
  const shown = empty ? [] : styles
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader
        title={t('thumbnails.title')}
        statement={t('thumbnails.statement')}
        illustration={thumbnailIllustration}
        actions={
          <Link to="/thumbnails/new" className={buttonStyles({ variant: 'cta' })}>
            <Plus aria-hidden="true" className="size-4" />
            {t('thumbnails.new')}
          </Link>
        }
      />
      {shown.length === 0 ? (
        <ListEmptyState illustration={thumbnailIllustration} className="mt-8">
          {t('thumbnails.empty')}
        </ListEmptyState>
      ) : (
        <ul
          aria-label={t('thumbnails.list')}
          className="divide-divider border-divider mt-8 divide-y border-y"
        >
          {shown.map((style) => (
            <StyleRow key={style.id} style={style} />
          ))}
        </ul>
      )}
    </main>
  )
}

function StyleRow({ style }: { style: ThumbnailStyle }) {
  const { t } = useTranslation('market')
  const text = useMarketText()
  const navigate = useNavigate()
  const { user } = useSession()
  const { templates } = useTemplates(user?.id ?? '')
  const listing = useListingFor(user?.id ?? '', 'style', style.id)
  const template = templates.find((each) => each.id === style.defaultTemplateId)
  const facts = [
    t(`thumbnail.ratio.${style.ratio}`),
    style.overlay ? t(`thumbnail.place.${style.place}`) : t('thumbnail.overlay.off'),
    t(`thumbnail.font.${style.font}`),
    style.band !== 'none'
      ? t('thumbnail.bandFact', { band: t(`thumbnail.band.${style.band}`) })
      : undefined,
    template ? t('thumbnails.defaultFor', { name: template.name }) : undefined,
  ].filter(Boolean)
  return (
    <WorkRow
      link={(props) => <Link to="/thumbnails/$styleId" params={{ styleId: style.id }} {...props} />}
      leading={
        <CoverImage
          draft={{ offsetX: 0, offsetY: 0, zoom: 1 }}
          style={style}
          text={t('thumbnail.sampleText')}
          className="w-14"
        />
      }
      title={style.name}
      meta={
        <>
          {!style.ready && <Badge tone="warning">{t('thumbnail.preparing')}</Badge>}
          {listing && (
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
          )}
          <span>{style.ready ? facts.join(' · ') : t('thumbnails.received')}</span>
        </>
      }
      action={
        <ActionMenu
          label={t('thumbnails.menu', { name: style.name })}
          triggerVariant="ghost"
          triggerLabel={<MoreHorizontal aria-hidden="true" className="size-5" />}
          items={[
            {
              id: 'edit',
              label: t('thumbnails.edit'),
              onSelect: () =>
                void navigate({ to: '/thumbnails/$styleId', params: { styleId: style.id } }),
            },
            {
              id: 'apply',
              label: t('thumbnails.apply'),
              disabledReason: style.ready ? undefined : t('thumbnails.received'),
              onSelect: () =>
                void navigate({
                  to: '/market/submit',
                  search: { kind: 'style', id: style.id, entry: '/thumbnails' },
                }),
            },
          ]}
        />
      }
    />
  )
}
