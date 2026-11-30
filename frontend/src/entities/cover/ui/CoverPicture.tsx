import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { twMerge } from '@/shared/lib'
import { coverArtUrl, RATIO_SIZE } from '../lib/art'
import { COVER_FONT_FAMILY, coverTextAnchor, coverTextScale } from '../lib/compose'
import {
  COVER_INK,
  COVER_PAINTS,
  type BadgeSpot,
  type CoverArt,
  type CoverColor,
  type CoverText,
} from '../model/types'

/** One drawing, alone: a draft, an example of a style, a market recipe's 그림 보기. It is decoration
 *  beside the words that name it unless `alt` says otherwise. */
export function CoverArtImage({
  art,
  alt = '',
  className,
}: {
  art: CoverArt
  alt?: string
  className?: string
}) {
  const { width, height } = RATIO_SIZE[art.ratio]
  return (
    <img
      src={coverArtUrl(art)}
      alt={alt}
      width={width}
      height={height}
      draggable={false}
      className={twMerge('bg-surface-recessed block h-auto w-full rounded-lg', className)}
    />
  )
}

/** The cover as a reader of the post list sees it: the drawing, the app's letters over its empty
 *  space and the 'AI로 만든 그림' mark in its corner. Drawn live in the page so every change of the
 *  letters shows at once; the saved image is the same composition on a canvas (`composeCover`). */
export function CoverPreview({
  art,
  text,
  badgeSpot,
  className,
}: {
  art: CoverArt
  text: CoverText
  badgeSpot: BadgeSpot
  className?: string
}) {
  const { t } = useTranslation('covers')
  const { width, height } = RATIO_SIZE[art.ratio]
  const anchor = coverTextAnchor(art, text)
  const badge = t('cover.aiBadge')
  return (
    <figure
      className={twMerge('@container relative overflow-hidden rounded-lg shadow-sm', className)}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <img
        src={coverArtUrl(art)}
        alt={t('cover.previewAlt', { title: text.value, badge })}
        draggable={false}
        className="absolute inset-0 size-full object-cover"
      />
      <span
        aria-hidden="true"
        className="absolute w-[84%] -translate-1/2 text-center text-balance break-keep"
        style={
          {
            left: `${anchor.x * 100}%`,
            top: `${anchor.y * 100}%`,
            fontSize: `${coverTextScale(text) * 100}cqw`,
            // The letters are part of the picture, set as `composeCover` sets them in the PNG,
            // so they take the picture's face, weight and ink rather than a type role.
            fontFamily: COVER_FONT_FAMILY[text.font],
            fontWeight: 800,
            lineHeight: 1.22,
            color: COVER_INK.letters,
            textShadow: `0 0 0.35em ${COVER_INK.glow}`,
          } as CSSProperties
        }
      >
        {text.value}
      </span>
      <span
        aria-hidden="true"
        className={twMerge(
          'absolute rounded-full px-[0.7em] py-[0.45em] whitespace-nowrap',
          badgeSpot.startsWith('top') ? 'top-[3cqw]' : 'bottom-[3cqw]',
          badgeSpot.endsWith('left') ? 'left-[3cqw]' : 'right-[3cqw]',
        )}
        style={{
          // Readable on a cover the size of the screen, and never larger than the letters on a
          // miniature.
          fontSize: 'clamp(6px, 2.6cqw, 14px)',
          fontWeight: 600,
          lineHeight: 1,
          background: COVER_INK.badge,
          color: COVER_INK.badgeText,
        }}
      >
        {badge}
      </span>
    </figure>
  )
}

/** A paint as a dot beside its name. */
export function PaintDot({ color, className }: { color: CoverColor; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={twMerge(
        'ring-divider inline-block size-3 shrink-0 rounded-full ring-1',
        className,
      )}
      style={{ background: COVER_PAINTS[color] }}
    />
  )
}
