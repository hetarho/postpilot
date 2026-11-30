import { useSyncExternalStore } from 'react'
import type { PostImage } from '@/entities/image'

/** Photos added in the studio without a post. Each is redrawn as a JPEG before it is kept, which
 *  is also what drops its location and the rest of its metadata. Kept for this session. */
let photos: readonly PostImage[] = []
let sequence = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function emit() {
  for (const listener of listeners) listener()
}

const LONG_EDGE = 1600

async function convert(file: File): Promise<PostImage> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, LONG_EDGE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error('encode'))),
      'image/jpeg',
      0.9,
    ),
  )
  sequence += 1
  return {
    id: `local-photo-${sequence}`,
    filename: file.name.replace(/\.[^.]+$/, '') + '.jpg',
    width,
    height,
    bytes: blob.size,
    viewUrl: URL.createObjectURL(blob),
  }
}

/** The studio's photo slot without a post: the same slot a post's photos use (`PhotoAttachments`),
 *  fed by this session's own photos. */
export function useLocalPhotos() {
  const images = useSyncExternalStore(
    subscribe,
    () => photos,
    () => photos,
  )
  return {
    images,
    upload: {
      items: [] as const,
      completed: 0,
      addFiles: async (files: File[]) => {
        for (const file of files) {
          try {
            photos = [...photos, await convert(file)]
            emit()
          } catch {
            // A file the browser cannot draw is left out, as the post slot skips one.
          }
        }
      },
      retry: () => {},
      dismiss: () => {},
    },
    remove: (image: PostImage) => {
      photos = photos.filter((each) => each.id !== image.id)
      emit()
    },
  }
}
