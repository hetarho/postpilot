import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { CoverArt, updatePostCover, usePostCover } from '@/entities/cover'
import { useSession } from '@/entities/session'
import { formatDate } from '@/shared/lib'
import { Checkbox, Typography, buttonStyles, cardStyles, typographyStyles } from '@/shared/ui'
import { useCoverPhotoUrl } from '../model/useCoverPhotoUrl'
import { CoverFileActions } from './CoverFileActions'

/** ⑤ 완성's 대표 이미지: the cover linked to this post, with 이미지 저장 and 이미지 복사, or the way
 *  to the studio when there is none. Saving the file and setting it as the representative image on
 *  Naver are two facts the owner records apart — neither stands for the other. */
export function PostCoverCard({ slug, title }: { slug: string; title: string }) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(slug)
  const photoHref = useCoverPhotoUrl(cover?.photo)
  const { user } = useSession()
  const logo = cover?.logo ? user?.id : undefined
  return (
    <section aria-labelledby="finish-cover" className={cardStyles({ className: 'mt-10' })}>
      <Typography variant="fieldTitle" as="h2" id="finish-cover">
        {t('card.title')}
      </Typography>
      <Typography variant="meta" as="p" className="mt-1">
        {t('card.lead')}
      </Typography>
      {cover ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <CoverArt
            look={cover.look}
            variant={cover.variant}
            ratio={cover.ratio}
            follow={['color', 'ornament', 'layout']}
            title={cover.title}
            photoHref={photoHref}
            logo={logo}
            label={t('cover.label', { title: cover.title })}
          />
          <div className="flex min-w-0 flex-col gap-3">
            <ul className={typographyStyles({ variant: 'meta', className: 'grid gap-1' })}>
              <li>
                {t('cover.linked')} · {formatDate(cover.linkedAt)} · {cover.frameName}
              </li>
              <li>
                {cover.savedAt
                  ? `${t('cover.saved')} · ${formatDate(cover.savedAt)}`
                  : t('card.notSaved')}
              </li>
            </ul>
            <CoverFileActions
              art={{
                look: cover.look,
                variant: cover.variant,
                ratio: cover.ratio,
                follow: ['color', 'ornament', 'layout'],
                title: cover.title,
                photoHref,
                logo,
              }}
              filename={`${slug}-cover.png`}
              copy
              onSaved={() => updatePostCover(slug, { savedAt: new Date().toISOString() })}
            />
            <label
              className={typographyStyles({
                variant: 'body',
                className: 'flex min-h-11 items-start gap-3 py-1',
              })}
            >
              <span className="mt-1">
                <Checkbox
                  checked={!!cover.naverSetAt}
                  onChange={(event) =>
                    updatePostCover(slug, {
                      naverSetAt: event.target.checked ? new Date().toISOString() : undefined,
                    })
                  }
                />
              </span>
              <span className="grid gap-1">
                <span>{t('card.naverSet')}</span>
                <span className={typographyStyles({ variant: 'meta' })}>{t('card.naverHelp')}</span>
              </span>
            </label>
            <Link
              to="/thumbnails/studio"
              search={{ post: slug }}
              className={buttonStyles({ variant: 'ghost', className: '-ml-3 w-fit' })}
            >
              {t('card.remake')}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            to="/thumbnails/studio"
            search={{ post: slug }}
            className={buttonStyles({ variant: 'secondary' })}
          >
            {t('card.make')}
          </Link>
          <Typography variant="meta" as="span">
            {t('card.makeHelp', { title })}
          </Typography>
        </div>
      )}
    </section>
  )
}
