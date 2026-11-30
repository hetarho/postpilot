import {
  COLLAGE_INK,
  EMPTY_CELL,
  PAPER_EDGE,
  PAPER_SHADOW,
  TITLE_FONT_FAMILY,
  collageGeometry,
  decorPaths,
  titleFontSize,
  titleInk,
  type Rect,
} from '../model/layout'
import type { CollageStructure, CoverDecor } from '../model/types'

/** What one cover image is drawn from. */
export interface CollageArtwork {
  structure: CollageStructure
  /** One photo URL per slot, in slot order; absent for an empty cell. */
  photos: readonly (string | undefined)[]
  title: string
  decor: CoverDecor
}

function load(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    // The pixels are read back to save and copy them, so the photo must be CORS-loaded.
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`could not load ${url}`))
    image.src = url
  })
}

/** Crops `image` to fill `rect`, the way the preview's `slice` does. Nothing else is done to it. */
function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement, rect: Rect) {
  const scale = Math.max(rect.w / image.naturalWidth, rect.h / image.naturalHeight)
  const w = rect.w / scale
  const h = rect.h / scale
  const sx = (image.naturalWidth - w) / 2
  const sy = (image.naturalHeight - h) / 2
  context.drawImage(image, sx, sy, w, h, rect.x, rect.y, rect.w, rect.h)
}

/** The cover as one PNG: the same geometry, title and decoration the preview draws. */
export async function renderCollage(artwork: CollageArtwork): Promise<Blob> {
  const { structure } = artwork
  const geometry = collageGeometry(structure)
  const canvas = document.createElement('canvas')
  canvas.width = geometry.width
  canvas.height = geometry.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no 2d context')
  context.fillStyle = COLLAGE_INK[structure.divider.color]
  context.fillRect(0, 0, geometry.width, geometry.height)
  const images = await Promise.all(
    artwork.photos.map((url) => (url ? load(url).catch(() => undefined) : undefined)),
  )
  geometry.slots.forEach((slot, index) => {
    if (geometry.inset && index > 0) {
      context.fillStyle = COLLAGE_INK[structure.divider.color]
      context.fillRect(
        slot.x - geometry.gap,
        slot.y - geometry.gap,
        slot.w + geometry.gap * 2,
        slot.h + geometry.gap * 2,
      )
    }
    const image = images[index]
    if (image) drawCover(context, image, slot)
    else {
      context.fillStyle = EMPTY_CELL
      context.fillRect(slot.x, slot.y, slot.w, slot.h)
    }
  })
  if (artwork.decor.kind === 'paper') {
    const paths = decorPaths(geometry, artwork.decor.seed)
    context.save()
    context.shadowColor = PAPER_SHADOW
    context.shadowBlur = 6
    context.fillStyle = PAPER_EDGE
    for (const edge of paths.edges) context.fill(new Path2D(edge))
    context.restore()
    context.fillStyle = COLLAGE_INK.accent
    context.globalAlpha = 0.85
    for (const shape of paths.shapes) context.fill(new Path2D(shape))
    context.globalAlpha = 1
  }
  const title = artwork.title.trim()
  if (title) {
    const face = TITLE_FONT_FAMILY[structure.title.font]
    context.fillStyle = titleInk(structure)
    context.font = `${face.weight} ${titleFontSize(title, geometry.title)}px ${face.family}`
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(
      title,
      geometry.title.x + geometry.title.w / 2,
      geometry.title.y + geometry.title.h / 2,
    )
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/png'),
  )
}
