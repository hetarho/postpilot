import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ClipboardCopy, Download, ImagePlus, PencilLine } from 'lucide-react'
import type { PostImage } from '@/entities/image'
import {
  ThumbnailCanvas,
  frameStore,
  useFrameLook,
  usePostThumbnail,
  type ThumbnailPicture,
} from '@/entities/thumbnail-frame'
import { copyImage, type CopyImageResult } from '@/shared/lib'
import { Button, Notice, Typography, buttonStyles } from '@/shared/ui'
import { useThumbnailFile } from '../model/useThumbnailFile'

type Outcome = { kind: 'saved' } | { kind: 'copied' } | Exclude<CopyImageResult, { kind: 'copied' }>

/** Guide: ⑤ 완성's 대표 이미지 — optional, under the 체험단 checklist and above the copy for Naver.
 *  Until one is made it is only the way to make one (or, with no photo, what to do first). Once
 *  made it is the picture itself with 이미지 저장 · 이미지 복사 · 다시 편집, and a title changed since
 *  then is offered to the picture in one press. What is said after a save is that it was SAVED and
 *  what to do in Naver — never that Naver now shows it as the post's 대표: the app cannot know. */
export function PostThumbnailSection({
  slug,
  title,
  images,
}: {
  slug: string
  /** The post's confirmed title as it stands now. */
  title: string
  images: readonly PostImage[]
}) {
  const { t } = useTranslation(['thumbnails', 'posts'])
  const id = useId()
  const thumbnail = usePostThumbnail(slug)
  const look = useFrameLook(thumbnail?.frameId)
  const photo = images.find((image) => image.id === thumbnail?.photoId) ?? images[0]
  const picture: ThumbnailPicture | undefined =
    thumbnail && photo
      ? {
          layout: look.layout,
          decoration: look.decoration,
          bare: look.bare,
          photoUrl: photo.viewUrl,
          photoSize: { width: photo.width, height: photo.height },
          placement: thumbnail.placement,
          text: thumbnail.text,
          logo: thumbnail.logo,
        }
      : undefined
  const { file, failed, image } = useThumbnailFile(picture)
  const [outcome, setOutcome] = useState<Outcome>()
  const titleChanged = !!thumbnail && title.trim() !== '' && title !== thumbnail.titleAtMake

  const save = () => {
    if (!file || !thumbnail) return
    const link = document.createElement('a')
    link.href = file.url
    link.download = t('finish.fileName', { slug })
    link.click()
    frameStore.savePostThumbnail({ ...thumbnail, savedAt: new Date().toISOString() })
    setOutcome({ kind: 'saved' })
  }
  const copy = async () => {
    if (!image.current) return
    const result = await copyImage(image.current)
    setOutcome(result.kind === 'copied' ? { kind: 'copied' } : result)
  }
  const message = !outcome
    ? !thumbnail
      ? ''
      : failed
        ? t('finish.prepareFailed')
        : !file
          ? t('finish.preparing')
          : thumbnail.savedAt
            ? t('finish.saved')
            : ''
    : outcome.kind === 'saved'
      ? t('finish.saved')
      : outcome.kind === 'copied'
        ? t('finish.copied')
        : outcome.kind === 'unsupported'
          ? t('export.photoUnsupported', { ns: 'posts' })
          : outcome.kind === 'refused'
            ? t('export.photoRefused', { ns: 'posts' })
            : outcome.kind === 'blocked'
              ? t('export.photoBlocked', { ns: 'posts' })
              : t('export.photoUnreadable', { ns: 'posts' })

  return (
    <section aria-labelledby={`${id}-heading`} className="mt-10 flex flex-col gap-3">
      <Typography variant="fieldTitle" as="h3" id={`${id}-heading`}>
        {t('finish.heading')}
      </Typography>
      <Typography variant="meta" as="p">
        {t('finish.lead')}
      </Typography>
      {!thumbnail ? (
        images.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            <Button variant="secondary" disabled aria-describedby={`${id}-need`}>
              <ImagePlus aria-hidden="true" className="size-4" />
              {t('finish.make')}
            </Button>
            <Typography variant="label" as="p" id={`${id}-need`}>
              {t('finish.needPhoto')}
            </Typography>
          </div>
        ) : (
          <Link
            to="/posts/$slug/thumbnail"
            params={{ slug }}
            className={buttonStyles({ variant: 'secondary', className: 'self-start' })}
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            {t('finish.make')}
          </Link>
        )
      ) : (
        <>
          <div className="w-full max-w-sm">
            <ThumbnailCanvas
              layout={look.layout}
              decoration={look.decoration}
              bare={look.bare}
              photoUrl={photo?.viewUrl}
              photoSize={photo ? { width: photo.width, height: photo.height } : undefined}
              placement={thumbnail.placement}
              text={thumbnail.text}
              logo={thumbnail.logo}
              label={t('frame.postPicture', { text: thumbnail.text.replace(/\n/g, ' ') })}
              className="shadow-sm"
            />
          </div>
          {titleChanged && (
            <Notice tone="info" role="status">
              <span className="min-w-0">{t('finish.titleChanged')}</span>
              <Button
                variant="ghost"
                onClick={() => {
                  frameStore.savePostThumbnail({
                    ...thumbnail,
                    text: title,
                    titleAtMake: title,
                    savedAt: undefined,
                    updatedAt: new Date().toISOString(),
                  })
                  setOutcome(undefined)
                }}
              >
                {t('finish.useCurrentTitle')}
              </Button>
            </Notice>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!file} onClick={save}>
              <Download aria-hidden="true" className="size-4" />
              {t('finish.save')}
            </Button>
            <Button variant="secondary" disabled={!file} onClick={() => void copy()}>
              <ClipboardCopy aria-hidden="true" className="size-4" />
              {t('finish.copy')}
            </Button>
            <Link
              to="/posts/$slug/thumbnail"
              params={{ slug }}
              className={buttonStyles({ variant: 'ghost' })}
            >
              <PencilLine aria-hidden="true" className="size-4" />
              {t('finish.edit')}
            </Link>
          </div>
        </>
      )}
      {/* Always mounted: a live region inserted with its text already inside announces nothing. */}
      <Typography variant="meta" as="p" role="status" className="min-h-4">
        {message}
      </Typography>
    </section>
  )
}
