import { thumbnailPrompt } from '../model/request'
import type { ThumbnailResult } from '../model/types'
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

/** The image AI, faked until the server runs a real model: after a moment it hands the chosen
 *  photo back as it is — nothing drawn, no ready-made picture standing in for a result — and
 *  settles below the ceiling it was approved at, as a real run that used less would. The request
 *  and the words asked for are recorded in `prompt`, not drawn. */
export async function runThumbnail({
  request,
  photo,
  text,
  conditions,
  model,
}: {
  request: string
  /** The chosen photo: its key and where its pixels are. */
  photo: { key: string; url: string }
  text: string
  conditions?: readonly string[]
  model: ThumbnailModel
}): Promise<ThumbnailRun> {
  await new Promise((resolve) => setTimeout(resolve, THUMBNAIL_DELAY_MS))
  const maxCredits = model.creditsPerImage
  const returnedCredits = Math.min(maxCredits, 2)
  const usedCredits = maxCredits - returnedCredits
  thumbnailStore.spend(usedCredits)
  return {
    image: photo.url,
    photo: photo.key,
    text,
    modelLabel: model.label,
    prompt: thumbnailPrompt({ request, text, conditions }),
    maxCredits,
    usedCredits,
    returnedCredits,
  }
}
