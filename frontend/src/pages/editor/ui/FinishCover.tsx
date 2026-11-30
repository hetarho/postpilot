import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import {
  coverPhotoUrls,
  coverSlots,
  coverTitle,
  savePostCover,
  useCollageTemplate,
  usePostCover,
} from '@/entities/collage'
import type { PostDraft } from '@/entities/post'
import { CoverImage } from '@/features/export-cover'
import { Notice, Typography, buttonStyles, cardStyles } from '@/shared/ui'

/** ⑤'s 대표 이미지: the cover chosen at ③ as the one image it is saved or copied as. A 가제 changed
 *  since then is carried into the cover's title here, by the app, without AI, and said so. The
 *  image is never put into the body. */
export function FinishCover({ post, title }: { post: PostDraft; title: string }) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(post.slug)
  const template = useCollageTemplate(cover?.templateId)
  return (
    <section
      aria-labelledby="finish-cover"
      className={cardStyles({ className: 'mt-10 shadow-sm' })}
    >
      <Typography variant="fieldTitle" as="h2" id="finish-cover">
        {t('finishCover.title')}
      </Typography>
      {cover && template ? (
        <FinishCoverImage post={post} title={title} />
      ) : (
        <div className="mt-2 flex flex-col items-start gap-3">
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('finishCover.none')}
          </Typography>
          <Link
            to="/posts/$slug/cover"
            params={{ slug: post.slug }}
            className={buttonStyles({ variant: 'secondary' })}
          >
            {t('coverEntry.open')}
          </Link>
        </div>
      )}
    </section>
  )
}

function FinishCoverImage({ post, title }: { post: PostDraft; title: string }) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(post.slug)!
  const template = useCollageTemplate(cover.templateId)!
  const shown = coverTitle(cover, title)
  return (
    <div className="mt-3 flex flex-col gap-3">
      {shown.followed && (
        <Notice tone="info" role="status">
          {t('finishCover.titleFollowed', { from: cover.postTitleAtChoice, to: shown.title })}
        </Notice>
      )}
      <div className="mx-auto w-full max-w-sm">
        <CoverImage
          artwork={{
            structure: {
              ...template,
              cells: coverSlots(cover, template).map((slot) => slot.cell),
            },
            photos: coverPhotoUrls(cover, template, post.images),
            title: shown.title,
            decor: cover.decor,
          }}
          fileName={`${post.slug}-cover.png`}
          naverSet={!!cover.naverRepresentative}
          onNaverSetChange={(set) => savePostCover({ ...cover, naverRepresentative: set })}
        />
      </div>
      <Link
        to="/posts/$slug/cover"
        params={{ slug: post.slug }}
        className={buttonStyles({ variant: 'ghost', className: 'self-start' })}
      >
        {t('finishCover.change')}
      </Link>
    </div>
  )
}
