import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ImagePlus, RefreshCw } from 'lucide-react'
import { CoverPreview, coverTitleChanged, updatePostCover, usePostCover } from '@/entities/cover'
import { formatDateTime } from '@/shared/lib'
import { Button, Notice, Typography, buttonStyles, cardStyles } from '@/shared/ui'
import { SaveCoverActions } from './SaveCoverActions'

/** ⑤ 완성's 표지: the cover as it will be saved, the one-press fix when the post's title has moved
 *  on from the letters, 이미지 저장, and 표지 다시 열기 back to its 마무리. Where the device copy
 *  stands is said in its own words — saved to the device, never "set on Naver" — and the post's
 *  first photo stays a real one. A post with no cover offers to prepare one; a 협찬 post says this
 *  way may not fit its guide. */
export function CoverFinishArea({
  slug,
  title,
  sponsored,
  className,
}: {
  slug: string
  /** The post's final title. */
  title: string
  sponsored: boolean
  className?: string
}) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(slug)
  const reopen = {
    to: '/posts/$slug/cover',
    params: { slug },
    search: { step: 'finish', from: 'finish' },
  } as const
  return (
    <section aria-labelledby="finish-cover" className={cardStyles({ className })}>
      <Typography variant="fieldTitle" as="h2" id="finish-cover">
        {t('draw.area.heading')}
      </Typography>
      {cover ? (
        <div className="mt-4 flex flex-col gap-4">
          <CoverPreview
            art={cover.art}
            text={cover.text}
            badgeSpot={cover.badgeSpot}
            className="w-full max-w-sm"
          />
          {coverTitleChanged(cover, title) && (
            <Notice tone="warning" role="status">
              <span>{t('draw.finish.titleChanged')}</span>
              <Button
                variant="ghost"
                size="compact"
                onClick={() =>
                  updatePostCover(slug, (current) => ({
                    ...current,
                    text: { ...current.text, value: title },
                  }))
                }
              >
                {t('draw.finish.useTitle')}
              </Button>
            </Notice>
          )}
          <Typography variant="meta" as="p">
            {cover.savedAt
              ? t('draw.area.savedAt', { time: formatDateTime(cover.savedAt) })
              : t('draw.area.notSaved')}
          </Typography>
          <SaveCoverActions cover={cover} title={title} />
          <Link
            {...reopen}
            className={buttonStyles({ variant: 'secondary', className: 'self-start' })}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            {t('draw.area.reopen')}
          </Link>
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('draw.finish.realPhotoFirst')} {t('draw.area.naverNote')}
          </Typography>
        </div>
      ) : (
        <div className="mt-3 flex flex-col items-start gap-3">
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('draw.area.none')}
          </Typography>
          <Link
            to="/posts/$slug/cover"
            params={{ slug }}
            search={{ from: 'finish' }}
            className={buttonStyles({ variant: 'secondary' })}
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            {t('draw.area.prepare')}
          </Link>
        </div>
      )}
      {sponsored && (
        <Notice tone="warning" className="mt-4">
          {t('draw.prepare.sponsored')}
        </Notice>
      )}
    </section>
  )
}
