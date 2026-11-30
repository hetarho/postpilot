import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import { putStyleOnCover, useThumbnailStyle, type ThumbnailStyle } from '@/entities/thumbnail'
import { ThumbnailStyleForm } from '@/features/edit-thumbnail-style'
import { Notice, PageFrame, Typography } from '@/shared/ui'
import type { ThumbnailSearch } from '../model/search'

const NEW_STYLE: Omit<ThumbnailStyle, 'id'> = {
  name: '',
  ratio: 'square',
  overlay: true,
  place: 'bottom',
  font: 'gothic',
  band: 'white',
  defaultTemplateId: '',
  origin: 'mine',
  ready: true,
}

/** `/thumbnails/$styleId` and `/thumbnails/new` — one 썸네일 스타일 (2-3). Opened from a post's
 *  cover sheet (`?post=`), saving puts the style on that post's cover and returns to it. */
export function ThumbnailStylePage() {
  const { t } = useTranslation('market')
  const { styleId } = useParams({ strict: false }) as { styleId?: string }
  const { post } = useSearch({ strict: false }) as ThumbnailSearch
  const navigate = useNavigate()
  const { user } = useSession()
  const { templates } = useTemplates(user?.id ?? '')
  const existing = useThumbnailStyle(user?.id ?? '', styleId ?? '')
  const received = existing && existing.origin === 'market' && !existing.ready
  const title = existing?.name || t('thumbnails.newTitle')
  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pt-4 pb-0 sm:pt-8"
      title={
        <Typography variant="title" as="h1" className="truncate">
          {title}
        </Typography>
      }
    >
      {styleId && !existing ? (
        <Notice tone="danger" role="alert" className="mt-6">
          {t('thumbnails.notFound')}
        </Notice>
      ) : (
        <div className="mt-6 flex flex-1 flex-col">
          <ThumbnailStyleForm
            key={styleId ?? 'new'}
            style={existing ?? NEW_STYLE}
            templates={templates}
            shelfName={received ? existing.name : undefined}
            onSaved={(saved) => {
              if (post) {
                putStyleOnCover(user?.id ?? '', post, saved.id)
                void navigate({ to: '/posts/$slug', params: { slug: post } })
              } else void navigate({ to: '/thumbnails' })
            }}
          />
        </div>
      )}
    </PageFrame>
  )
}
