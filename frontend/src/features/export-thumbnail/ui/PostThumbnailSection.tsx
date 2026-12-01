import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ClipboardCopy, Download, ImagePlus, RefreshCw } from 'lucide-react'
import { ThumbnailImage, usePostThumbnail } from '@/entities/thumbnail-template'
import { copyImage, type CopyImageResult } from '@/shared/lib'
import { Button, Typography, buttonStyles } from '@/shared/ui'
import { downloadImage } from '../model/download-image'

type Outcome =
  | { kind: 'saved' }
  | { kind: 'saveFailed' }
  | { kind: 'copied' }
  | Exclude<CopyImageResult, { kind: 'copied' }>

/** Guide: ⑤ 완성's 대표 이미지 — optional, under the 체험단 checklist and above the copy for Naver.
 *  Until one is made it is only the way to make one (or, with no photo, what to do first). Once
 *  made it is the square the image AI returned, with 이미지 저장 · 이미지 복사 · 다시 만들기. What
 *  is said after a save is that it was SAVED and what to do in Naver — never that Naver now shows
 *  it as the post's 대표: the app cannot know. */
export function PostThumbnailSection({
  slug,
  title,
  hasPhotos,
}: {
  slug: string
  /** The post's confirmed title as it stands now. */
  title: string
  hasPhotos: boolean
}) {
  const { t } = useTranslation(['thumbnails', 'posts'])
  const id = useId()
  const { thumbnail, isPending, isError } = usePostThumbnail(slug)
  const image = useRef<HTMLImageElement>(null)
  const [outcome, setOutcome] = useState<Outcome>()

  const save = async () => {
    if (!thumbnail) return
    const saved = await downloadImage(thumbnail.image, t('finish.fileName', { slug }))
    setOutcome({ kind: saved ? 'saved' : 'saveFailed' })
  }
  const copy = async () => {
    if (!image.current) return
    const result = await copyImage(image.current)
    setOutcome(result.kind === 'copied' ? { kind: 'copied' } : result)
  }
  const message = !outcome
    ? isError
      ? t('finish.loadFailed')
      : ''
    : outcome.kind === 'saved'
      ? t('finish.saved')
      : outcome.kind === 'saveFailed'
        ? t('finish.saveFailed')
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
      {isPending ? null : !thumbnail ? (
        hasPhotos ? (
          <Link
            to="/posts/$slug/thumbnail"
            params={{ slug }}
            className={buttonStyles({ variant: 'secondary', className: 'self-start' })}
          >
            <ImagePlus aria-hidden="true" className="size-4" />
            {t('finish.make')}
          </Link>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <Button variant="secondary" disabled aria-describedby={`${id}-need`}>
              <ImagePlus aria-hidden="true" className="size-4" />
              {t('finish.make')}
            </Button>
            <Typography variant="label" as="p" id={`${id}-need`}>
              {t('finish.needPhoto')}
            </Typography>
          </div>
        )
      ) : (
        <>
          <div className="w-full max-w-xs">
            <ThumbnailImage
              ref={image}
              src={thumbnail.image}
              alt={t('finish.alt', { title })}
              crossOrigin="anonymous"
              className="shadow-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void save()}>
              <Download aria-hidden="true" className="size-4" />
              {t('finish.save')}
            </Button>
            <Button variant="secondary" onClick={() => void copy()}>
              <ClipboardCopy aria-hidden="true" className="size-4" />
              {t('finish.copy')}
            </Button>
            <Link
              to="/posts/$slug/thumbnail"
              params={{ slug }}
              className={buttonStyles({ variant: 'ghost' })}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              {t('finish.remake')}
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
