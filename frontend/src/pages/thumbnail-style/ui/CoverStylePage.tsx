import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { deleteCoverStyle, useCoverStyle } from '@/entities/cover'
import { useRecipe } from '@/entities/recipe'
import { useSession } from '@/entities/session'
import { CoverStyleForm } from '@/features/edit-cover-style'
import { ActionMenu, Notice, PageFrame, Typography } from '@/shared/ui'
import type { coverStyleSearchSchema } from '../model/search'

/** `/thumbnails/$styleId` and `/thumbnails/new` — 홈 > 썸네일 > 스타일: one style's settings, with
 *  its item menu (만드는 법 올리기 · 삭제) in the heading row. A new style may start from a shared
 *  만드는 법 (`?recipe=`), and one opened from 표지 준비 (`?post=`) goes back there once saved. */
export function CoverStylePage() {
  const { t } = useTranslation('covers')
  const navigate = useNavigate()
  const { user } = useSession()
  const { styleId } = useParams({ strict: false }) as { styleId?: string }
  const search = useSearch({ strict: false }) as ReturnType<typeof coverStyleSearchSchema>
  const style = useCoverStyle(styleId)
  const recipe = useRecipe(search.recipe ?? '')
  const creating = !styleId
  const title = creating ? t('styleScreen.new') : t('styleScreen.edit')
  if (!creating && !style)
    return (
      <PageFrame
        width="prose"
        title={
          <Typography variant="title" as="h1">
            {title}
          </Typography>
        }
      >
        <Notice tone="danger" role="alert">
          {t('styleScreen.notFound')}
        </Notice>
      </PageFrame>
    )
  return (
    <PageFrame
      width="prose"
      className="pb-16"
      title={
        <Typography variant="title" as="h1" className="truncate">
          {creating ? title : style!.name}
        </Typography>
      }
      actions={
        style && (
          <ActionMenu
            label={t('styleScreen.menu')}
            items={[
              {
                id: 'share',
                label: t('styleScreen.share'),
                description: t('styleScreen.shareHelp'),
                onSelect: () =>
                  void navigate({
                    to: '/thumbnails/$styleId/share',
                    params: { styleId: style.id },
                  }),
              },
              {
                id: 'delete',
                label: t('styleScreen.delete'),
                description: t('styleScreen.deleteHelp'),
                onSelect: () => {
                  deleteCoverStyle(style.id)
                  void navigate({ to: '/thumbnails', replace: true })
                },
              },
            ]}
          />
        )
      }
    >
      {creating && search.recipe && !recipe && (
        <Notice tone="warning" role="status" className="mb-4">
          {t('styleScreen.recipeMissing')}
        </Notice>
      )}
      <CoverStyleForm
        key={style?.id ?? `new-${recipe?.id ?? ''}`}
        ownerId={user?.id ?? ''}
        style={style}
        recipe={creating ? recipe : undefined}
        onSaved={(id) => {
          if (search.post)
            void navigate({
              to: '/posts/$slug/cover',
              params: { slug: search.post },
              search: { step: 'prepare', style: id },
              replace: true,
            })
          else if (creating)
            void navigate({ to: '/thumbnails', search: { saved: id }, replace: true })
          else void navigate({ to: '/thumbnails' })
        }}
      />
    </PageFrame>
  )
}
