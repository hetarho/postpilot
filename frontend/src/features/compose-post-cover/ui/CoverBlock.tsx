import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import { ChevronRight } from 'lucide-react'
import {
  CoverImage,
  clearCoverReopen,
  coverReopenRequested,
  coverText,
  sameDraft,
  usePostCover,
  useThumbnailStyles,
  type CoverPhoto,
} from '@/entities/thumbnail'
import { Badge, SurfaceButton, Typography } from '@/shared/ui'
import type { CoverPhotoChoice } from '../model/photo-choice'
import { CoverSheet } from './CoverSheet'

/** ④ 다듬기's top block (under the title): the post's 대표 이미지 as it stands — the body's first
 *  photo with the title on it until the owner chooses otherwise — and, pressed, the sheet that
 *  shapes it. The words follow the title as it is edited, so this block changes with the heading
 *  above it. */
export function CoverBlock({
  slug,
  title,
  photos,
  firstPhoto,
  templateId,
  sponsored,
  renderPhotos,
}: {
  slug: string
  /** The title as the editor holds it right now. */
  title: string
  photos: readonly CoverPhoto[]
  /** The first photo the body shows, which a new cover starts on. */
  firstPhoto: string
  templateId?: string
  sponsored: boolean
  /** The post's photo slot as a choice of one photo. */
  renderPhotos: (choice: CoverPhotoChoice) => ReactNode
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const { ready } = useThumbnailStyles(ownerId)
  const cover = usePostCover(ownerId, slug, { firstPhoto, templateId })
  // A style made from this sheet's `+ 새 스타일` brings the owner back into the sheet.
  const [open, setOpen] = useState(() => coverReopenRequested(slug))
  useEffect(() => clearCoverReopen(slug), [slug])
  const style = ready.find((each) => each.id === cover.draft.styleId) ?? ready[0]
  const photo = photos.find((each) => each.filename === cover.draft.photo) ?? photos[0]
  const text = coverText(cover.draft, style, title)
  const state = !cover.confirmed
    ? 'draft'
    : sameDraft(cover.confirmed, cover.draft)
      ? 'confirmed'
      : 'changed'
  return (
    <section aria-label={t('cover.title')} className="mt-4">
      <SurfaceButton
        presentation="card"
        padding="sm"
        aria-haspopup="dialog"
        aria-label={`${t('cover.openAria')} · ${t(`cover.state.${state}`)}`}
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-4"
      >
        {style && (
          <CoverImage
            photo={photo}
            draft={cover.draft}
            style={style}
            text={text}
            className="w-36 shrink-0 sm:w-44"
          />
        )}
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <Typography variant="fieldTitle" as="span">
              {t('cover.title')}
            </Typography>
            <Badge
              tone={state === 'confirmed' ? 'done' : state === 'changed' ? 'warning' : 'neutral'}
            >
              {t(`cover.state.${state}`)}
            </Badge>
          </span>
          <Typography variant="meta" as="span">
            {state === 'confirmed' ? t('cover.confirmedHint') : t('cover.lead')}
          </Typography>
          <Typography variant="label" as="span" className="text-link-fg-current">
            {t('cover.open')}
          </Typography>
        </span>
        <ChevronRight aria-hidden="true" className="text-content-tertiary size-5 shrink-0" />
      </SurfaceButton>
      <CoverSheet
        open={open}
        onClose={() => setOpen(false)}
        cover={cover}
        title={title}
        photos={photos}
        styles={ready}
        sponsored={sponsored}
        renderPhotos={renderPhotos}
      />
    </section>
  )
}
