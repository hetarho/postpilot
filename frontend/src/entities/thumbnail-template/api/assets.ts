import { photoKeyOf } from '../model/example'
import type { ThumbnailExample, ThumbnailPhoto } from '../model/types'

/** The showcase's pictures, bundled with this slice: the owner's photos before (`photos/<name>`)
 *  and the image AI's square results (`examples/<template>--<photo>`), standing in for what a
 *  real run would store. The screens never name a file: they read these through the slice. */
const PHOTO_FILES = import.meta.glob<string>('../assets/photos/*.webp', {
  eager: true,
  import: 'default',
})
const EXAMPLE_FILES = import.meta.glob<string>('../assets/examples/*.webp', {
  eager: true,
  import: 'default',
})

const byKey = (files: Record<string, string>) =>
  new Map(Object.entries(files).map(([path, url]) => [photoKeyOf(path), url]))
const PHOTO_URLS = byKey(PHOTO_FILES)
const EXAMPLE_URLS = byKey(EXAMPLE_FILES)

/** The owner's photos the pictures were made from, as their posts name them. */
const PHOTO_FACTS: readonly Omit<ThumbnailPhoto, 'url'>[] = [
  { key: 'cafe-exterior', filename: 'IMG_4102.jpg', width: 768, height: 576 },
  { key: 'cafe-window', filename: 'IMG_4108.jpg', width: 576, height: 768 },
  { key: 'cafe-latte', filename: 'IMG_4115.jpg', width: 768, height: 768 },
  { key: 'cafe-dessert', filename: 'IMG_4121.jpg', width: 768, height: 576 },
  { key: 'cafe-counter', filename: 'IMG_4130.jpg', width: 768, height: 576 },
  { key: 'stay-exterior', filename: 'IMG_5201.jpg', width: 768, height: 576 },
  { key: 'stay-living', filename: 'IMG_5207.jpg', width: 768, height: 576 },
  { key: 'stay-breakfast', filename: 'IMG_5222.jpg', width: 768, height: 576 },
  { key: 'house-yard', filename: 'IMG_3301.jpg', width: 768, height: 576 },
  { key: 'house-sea', filename: 'IMG_3312.jpg', width: 768, height: 576 },
  { key: 'tidy-vanity', filename: 'IMG_6001.jpg', width: 768, height: 576 },
]

/** The words drawn on each result, by its file name. */
const EXAMPLE_TEXT: Readonly<Record<string, string>> = {
  'handwritten-title--cafe-latte': '성수동 라테 한 잔',
  'handwritten-title--cafe-exterior': '성수동 라테 한 잔',
  'white-band--stay-exterior': '제주 애월 독채 숙소 2박 후기',
  'white-band--cafe-exterior': '성수동 라테 한 잔',
  'center-title--house-sea': '제주 돌담집에서 보낸 주말',
  'sticker-labels--cafe-dessert': '바스크 치즈케이크 / 성수 카페',
  'speech-bubble--stay-breakfast': '조식이 정말 맛있었어요',
  'polaroid--house-yard': '돌담집 마당',
  'corner-label--cafe-counter': '성수 · 카페',
  'rating-card--stay-living': '숙소 만족도 ★★★★★',
}

/** The owner's photos a template can be tried on, newest post first. */
export const THUMBNAIL_PHOTOS: readonly ThumbnailPhoto[] = PHOTO_FACTS.flatMap((photo) => {
  const url = PHOTO_URLS.get(photo.key)
  return url ? [{ ...photo, url }] : []
})

export function thumbnailPhoto(key: string): ThumbnailPhoto | undefined {
  return THUMBNAIL_PHOTOS.find((photo) => photo.key === key)
}

/** One template's example made from one photo, as the result file names it. */
export function thumbnailExample(template: string, photo: string): ThumbnailExample {
  const name = `${template}--${photo}`
  const text = EXAMPLE_TEXT[name]
  return {
    photo,
    before: PHOTO_URLS.get(photo) ?? '',
    after: EXAMPLE_URLS.get(name) ?? '',
    ...(text ? { text } : {}),
  }
}

/** Every result there is, for a request that has none of its own yet. */
export const EXAMPLE_LIBRARY: readonly ThumbnailExample[] = [...EXAMPLE_URLS.keys()].flatMap(
  (name) => {
    const [template, photo] = name.split('--')
    return template && photo ? [thumbnailExample(template, photo)] : []
  },
)
