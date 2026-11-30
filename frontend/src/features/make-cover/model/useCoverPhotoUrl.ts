import { usePost } from '@/entities/post'
import type { CoverPhoto } from '@/entities/cover'

/** Where a cover's photo is read from: the post's own photo, named by its file, through the post
 *  the editor reads, or the studio's own copy of a photo added without a post. */
export function useCoverPhotoUrl(photo: CoverPhoto | undefined): string | undefined {
  const slug = photo?.kind === 'post' ? photo.postSlug : ''
  const { post } = usePost(slug, { enabled: !!slug })
  if (!photo) return undefined
  if (photo.kind === 'local') return photo.url
  return post?.images.find((image) => image.filename === photo.filename)?.viewUrl
}
