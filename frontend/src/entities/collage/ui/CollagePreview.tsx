import type { CSSProperties } from 'react'
import { twMerge } from '@/shared/lib'
import {
  COLLAGE_INK,
  EMPTY_CELL,
  EMPTY_CELL_INK,
  PAPER_EDGE,
  PAPER_SHADOW,
  TITLE_FONT_FAMILY,
  collageGeometry,
  decorPaths,
  titleFontSize,
  titleInk,
  type Rect,
} from '../model/layout'
import { NO_DECOR, type CollageStructure, type CoverDecor } from '../model/types'

/** One collage, drawn: the template's slots on its divider colour, each slot's photo cropped to
 *  fill it (or, with no photo, the cell's name), the title in its band and the decoration over
 *  the gaps. The same geometry the saved image is drawn from (`renderCollage`), so what is seen
 *  here is what is saved and copied.
 *
 *  Without `photos` it is the template's STRUCTURE — cells under their names — which is how 내
 *  조합 and the market show a template that carries no photo.
 *
 *  The photos are HTML images cropped by `object-cover`, so a photo fills its cell whatever its
 *  format; the words and the decoration are one SVG over them, in the canvas's coordinates. */
export function CollagePreview({
  structure,
  photos,
  title = '',
  titlePlaceholder,
  decor = NO_DECOR,
  label,
  className,
}: {
  structure: CollageStructure
  /** One URL per slot, in slot order. */
  photos?: readonly (string | undefined)[]
  title?: string
  /** Drawn faint in the band while there is no title (a structure's 제목 자리). */
  titlePlaceholder?: string
  decor?: CoverDecor
  /** What the picture shows, for a screen reader. */
  label: string
  className?: string
}) {
  const geometry = collageGeometry(structure)
  const paths = decor.kind === 'paper' ? decorPaths(geometry, decor.seed) : undefined
  const face = TITLE_FONT_FAMILY[structure.title.font]
  const shown = title.trim() || titlePlaceholder || ''
  const box = (rect: Rect, grow = 0): CSSProperties => ({
    left: `${((rect.x - grow) / geometry.width) * 100}%`,
    top: `${((rect.y - grow) / geometry.height) * 100}%`,
    width: `${((rect.w + grow * 2) / geometry.width) * 100}%`,
    height: `${((rect.h + grow * 2) / geometry.height) * 100}%`,
  })
  return (
    <div
      role="img"
      aria-label={label}
      style={{
        aspectRatio: `${geometry.width} / ${geometry.height}`,
        backgroundColor: COLLAGE_INK[structure.divider.color],
      }}
      className={twMerge('relative block w-full overflow-hidden rounded-lg shadow-sm', className)}
    >
      {geometry.slots.map((slot, index) => {
        const url = photos?.[index]
        return (
          <div key={index}>
            {geometry.inset && index > 0 && (
              <span
                aria-hidden="true"
                className="absolute"
                style={{
                  ...box(slot, geometry.gap),
                  backgroundColor: COLLAGE_INK[structure.divider.color],
                }}
              />
            )}
            <span
              aria-hidden="true"
              className="absolute overflow-hidden"
              style={{ ...box(slot), backgroundColor: EMPTY_CELL }}
            >
              {url && <img src={url} alt="" className="size-full object-cover" />}
            </span>
          </div>
        )
      })}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        className="absolute inset-0 size-full"
      >
        {geometry.slots.map((slot, index) =>
          photos?.[index] ? null : (
            <text
              key={index}
              x={slot.x + slot.w / 2}
              y={slot.y + slot.h / 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={Math.max(28, Math.min(slot.w, slot.h) * 0.13)}
              fontWeight={700}
              fill={EMPTY_CELL_INK}
              fontFamily={TITLE_FONT_FAMILY.gothic.family}
            >
              {structure.cells[index]?.name.trim() || index + 1}
            </text>
          ),
        )}
        {paths && (
          <g>
            {paths.edges.map((edge, index) => (
              <path
                key={`edge-${index}`}
                d={edge}
                fill={PAPER_EDGE}
                style={{ filter: `drop-shadow(0 2px 3px ${PAPER_SHADOW})` }}
              />
            ))}
            {paths.shapes.map((shape, index) => (
              <path key={`shape-${index}`} d={shape} fill={COLLAGE_INK.accent} opacity={0.85} />
            ))}
          </g>
        )}
        {shown && (
          <text
            x={geometry.title.x + geometry.title.w / 2}
            y={geometry.title.y + geometry.title.h / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={titleFontSize(shown, geometry.title)}
            fontWeight={face.weight}
            fontFamily={face.family}
            fill={titleInk(structure)}
            opacity={title.trim() ? 1 : 0.45}
          >
            {shown}
          </text>
        )}
      </svg>
    </div>
  )
}
