import { sceneImages, serializeScene, withImages, type CoverScene } from '../model/scene'

/** The photo as an inline JPEG of its own pixels. Drawn through a canvas rather than copied as it
 *  was fetched, so every source — an uploaded JPEG, a drawing — is cropped into its place alike. */
async function inline(href: string): Promise<string> {
  const image = new Image()
  image.decoding = 'async'
  image.src = href
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth || 1200
  canvas.height = image.naturalHeight || 900
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.92)
}

/** The cover as a PNG file at its full size. An SVG drawn as an image may load nothing from
 *  outside itself, so each photo travels inside it as a data URL. */
export async function coverPng(scene: CoverScene): Promise<Blob> {
  const photos = new Map<string, string>()
  for (const href of sceneImages(scene)) if (!photos.has(href)) photos.set(href, await inline(href))
  const svg = serializeScene(withImages(scene, (href) => photos.get(href) ?? href))
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = scene.width
    canvas.height = scene.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('canvas')
    context.drawImage(image, 0, 0, scene.width, scene.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode'))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Hands the file to the browser's download. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
