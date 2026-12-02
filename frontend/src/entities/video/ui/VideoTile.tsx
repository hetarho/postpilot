import type { ReactNode } from 'react'
import { MediaTile } from '@/shared/ui'

interface VideoTileProps {
  /** Where the clip comes from: the presigned view URL, or a local object URL for one this
   *  client just uploaded. Undefined renders an empty tile. */
  src: string | undefined
  durationMs: number
  /** The container's type, so the platform can decide it can play this before fetching. */
  contentType?: string
  /** Rendered over the clip — a status, a button row. */
  children?: ReactNode
  dimmed?: boolean
  onError?: () => void
  /** `small` for a clip named inside other content — a storyline paragraph — rather than a strip. */
  size?: 'strip' | 'small'
  /** The native controls. Off where the tile is itself a control — a storyline tile opens the
   *  clip large (POST-100), and a scrubber under the thumb would take that press. */
  controls?: boolean
}

/** One square tile of the strip, for a clip: the shared `MediaTile` face with its duration badge
 *  (VIDEO-14). */
export function VideoTile(props: VideoTileProps) {
  return <MediaTile kind="video" {...props} />
}
