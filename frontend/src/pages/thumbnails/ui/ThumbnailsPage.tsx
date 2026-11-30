import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import {
  ThumbnailCanvas,
  frameSummary,
  useThumbnailFrames,
  type ThumbnailFrame,
} from '@/entities/thumbnail-frame'
import { thumbnailIllustration } from '@/shared/assets'
import {
  ActionMenu,
  ListEmptyState,
  WorkRow,
  WorkRowList,
  buttonStyles,
  pageStyles,
} from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'

/** Guide: 썸네일 — the kit screen of the account's 썸네일 틀, opened from 홈's ring. Each frame is a
 *  row that shows itself in miniature, says its layout, whether it has a decoration and which
 *  template starts on it, and opens the frame editor; its menu also shares it to 마켓. 새 틀 만들기
 *  is the screen's one creation. An empty list is not a gap in the kit that blocks anything: a
 *  post's 대표 이미지 can be made with no frame at all. */
export function ThumbnailsPage() {
  const { t } = useTranslation('thumbnails')
  const search = useSearch({ strict: false }) as { empty?: true }
  const { user } = useSession()
  const { frames } = useThumbnailFrames()
  const { templates } = useTemplates(user?.id ?? '')
  const shown = search.empty ? [] : frames
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader
        kit="thumbnail"
        title={t('list.title')}
        statement={t('list.statement')}
        actions={
          <>
            <Link to="/thumbnails/new" className={buttonStyles({ variant: 'cta' })}>
              <Plus aria-hidden="true" className="size-4" />
              {t('list.create')}
            </Link>
            <Link to="/market" search={{}} className={buttonStyles({ variant: 'secondary' })}>
              {t('list.findInMarket')}
            </Link>
          </>
        }
      />
      {shown.length === 0 ? (
        <ListEmptyState illustration={thumbnailIllustration} className="mt-8">
          {t('list.empty')}
        </ListEmptyState>
      ) : (
        <WorkRowList label={t('list.saved')} className="mt-8 max-w-3xl">
          {shown.map((frame) => (
            <FrameRow
              key={frame.id}
              frame={frame}
              template={templates.find((template) => template.id === frame.templateId)?.name}
            />
          ))}
        </WorkRowList>
      )}
    </main>
  )
}

function FrameRow({ frame, template }: { frame: ThumbnailFrame; template?: string }) {
  const { t } = useTranslation('thumbnails')
  const navigate = useNavigate()
  return (
    <WorkRow
      link={(props) => <Link to="/thumbnails/$frameId" params={{ frameId: frame.id }} {...props} />}
      leading={
        <span className="block w-14">
          <ThumbnailCanvas
            layout={frame.layout}
            decoration={frame.decoration?.art}
            text={t('frame.placeholderTitle')}
            label={t('frame.pictureLabel', { name: frame.name })}
          />
        </span>
      }
      title={frame.name}
      meta={
        <>
          <span>{frameSummary(frame.layout)}</span>
          <span>{frame.decoration ? t('frame.decorated') : t('frame.plain')}</span>
          {template && <span>{t('frame.linked', { template })}</span>}
          {frame.origin === 'market' && <span>{t('frame.fromMarket')}</span>}
        </>
      }
      action={
        <ActionMenu
          label={t('list.menu', { name: frame.name })}
          triggerVariant="ghost"
          items={[
            {
              id: 'edit',
              label: t('list.edit'),
              onSelect: () =>
                void navigate({ to: '/thumbnails/$frameId', params: { frameId: frame.id } }),
            },
            {
              id: 'share',
              label: t('list.share'),
              onSelect: () =>
                void navigate({
                  to: '/market/share',
                  search: { kind: 'frame', id: frame.id, entry: '/thumbnails' },
                }),
            },
          ]}
        />
      }
    />
  )
}
