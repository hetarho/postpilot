import {
  FONT_FAMILY,
  FONT_WEIGHT,
  frameGeometry,
  layoutText,
  lineBaseline,
  logoBox,
  photoRect,
  type Box,
  type NaturalSize,
} from '../model/geometry'
import {
  CENTRED,
  PICTURE_INK,
  SWATCHES,
  type FrameLayout,
  type PhotoPlacement,
} from '../model/types'

export interface ThumbnailPicture {
  layout: FrameLayout
  decoration?: string
  bare?: boolean
  photoUrl?: string
  photoSize?: NaturalSize
  placement?: PhotoPlacement
  text: string
  logo?: string
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`image did not load: ${url.slice(0, 64)}`))
    image.src = url
  })
}

/** Draws `image` into `rect`, clipped to `clip`. */
function drawClipped(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  rect: Box,
  clip: Box,
) {
  context.save()
  context.beginPath()
  context.rect(clip.x, clip.y, clip.width, clip.height)
  context.clip()
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height)
  context.restore()
}

/** The 대표 이미지 as a PNG, drawn from the same geometry `ThumbnailCanvas` shows — in the app's
 *  own bundled faces, so the saved words look as they did on screen. Every source is same-origin
 *  or a data URL, so the canvas stays readable. */
export async function rasterizeThumbnail(picture: ThumbnailPicture): Promise<Blob> {
  const { layout } = picture
  const geometry = frameGeometry(layout, {
    decorated: !!picture.decoration,
    bare: picture.bare,
  })
  const canvas = document.createElement('canvas')
  canvas.width = geometry.width
  canvas.height = geometry.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no 2d context')
  context.fillStyle = SWATCHES[layout.margin]
  context.fillRect(0, 0, geometry.width, geometry.height)
  const [decoration, photo, logo] = await Promise.all([
    picture.decoration ? loadImage(picture.decoration) : undefined,
    picture.photoUrl ? loadImage(picture.photoUrl) : undefined,
    picture.logo ? loadImage(picture.logo) : undefined,
  ])
  if (decoration) context.drawImage(decoration, 0, 0, geometry.width, geometry.height)
  if (photo)
    drawClipped(
      context,
      photo,
      photoRect(
        geometry.photo,
        picture.placement ?? CENTRED,
        picture.photoSize ?? { width: photo.naturalWidth, height: photo.naturalHeight },
      ),
      geometry.photo,
    )
  if (logo) {
    const box = logoBox(geometry.photo)
    const scale = Math.min(box.width / logo.naturalWidth, box.height / logo.naturalHeight)
    const width = logo.naturalWidth * scale
    const height = logo.naturalHeight * scale
    context.drawImage(logo, box.x + box.width - width, box.y, width, height)
  }
  const textBox = geometry.text
  if (textBox) {
    const lines = layoutText(picture.text, layout, textBox)
    if (geometry.overlay) {
      const top = layout.textPlace === 'top'
      const shade = context.createLinearGradient(
        0,
        top ? textBox.y + textBox.height + 24 : textBox.y - 40,
        0,
        top ? 0 : geometry.height,
      )
      shade.addColorStop(0, PICTURE_INK.shadeClear)
      shade.addColorStop(1, PICTURE_INK.shadeDark)
      context.fillStyle = shade
      context.fillRect(0, top ? 0 : textBox.y - 40, geometry.width, textBox.height + 64)
    }
    const font = `${FONT_WEIGHT[layout.font]} ${lines.fontSize}px ${FONT_FAMILY[layout.font]}`
    await document.fonts?.load(font, lines.lines.join('')).catch(() => undefined)
    context.font = font
    context.fillStyle = geometry.overlay ? PICTURE_INK.onPhoto : SWATCHES[layout.textColor]
    context.textAlign = layout.align === 'center' ? 'center' : 'left'
    context.textBaseline = 'alphabetic'
    lines.lines.forEach((line, index) =>
      context.fillText(
        line,
        layout.align === 'center' ? textBox.x + textBox.width / 2 : textBox.x,
        lineBaseline(textBox, lines.lines.length, index, lines.fontSize),
      ),
    )
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))),
      'image/png',
    ),
  )
}

/** A data URL for one same-origin file the owner picked, such as a received logo. */
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.readAsDataURL(file)
  })
}
