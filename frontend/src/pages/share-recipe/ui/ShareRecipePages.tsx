import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from '@tanstack/react-router'
import { useCoverStyle } from '@/entities/cover'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import { ShareStyleRecipe, ShareTemplateRecipe } from '@/features/share-recipe'
import { LoadingState, Notice, PageFrame, TitleRow, Typography } from '@/shared/ui'

function Frame({ children }: { children: ReactNode }) {
  const { t } = useTranslation('covers')
  return (
    <PageFrame width="prose" className="pb-16">
      <TitleRow className="mb-6">
        <Typography variant="largeTitle" as="h1">
          {t('share.title')}
        </Typography>
      </TitleRow>
      {children}
    </PageFrame>
  )
}

/** `/thumbnails/$styleId/share` — 3-6 for one of the owner's cover styles, opened from its item
 *  menu. 공개하기 lands on the published 만드는 법 in 둘러보기. */
export function ShareStylePage() {
  const { t } = useTranslation('covers')
  const navigate = useNavigate()
  const { styleId = '' } = useParams({ strict: false }) as { styleId?: string }
  const style = useCoverStyle(styleId)
  return (
    <Frame>
      {style ? (
        <ShareStyleRecipe
          style={style}
          onPublished={(id) =>
            void navigate({
              to: '/explore/$recipeId',
              params: { recipeId: id },
              search: { published: true },
              replace: true,
            })
          }
        />
      ) : (
        <Notice tone="danger" role="alert">
          {t('shareScreen.styleMissing')}
        </Notice>
      )}
    </Frame>
  )
}

/** `/templates/$templateId/share` — 3-6 for a post template: its 구성 메모, fixed phrases blank. */
export function ShareTemplatePage() {
  const { t } = useTranslation(['covers', 'common'])
  const navigate = useNavigate()
  const { user } = useSession()
  const { templateId = '' } = useParams({ strict: false }) as { templateId?: string }
  const { templates, isPending } = useTemplates(user?.id ?? '')
  const template = templates.find((candidate) => candidate.id === templateId)
  return (
    <Frame>
      {template ? (
        <ShareTemplateRecipe
          template={template}
          onPublished={(id) =>
            void navigate({
              to: '/explore/$recipeId',
              params: { recipeId: id },
              search: { published: true },
              replace: true,
            })
          }
        />
      ) : isPending ? (
        <LoadingState variant="form" label={t('state.loading', { ns: 'common' })} />
      ) : (
        <Notice tone="danger" role="alert">
          {t('shareScreen.templateMissing')}
        </Notice>
      )}
    </Frame>
  )
}
