import { pickExample } from '../model/example'
import { thumbnailPrompt } from '../model/request'
import type { ThumbnailExample, ThumbnailResult } from '../model/types'
import { EXAMPLE_LIBRARY } from './assets'
import { thumbnailStore, type ThumbnailModel } from './template-store'

/** What one run asked, returned and settled at. */
export interface ThumbnailRun extends ThumbnailResult {
  /** Everything the image AI received beside the photo. */
  prompt: string
  maxCredits: number
  usedCredits: number
  returnedCredits: number
}

export const THUMBNAIL_DELAY_MS = 1600

/** The image AI, faked: after a moment it returns the template's example made from the chosen
 *  photo — else the template's first example — and settles below the ceiling it was approved
 *  at, as a real run that used less would. The words asked for are recorded, not drawn. */
export async function runThumbnail({
  request,
  examples,
  photo,
  text,
  conditions,
  model,
}: {
  request: string
  examples: readonly ThumbnailExample[]
  /** The chosen photo's key. */
  photo: string
  text: string
  conditions?: readonly string[]
  model: ThumbnailModel
}): Promise<ThumbnailRun> {
  await new Promise((resolve) => setTimeout(resolve, THUMBNAIL_DELAY_MS))
  const example = pickExample(examples, photo, EXAMPLE_LIBRARY, text !== '')
  const maxCredits = model.creditsPerImage
  const returnedCredits = Math.min(maxCredits, 2)
  const usedCredits = maxCredits - returnedCredits
  thumbnailStore.spend(usedCredits)
  return {
    image: example?.after ?? '',
    photo,
    text,
    modelLabel: model.label,
    prompt: thumbnailPrompt({ request, text, conditions }),
    maxCredits,
    usedCredits,
    returnedCredits,
  }
}
