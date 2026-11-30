import type { PostContent } from '@/shared/api'
import { blockPhotos } from '@/shared/lib'

/** The photo a post's body shows first — where its 대표 이미지 starts — else its first photo. */
export function firstBodyPhoto(
  content: PostContent | undefined,
  images: readonly { filename: string }[],
): string {
  const attached = new Set(images.map((image) => image.filename))
  return (
    content?.blocks.flatMap(blockPhotos).find((file) => attached.has(file)) ??
    images[0]?.filename ??
    ''
  )
}
