import type { PostDraft } from '@/entities/post'

/** What ② already said about a photo: its scene. Nothing is asked of an AI here. */
export function observedScene(post: Pick<PostDraft, 'observations'>, filename: string | undefined) {
  return filename
    ? post.observations.find((observation) => observation.file === filename)?.scene
    : undefined
}
