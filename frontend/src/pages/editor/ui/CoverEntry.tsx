import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Images } from 'lucide-react'
import {
  CollagePreview,
  coverPhotoUrls,
  coverSlots,
  coverTitle,
  useCollageTemplate,
  usePostCover,
} from '@/entities/collage'
import type { PostDraft } from '@/entities/post'
import { Typography, buttonStyles, cardStyles } from '@/shared/ui'

/** ③'s way to the cover (5-2), under the storyline it is chosen beside: 표지에 보여 줄 장면 고르기
 *  — skippable — or, once chosen, the cover in miniature with the way to change it. */
export function CoverEntry({ post }: { post: PostDraft }) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(post.slug)
  const template = useCollageTemplate(cover?.templateId)
  return (
    <section aria-labelledby="cover-entry" className={cardStyles({ className: 'mt-8 shadow-sm' })}>
      <div className="flex items-start gap-4">
        {cover && template ? (
          <span className="w-24 shrink-0">
            <CollagePreview
              structure={{
                ...template,
                cells: coverSlots(cover, template).map((slot) => slot.cell),
              }}
              photos={coverPhotoUrls(cover, template, post.images)}
              title={coverTitle(cover, post.title).title}
              decor={cover.decor}
              label={t('collage.coverAria', { title: coverTitle(cover, post.title).title })}
            />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="bg-badge-accent-bg text-badge-accent-fg flex size-12 shrink-0 items-center justify-center rounded-full"
          >
            <Images className="size-6" />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Typography variant="fieldTitle" as="h2" id="cover-entry">
            {cover ? t('coverEntry.chosen') : t('coverEntry.title')}
          </Typography>
          <Typography variant="body" as="p" className="text-content-secondary">
            {cover && template
              ? t('coverEntry.chosenBody', { name: template.name })
              : t('coverEntry.body')}
          </Typography>
          <Link
            to="/posts/$slug/cover"
            params={{ slug: post.slug }}
            className={buttonStyles({ variant: 'secondary', className: 'mt-2 self-start' })}
          >
            {cover ? t('coverEntry.change') : t('coverEntry.open')}
          </Link>
        </div>
      </div>
    </section>
  )
}
