/** A 썸네일 템플릿: a reusable request to an image-generation AI. The AI receives the owner's own
 *  photo and this request and draws an overlay onto the photo — words and/or decoration; the app
 *  draws nothing itself. The result is a square image, the tile a post shows as in a blog's grid
 *  view. A template never holds a post's title or an advertiser's conditions: those belong to
 *  one post's 대표 이미지 (`PostThumbnail`). */

/** What words the AI writes on the photo: the post's 제목 (pre-filled, editable), other words the
 *  owner writes (직접 쓰기), or none at all (글자 없음, image only). */
export const TEXT_CHOICES = ['title', 'custom', 'none'] as const
export type TextChoice = (typeof TEXT_CHOICES)[number]

/** One example of a template at work: the photo it was given and the square the AI returned. */
export interface ThumbnailExample {
  /** The photo's key — the name of the owner's photo it was made from (`cafe-exterior`). */
  photo: string
  /** The photo before, at its own aspect. */
  before: string
  /** The AI's square result. */
  after: string
  /** The words drawn on it, if any. */
  text?: string
}

export interface ThumbnailTemplate {
  id: string
  name: string
  /** What the AI is asked to draw, where and in what style, in the owner's own words. */
  request: string
  /** The text choice a 대표 이미지 made with it starts on. */
  text: TextChoice
  /** Newest first; the first one stands for the template wherever it is shown as one tile. */
  examples: ThumbnailExample[]
  /** Made here, or brought in from 마켓 as a private copy. */
  origin: 'own' | 'market'
  updatedAt: string
}

/** One of the owner's photos a template can be tried on. */
export interface ThumbnailPhoto {
  key: string
  filename: string
  url: string
  width: number
  height: number
}

/** A line the owner wrote about what the advertiser asked of the 대표 이미지; added to the AI's
 *  request, and ticked by the owner once the result shows it. */
export interface ImageCondition {
  id: string
  text: string
  checked: boolean
}

/** What one run of the image AI returned. */
export interface ThumbnailResult {
  /** The square image. */
  image: string
  photo: string
  text: string
  modelLabel: string
}

/** One post's 대표 이미지: the AI's square result, which template and photo it came from and the
 *  words asked for. `savedAt` is when it was last downloaded — never a claim that Naver shows it
 *  as the post's 대표. */
export interface PostThumbnail {
  slug: string
  templateId: string
  photoId: string
  textChoice: TextChoice
  text: string
  image: string
  modelLabel: string
  savedAt?: string
  updatedAt: string
}
