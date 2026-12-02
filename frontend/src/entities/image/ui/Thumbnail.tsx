import type { ReactNode } from 'react'
import { MediaTile } from '@/shared/ui'

interface ThumbnailProps {
  /** Where the pixels come from; undefined renders an empty tile (for a photo still
   *  being converted). */
  src: string | undefined
  alt: string
  /** The photo's real pixel size when the caller knows it (`PostImage` carries both). Only
   *  a hint to the browser — the tile's size is fixed by CSS either way. */
  width?: number
  height?: number
  /** Rendered over the image — a status, a button row. */
  children?: ReactNode
  dimmed?: boolean
  /** The image failed to load. A presigned view URL expires, and a caller that offers an action
   *  ON those pixels has to be able to stop offering it. */
  onError?: () => void
  /** `small` for a photo named inside other content — a storyline paragraph — rather than a strip. */
  size?: 'strip' | 'small'
  /** The photo's clockwise turn (POST-107); the square tile turns the picture in place. */
  rotation?: number
}

/** One square tile of the photo strip: the shared `MediaTile` face for a photo. */
export function Thumbnail(props: ThumbnailProps) {
  return <MediaTile kind="photo" {...props} />
}
