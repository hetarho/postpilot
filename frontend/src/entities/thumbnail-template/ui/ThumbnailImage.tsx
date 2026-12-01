import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { clsx } from 'clsx'
import { Spinner, Typography } from '@/shared/ui'

/** Guide: one 대표 이미지 as the square tile a post shows as in a blog's grid view — every
 *  thumbnail, example and result is drawn through this, so a square is always a square. While
 *  the image AI works it shows the photo it was given, faded, with the words that say so. */
export function ThumbnailImage({
  src,
  alt,
  pending = false,
  ref,
  crossOrigin,
  className,
}: {
  src?: string
  /** `''` where a name beside the image already says what it is. */
  alt: string
  pending?: boolean
  /** The painted image, for a copy that must start inside the press that asked for it. */
  ref?: Ref<HTMLImageElement>
  /** `anonymous` where the pixels are read back (EXPORT-16): a copy of a cross-origin square is
   *  refused unless the browser loaded it with CORS. */
  crossOrigin?: 'anonymous'
  className?: string
}) {
  const { t } = useTranslation('thumbnails')
  return (
    <div
      className={clsx(
        'bg-surface-recessed relative aspect-square w-full overflow-hidden rounded-lg',
        className,
      )}
    >
      {src && (
        <img
          ref={ref}
          src={src}
          alt={pending ? '' : alt}
          crossOrigin={crossOrigin}
          decoding="async"
          className={clsx('size-full object-cover', pending && 'opacity-40')}
        />
      )}
      {pending && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center">
          <Spinner className="text-content-primary size-6" />
          <Typography variant="label" as="span" className="text-content-primary">
            {t('template.making')}
          </Typography>
        </div>
      )}
    </div>
  )
}
