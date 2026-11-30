import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { PostImage } from '@/entities/image'
import { useLocalPhotos } from '@/features/make-cover'
import { PhotoAttachments } from '@/features/upload-photos'
import { Button, Sheet, Typography } from '@/shared/ui'

const NO_UPLOAD = {
  items: [] as const,
  completed: 0,
  addFiles: () => {},
  retry: () => {},
  dismiss: () => {},
}

/** 내 사진: the writing editor's own photo slot (`PhotoAttachments`) in selection mode. A linked
 *  post's photos are picked from as they are — they are added in the post itself — and without a
 *  post the slot takes new photos, kept for this session with their location dropped. */
export function PhotoSheet({
  open,
  post,
  selected,
  onPick,
  onClose,
}: {
  open: boolean
  /** The linked post, whose photos are the ones to pick from. */
  post?: { title: string; images: readonly PostImage[] }
  /** The picked photo, by id among the post's photos or the local ones. */
  selected?: string
  onPick: (image: PostImage) => void
  onClose: () => void
}) {
  const { t } = useTranslation('covers')
  const headingId = useId()
  const local = useLocalPhotos()
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('studio.photoSheetTitle')}
        </Typography>
      }
      bodyClassName="px-5 pb-4 sm:px-6"
      footer={
        <div className="px-5 pt-2 pb-5 sm:px-6">
          <Button variant="cta" size="hero" className="w-full" onClick={onClose}>
            {t('studio.done')}
          </Button>
        </div>
      }
    >
      <Typography variant="meta" as="p" className="mb-4">
        {post
          ? t('studio.photoSheetPostHelp', { title: post.title })
          : t('studio.photoSheetLocalHelp')}
      </Typography>
      {post ? (
        <PhotoAttachments
          images={post.images}
          upload={NO_UPLOAD}
          readOnly
          photosOnly
          onDelete={() => {}}
          onSelect={onPick}
          selectedId={selected}
        />
      ) : (
        <PhotoAttachments
          images={local.images}
          upload={local.upload}
          photosOnly
          onDelete={local.remove}
          onSelect={onPick}
          selectedId={selected}
        />
      )}
    </Sheet>
  )
}
