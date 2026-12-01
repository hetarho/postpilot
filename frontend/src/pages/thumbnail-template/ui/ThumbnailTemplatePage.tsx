import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { PencilLine } from 'lucide-react'
import { ThumbnailExampleView, useThumbnailTemplateRead } from '@/entities/thumbnail-template'
import {
  ActionMenu,
  LoadingState,
  Notice,
  PageFrame,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'

/** Guide: one thumbnail template, opened from 썸네일's grid. Its name heads the screen with 편집
 *  and a menu that shares it to 마켓 in the same row; under it the request the image AI receives,
 *  the text choice a 대표 이미지 starts on, and the examples — each photo before, at its own
 *  aspect, and the square the AI returned after. */
export function ThumbnailTemplatePage() {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const navigate = useNavigate()
  const { templateId } = useParams({ strict: false }) as { templateId?: string }
  const { template, isPending } = useThumbnailTemplateRead(templateId)
  if (isPending)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <LoadingState variant="detail" label={t('state.loading', { ns: 'common' })} />
      </PageFrame>
    )
  if (!template)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{t('detail.missing')}</span>
          <Link to="/thumbnails" search={{}} className={buttonStyles({ variant: 'ghost' })}>
            {t('detail.backToList')}
          </Link>
        </Notice>
      </PageFrame>
    )
  return (
    <PageFrame
      width="prose"
      className="flex flex-col gap-8 pt-4 pb-10 sm:pt-8"
      title={
        <Typography variant="title" as="h1" className="break-words">
          {template.name}
        </Typography>
      }
      actions={
        <>
          <Link
            to="/thumbnails/$templateId/edit"
            params={{ templateId: template.id }}
            className={buttonStyles({ variant: 'secondary' })}
          >
            <PencilLine aria-hidden="true" className="size-4" />
            {t('detail.edit')}
          </Link>
          <ActionMenu
            label={t('detail.menu')}
            triggerVariant="ghost"
            items={[
              {
                id: 'share',
                label: t('detail.share'),
                onSelect: () =>
                  void navigate({
                    to: '/market/share',
                    search: {
                      kind: 'thumbnail',
                      id: template.id,
                      entry: `/thumbnails/${template.id}`,
                    },
                  }),
              },
            ]}
          />
        </>
      }
    >
      <section aria-labelledby={`${id}-request`} className="flex flex-col gap-2">
        <Typography variant="fieldTitle" as="h2" id={`${id}-request`}>
          {t('detail.request')}
        </Typography>
        <Typography variant="body" as="p" className="break-words whitespace-pre-line">
          {template.request}
        </Typography>
        <p className={typographyStyles({ variant: 'label' })}>
          {t('detail.text')} · {t(`template.text.${template.text}`)}
        </p>
      </section>
      <section aria-labelledby={`${id}-examples`} className="flex flex-col gap-3">
        <Typography variant="fieldTitle" as="h2" id={`${id}-examples`}>
          {t('detail.examples')}
        </Typography>
        {template.examples.length === 0 ? (
          <Typography variant="body" className="text-content-secondary">
            {t('detail.noExample')}
          </Typography>
        ) : (
          <ul className="flex flex-col gap-4">
            {template.examples.map((example) => (
              <li key={example.id ?? example.photo}>
                <ThumbnailExampleView example={example} name={template.name} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageFrame>
  )
}
