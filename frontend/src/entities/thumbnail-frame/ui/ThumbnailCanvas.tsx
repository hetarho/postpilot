import { useId } from 'react'
import { twMerge } from '@/shared/lib'
import {
  FONT_FAMILY,
  FONT_WEIGHT,
  frameGeometry,
  layoutText,
  lineBaseline,
  logoBox,
  photoRect,
  type Box,
  type NaturalSize,
} from '../model/geometry'
import {
  CENTRED,
  PICTURE_INK,
  SWATCHES,
  type FrameLayout,
  type PhotoPlacement,
} from '../model/types'

export interface ThumbnailCanvasProps {
  layout: FrameLayout
  /** The frame's decoration drawing, as a data URL; none for a frame without one. */
  decoration?: string
  /** 틀 없음: the photo fills the picture and the words lie on it. */
  bare?: boolean
  /** The post's own photo; absent draws the photo place. */
  photoUrl?: string
  /** The photo's own size, so it keeps its shape in the box. */
  photoSize?: NaturalSize
  placement?: PhotoPlacement
  /** The words, line breaks included; empty leaves the text place empty. */
  text: string
  logo?: string
  /** What the picture shows, for a reader that cannot see it. */
  label: string
  /** `layout`: only the places — the photo box and the text box — the way 마켓 shows a frame's
   *  배치 without anything the owner put in it. */
  variant?: 'picture' | 'layout'
  className?: string
}

/** Guide: one 대표 이미지 as the app draws it — the frame's colour, the decoration around the photo,
 *  the owner's own photo in its box and the words the app writes. Every surface that shows a frame
 *  or a post's 대표 이미지 draws this, from the frame editor's preview to 마켓's 배치 보기, and the
 *  saved PNG is drawn from the same geometry (`rasterizeThumbnail`), so what is saved is what was
 *  shown. The photo is never changed: only placed and zoomed inside its box. */
export function ThumbnailCanvas({
  layout,
  decoration,
  bare = false,
  photoUrl,
  photoSize,
  placement = CENTRED,
  text,
  logo,
  label,
  variant = 'picture',
  className,
}: ThumbnailCanvasProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const geometry = frameGeometry(layout, { decorated: !!decoration, bare })
  const { width, height, photo } = geometry
  const textBox = geometry.text
  const lines = textBox ? layoutText(text, layout, textBox) : undefined
  const ink = geometry.overlay ? PICTURE_INK.onPhoto : SWATCHES[layout.textColor]
  const outline = variant === 'layout'
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} ${height}`}
      className={twMerge('block h-auto w-full overflow-hidden rounded-lg', className)}
    >
      <defs>
        <clipPath id={`${id}-photo`}>
          <rect x={photo.x} y={photo.y} width={photo.width} height={photo.height} />
        </clipPath>
        <linearGradient
          id={`${id}-shade`}
          x1="0"
          y1={layout.textPlace === 'top' ? 1 : 0}
          x2="0"
          y2={layout.textPlace === 'top' ? 0 : 1}
        >
          <stop offset="0" stopColor={PICTURE_INK.shade} stopOpacity="0" />
          <stop offset="1" stopColor={PICTURE_INK.shade} stopOpacity="0.62" />
        </linearGradient>
      </defs>
      <rect
        width={width}
        height={height}
        fill={outline ? PICTURE_INK.layoutGround : SWATCHES[layout.margin]}
      />
      {!outline && decoration && (
        <image
          href={decoration}
          x={0}
          y={0}
          width={width}
          height={height}
          preserveAspectRatio="none"
        />
      )}
      {photoUrl && !outline ? (
        <g clipPath={`url(#${id}-photo)`}>
          <image
            href={photoUrl}
            {...photoRect(photo, placement, photoSize)}
            preserveAspectRatio="xMidYMid slice"
          />
        </g>
      ) : (
        <PhotoPlace box={photo} outline={outline} />
      )}
      {!outline && logo && (
        <image href={logo} {...logoBox(photo)} preserveAspectRatio="xMidYMid meet" />
      )}
      {geometry.overlay && textBox && !outline && (
        <rect
          x={0}
          y={layout.textPlace === 'top' ? 0 : textBox.y - 40}
          width={width}
          height={textBox.height + 64}
          fill={`url(#${id}-shade)`}
        />
      )}
      {textBox && outline && <TextPlace box={textBox} align={layout.align} />}
      {textBox && lines && !outline && lines.lines.length > 0 && (
        <text
          fill={ink}
          fontFamily={FONT_FAMILY[layout.font]}
          fontWeight={FONT_WEIGHT[layout.font]}
          fontSize={lines.fontSize}
          textAnchor={layout.align === 'center' ? 'middle' : 'start'}
        >
          {lines.lines.map((line, index) => (
            <tspan
              key={index}
              x={layout.align === 'center' ? textBox.x + textBox.width / 2 : textBox.x}
              y={lineBaseline(textBox, lines.lines.length, index, lines.fontSize)}
            >
              {line}
            </tspan>
          ))}
        </text>
      )}
    </svg>
  )
}

/** The photo's place before a photo is chosen: a soft field with a picture glyph. */
function PhotoPlace({ box, outline }: { box: Box; outline: boolean }) {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const s = Math.min(box.width, box.height) * 0.16
  return (
    <g>
      <rect
        {...box}
        fill={outline ? PICTURE_INK.layoutPlace : PICTURE_INK.photoPlace}
        stroke={outline ? PICTURE_INK.placeStroke : 'none'}
        strokeWidth={outline ? 6 : 0}
        strokeDasharray={outline ? '22 14' : undefined}
      />
      <g fill="none" stroke={PICTURE_INK.placeGlyph} strokeWidth={s * 0.09} strokeLinejoin="round">
        <rect x={cx - s} y={cy - s * 0.72} width={s * 2} height={s * 1.44} rx={s * 0.16} />
        <path
          d={`M${cx - s * 0.8} ${cy + s * 0.5} L${cx - s * 0.2} ${cy - s * 0.1} L${cx + s * 0.25} ${cy + s * 0.3} L${cx + s * 0.5} ${cy + s * 0.05} L${cx + s * 0.8} ${cy + s * 0.5}`}
        />
        <circle cx={cx + s * 0.45} cy={cy - s * 0.3} r={s * 0.14} />
      </g>
    </g>
  )
}

/** The text place in 배치 보기: grey bars where the title would be written. */
function TextPlace({ box, align }: { box: Box; align: FrameLayout['align'] }) {
  const barHeight = box.height * 0.18
  const widths = [0.72, 0.48]
  return (
    <g fill={PICTURE_INK.textBar}>
      {widths.map((share, index) => {
        const barWidth = box.width * share
        const x = align === 'center' ? box.x + (box.width - barWidth) / 2 : box.x
        const y = box.y + box.height * 0.26 + index * barHeight * 1.6
        return (
          <rect key={index} x={x} y={y} width={barWidth} height={barHeight} rx={barHeight / 2} />
        )
      })}
    </g>
  )
}
