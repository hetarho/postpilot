import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { ThumbnailTile, useThumbnailTemplates } from '@/entities/thumbnail-template'
import { thumbnailIllustration } from '@/shared/assets'
import { Button, ListEmptyState, LoadingState, Notice, buttonStyles, pageStyles } from '@/shared/ui'
import { CreationDock, creationActionStyles } from '@/widgets/channel-actions'
import { KitScreenHeader } from '@/widgets/writing-kit'

/** Guide: 썸네일 — the kit screen of the account's thumbnail templates, opened from 홈's ring. The
 *  templates stand as the squares a blog's grid view shows, three across, each its own example
 *  with its name under it, and each opens the template. 마켓에서 찾기 sits in the heading row;
 *  새 템플릿 floats at the bottom, where every list keeps its creation. An empty list blocks nothing: a post is written all the same. */
export function ThumbnailsPage() {
  const { t } = useTranslation('thumbnails')
  const search = useSearch({ strict: false }) as { empty?: true }
  const { templates, isPending, isError, refetch } = useThumbnailTemplates()
  const shown = search.empty ? [] : templates
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader
        kit="thumbnail"
        title={t('list.title')}
        statement={t('list.statement')}
        actions={
          <Link to="/market" search={{}} className={buttonStyles({ variant: 'secondary' })}>
            {t('list.findInMarket')}
          </Link>
        }
      />
      {isPending ? (
        <LoadingState
          variant="cards"
          label={t('state.loading', { ns: 'common' })}
          className="mt-8"
        />
      ) : isError ? (
        <Notice tone="danger" role="alert" className="mt-8">
          <span className="min-w-0">{t('list.loadFailed')}</span>
          <Button variant="ghost" onClick={refetch}>
            {t('action.retry', { ns: 'common' })}
          </Button>
        </Notice>
      ) : shown.length === 0 ? (
        <ListEmptyState illustration={thumbnailIllustration} className="mt-8">
          {t('list.empty')}
        </ListEmptyState>
      ) : (
        <ul
          aria-label={t('list.saved')}
          className="mt-8 grid max-w-2xl grid-cols-3 gap-x-3 gap-y-5 sm:gap-x-4"
        >
          {shown.map((template) => (
            <li key={template.id} className="min-w-0">
              <Link
                to="/thumbnails/$templateId"
                params={{ templateId: template.id }}
                className="duration-base ease-standard block rounded-lg transition-opacity hover:opacity-90"
              >
                <ThumbnailTile
                  image={template.examples[0]?.after}
                  name={template.name}
                  meta={template.origin === 'market' ? t('template.fromMarket') : undefined}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <CreationDock>
        <Link to="/thumbnails/new" className={creationActionStyles()}>
          {t('list.create')}
        </Link>
      </CreationDock>
    </main>
  )
}
