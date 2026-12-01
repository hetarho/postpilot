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
  /** The server's id of a kept example; absent on one just made and not yet kept. */
  id?: string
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
  /** The words a 직접 쓰기 choice starts with. */
  customWords?: string
  /** Newest first; the first one stands for the template wherever it is shown as one tile. */
  examples: ThumbnailExample[]
  /** Made here, or brought in from 마켓 as a private copy. */
  origin: 'own' | 'market'
  updatedAt: string
}

/** One of the owner's photos a template can be tried on: a sample photo kept on the server. */
export interface ThumbnailPhoto {
  /** The server's id of the photo. */
  key: string
  filename: string
  url: string
  width: number
  height: number
}

/** What one run of the image AI returned. */
export interface ThumbnailResult {
  /** The run to keep as an example or to confirm for a post. */
  runId: string
  /** The square image. */
  image: string
  photo: string
  text: string
  modelLabel: string
}

/** The owner's photo a run draws on: a post's own photo, or a sample photo of the owner's. */
export type ThumbnailRunPhoto =
  { kind: 'post'; imageId: string; postSlug: string } | { kind: 'sample'; photoId: string }

/** What a run's approval states before it starts: the model and the most it may cost. */
export interface ThumbnailEstimate {
  available: boolean
  free: boolean
  credits: number
  model: string
}

/** One post's confirmed 대표 이미지 as the server holds it: the square the image AI returned, the
 *  words it was drawn with and the template it came from while that template still exists.
 *  Nothing here claims Naver shows it as the post's 대표: the app cannot know. */
export interface PostThumbnail {
  slug: string
  /** Short-lived view URL of the square. */
  image: string
  /** The words drawn on it; empty for 글자 없음. */
  words: string
  /** Empty once the template is deleted or when the run had none (THUMB-11). */
  templateId: string
  templateName: string
  confirmedAt: string
}
