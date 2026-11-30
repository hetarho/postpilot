import type { ReactNode } from 'react'
import { typographyStyles } from '@/shared/ui'
import { ThumbnailImage } from './ThumbnailImage'

/** Guide: a template as one tile of a three-across grid — its example as a square, its name
 *  under it. The caller makes the tile a link or a choice; the tile itself only shows. */
export function ThumbnailTile({
  image,
  name,
  meta,
}: {
  image?: string
  name: string
  meta?: ReactNode
}) {
  return (
    <span className="flex min-w-0 flex-col gap-1.5">
      <ThumbnailImage src={image} alt="" />
      <span
        className={typographyStyles({
          variant: 'label',
          className: 'text-content-primary min-w-0 break-words',
        })}
      >
        {name}
      </span>
      {meta && (
        <span className={typographyStyles({ variant: 'meta', className: 'min-w-0 break-words' })}>
          {meta}
        </span>
      )}
    </span>
  )
}
