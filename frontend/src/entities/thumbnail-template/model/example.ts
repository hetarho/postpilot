import type { ThumbnailExample } from './types'

/** A photo's key from where it is served: its file name without the folder or the extension
 *  (`/uploads/cafe-exterior.jpg` → `cafe-exterior`). */
export function photoKeyOf(url: string): string {
  const name = url.split(/[?#]/)[0]!.split('/').pop() ?? ''
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(0, dot) : name
}

/** The stand-in for the image AI's answer: the template's example made from the chosen photo;
 *  when it has none for that photo, its first example. A template with no example yet (a new
 *  request) borrows the library's for that photo — one with words when words were asked for,
 *  one without when not — else any for that photo, else the library's first. */
export function pickExample(
  examples: readonly ThumbnailExample[],
  photo: string,
  library: readonly ThumbnailExample[] = [],
  withText?: boolean,
): ThumbnailExample | undefined {
  const forPhoto = library.filter((example) => example.photo === photo)
  return (
    examples.find((example) => example.photo === photo) ??
    examples[0] ??
    forPhoto.find((example) => withText === undefined || !!example.text === withText) ??
    forPhoto[0] ??
    library[0]
  )
}
