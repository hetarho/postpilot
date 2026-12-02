import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { Play } from 'lucide-react'
import { formatDuration } from '@/shared/lib'
import { RotatedImage } from '../rotated-image/RotatedImage'
import { typographyStyles } from '../typography/typographyStyles'

export interface MediaTileProps {
  kind: 'photo' | 'video'
  /** Where the pixels come from: a view URL or a local preview; undefined draws an empty tile
   *  (a photo still being converted). */
  src: string | undefined
  /** A picture's alt text. */
  alt?: string
  /** The picture's real pixel size when known. Only a hint to the browser — the tile's size is
   *  fixed by CSS either way. */
  width?: number
  height?: number
  /** A picture's clockwise turn (POST-107); the square tile turns the picture in place. */
  rotation?: number
  /** A clip's length, the badge that tells a clip tile from a picture tile at a glance. */
  durationMs?: number
  /** A clip's container type, so the platform can decide it can play this before fetching. */
  contentType?: string
  /** A clip's native controls. Off where the tile is itself a control — a tile that opens the
   *  clip large — since a scrubber under the thumb would take that press. */
  controls?: boolean
  dimmed?: boolean
  /** The pixels failed to load. A presigned view URL expires, and a caller that offers an action
   *  ON those pixels has to be able to stop offering it. */
  onError?: () => void
  /** The pixels loaded (a picture, or a clip's metadata): a caller holding a load failure clears
   *  it only on this, never on a retry that may hand back the same URL. */
  onLoad?: () => void
  /** Changing it reloads the pixels from the same `src` — a retry after a failed load. */
  reloadKey?: string | number
  /** `small` for media named inside other content — a storyline paragraph — rather than a strip. */
  size?: 'strip' | 'small'
  /** Rendered over the media — a status, a button row. */
  children?: ReactNode
}

/** One square tile of media: the picture, or the clip with its duration badge from the first
 *  frame the browser decodes, so a strip does not change shape when an upload lands.
 *
 *  A clip takes `preload="metadata"` and no autoplay: a strip must not start pulling 200 MB of
 *  video the moment it mounts, and a clip that played itself under the thumb would be worse than
 *  one that waits to be tapped (VIDEO-14). */
export function MediaTile({
  kind,
  src,
  alt = '',
  width,
  height,
  rotation,
  durationMs,
  contentType,
  controls = true,
  dimmed,
  onError,
  onLoad,
  reloadKey,
  size = 'strip',
  children,
}: MediaTileProps) {
  const mediaClass = clsx('h-full w-full object-cover', dimmed && 'opacity-40')
  return (
    <figure
      className={clsx(
        'bg-surface-recessed relative shrink-0 overflow-hidden rounded-lg',
        size === 'small' ? 'size-16' : 'size-32',
      )}
    >
      {src &&
        (kind === 'video' ? (
          <video
            key={reloadKey}
            src={src}
            controls={controls}
            preload="metadata"
            playsInline
            onError={onError}
            onLoadedMetadata={onLoad}
            className={mediaClass}
          >
            {contentType && <source src={src} type={contentType} />}
          </video>
        ) : (
          <RotatedImage
            key={reloadKey}
            fit="fill"
            rotation={rotation}
            src={src}
            alt={alt}
            width={width}
            height={height}
            // A view URL is the full 1024px-long-edge JPEG, and only about two and a half tiles of
            // a strip are on screen at 360px. Without these a strip pulls every photo at full size
            // on mount, over the same cellular link a batch is still uploading on (THEME-32).
            loading="lazy"
            decoding="async"
            onError={onError}
            onLoad={onLoad}
            className={mediaClass}
          />
        ))}
      {kind === 'video' && durationMs !== undefined && (
        // The length is read aloud with the tile: it is what tells one clip from another. A clip
        // whose length is not known yet (a post video still uploading) shows none rather than 0:00.
        <span
          className={typographyStyles({
            variant: 'meta',
            className:
              'bg-media-scrim-bg/90 text-media-scrim-fg pointer-events-none absolute right-1 bottom-1 flex items-center gap-1 rounded px-1.5 py-0.5 tabular-nums',
          })}
        >
          <Play aria-hidden="true" className="size-3" />
          {formatDuration(durationMs)}
        </span>
      )}
      {children}
    </figure>
  )
}
