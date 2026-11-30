import type { CSSProperties, Ref } from 'react'
import { clsx } from 'clsx'
import { ImageIcon } from 'lucide-react'
import { twMerge } from '@/shared/lib'
import { COVER_FACES } from '../config/faces'
import { COVER_TEXT, photoRect } from '../model/geometry'
import type { CoverDraft, CoverPhoto, ThumbnailStyle } from '../model/types'

type CoverLook = Pick<ThumbnailStyle, 'ratio' | 'overlay' | 'place' | 'font' | 'band'>

/** A 대표 이미지 as the reader will see it: one of the post's photos filling the frame where the
 *  owner moved it, and the words laid over it in the style's face, place and band. The saved file
 *  is drawn from the same numbers (`renderCover`), so this is the picture, not an impression of it.
 *
 *  Decorative to assistive technology unless `label` names it: whatever holds it says what it is. */
export function CoverImage({
  photo,
  draft,
  style,
  text,
  label,
  className,
  imgRef,
}: {
  /** Absent draws the frame's stand-in — a style shown before any post is chosen. */
  photo?: CoverPhoto
  draft: Pick<CoverDraft, 'offsetX' | 'offsetY' | 'zoom'>
  style: CoverLook
  text: string
  label?: string
  className?: string
  imgRef?: Ref<HTMLImageElement>
}) {
  const rect = photo ? photoRect(style.ratio, photo, draft) : undefined
  const face = COVER_FACES[style.font]
  const words = style.overlay && text.trim()
  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={twMerge(
        'bg-surface-recessed @container relative w-full overflow-hidden rounded-lg',
        style.ratio === 'square' ? 'aspect-square' : 'aspect-[4/3]',
        className,
      )}
    >
      {photo && rect ? (
        <img
          ref={imgRef}
          src={photo.viewUrl}
          alt=""
          crossOrigin="anonymous"
          decoding="async"
          draggable={false}
          className="absolute max-w-none select-none"
          style={{
            left: `${rect.x * 100}%`,
            top: `${rect.y * 100}%`,
            width: `${rect.width * 100}%`,
            height: `${rect.height * 100}%`,
          }}
        />
      ) : (
        <span className="text-content-tertiary absolute inset-0 flex items-center justify-center">
          <ImageIcon aria-hidden="true" className="size-1/4" strokeWidth={1.25} />
        </span>
      )}
      {words && (
        <span
          className={clsx(
            'absolute inset-x-0 flex justify-center text-center',
            style.place === 'top' && 'top-0',
            style.place === 'center' && 'top-1/2 -translate-y-1/2',
            style.place === 'bottom' && 'bottom-0',
            style.band === 'white' && 'bg-media-scrim-fg text-media-scrim-bg',
            style.band === 'black' && 'bg-media-scrim-bg text-media-scrim-fg',
            style.band === 'none' && 'text-media-scrim-fg drop-shadow-md',
          )}
          style={
            {
              paddingInline: `${COVER_TEXT.padX * 100}cqw`,
              paddingBlock: `${COVER_TEXT.padY * 100}cqw`,
            } as CSSProperties
          }
        >
          <span
            className="line-clamp-2 break-keep"
            // The cover's words are part of the picture, set in the face the saved file is drawn in
            // and sized to the frame — not interface type (THEME-19 does not reach inside a photo).
            style={{
              fontFamily: `'${face.family}'`,
              fontWeight: face.weight,
              fontSize: `${COVER_TEXT.size * 100}cqw`,
              lineHeight: COVER_TEXT.lineHeight,
            }}
          >
            {text}
          </span>
        </span>
      )}
    </div>
  )
}
