import { useEffect, useRef, useState } from 'react'
import { rasterizeThumbnail, type ThumbnailPicture } from '@/entities/thumbnail-frame'

type Made = { key: string; blob: Blob; url: string } | { key: string; failed: true }

/** The 대표 이미지 as a PNG, drawn again whenever what it shows changes, and as a painted element:
 *  an image copy has to start inside the press that asked for it (`copyImage`), so the pixels are
 *  ready before the press, never made by it. A result belongs to the picture it was drawn from, so
 *  one drawn for an earlier picture is never offered for the current one. */
export function useThumbnailFile(picture: ThumbnailPicture | undefined) {
  const [made, setMade] = useState<Made>()
  const image = useRef<HTMLImageElement | null>(null)
  const key = picture ? JSON.stringify(picture) : ''
  useEffect(() => {
    if (!picture) return
    let cancelled = false
    let url: string | undefined
    rasterizeThumbnail(picture)
      .then(async (blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        const element = new Image()
        element.src = url
        await element.decode().catch(() => undefined)
        if (cancelled) return
        image.current = element
        setMade({ key, blob, url })
      })
      .catch(() => {
        if (!cancelled) setMade({ key, failed: true })
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
    // The picture is compared by value: the caller rebuilds it on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const current = made?.key === key ? made : undefined
  return {
    file: current && 'blob' in current ? current : undefined,
    failed: !!current && 'failed' in current,
    image,
  }
}
