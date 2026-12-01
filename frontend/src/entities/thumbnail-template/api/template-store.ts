import type {
  ImageCondition,
  PostThumbnail,
  ThumbnailPhoto,
  ThumbnailTemplate,
} from '../model/types'

/** The showcase's stand-in for the server: the owner's thumbnail templates, each post's 대표
 *  이미지, the owner's image conditions and the image model in use live in this tab's memory and
 *  reset on reload, like the scaffold's fake backend. No RPC carries them yet; the screens read
 *  them only through this slice's hooks, so swapping the store for a real service changes this
 *  directory alone. */

/** One image-generation model the 썸네일 stage may use, as the catalog would list it: each takes
 *  the owner's photo and the request and draws onto the photo. */
export interface ThumbnailModel {
  providerId: string
  modelId: string
  label: string
  level: 'value' | 'balanced' | 'premium' | 'top'
  /** Credits one image holds at most. */
  creditsPerImage: number
}

export const THUMBNAIL_MODELS: readonly ThumbnailModel[] = [
  {
    providerId: 'openrouter',
    modelId: 'google/gemini-2.5-flash-image',
    label: 'Nano Banana',
    level: 'value',
    creditsPerImage: 8,
  },
  {
    providerId: 'openrouter',
    modelId: 'black-forest-labs/flux.1-kontext-pro',
    label: 'FLUX.1 Kontext',
    level: 'balanced',
    creditsPerImage: 12,
  },
  {
    providerId: 'openrouter',
    modelId: 'openai/gpt-image-1',
    label: 'GPT Image 1',
    level: 'premium',
    creditsPerImage: 18,
  },
]

interface State {
  /** Photos the owner added from this device on a thumbnail screen, newest first. */
  photos: ThumbnailPhoto[]
  templates: ThumbnailTemplate[]
  lastUsedTemplateId?: string
  thumbnails: Record<string, PostThumbnail>
  conditions: Record<string, ImageCondition[]>
  modelId: string
  /** Credits the runs settled in this tab, taken off the balance the screens show. */
  spent: number
}

function seed(): State {
  return {
    photos: [],
    templates: [],
    thumbnails: {},
    conditions: {},
    modelId: THUMBNAIL_MODELS[0]!.modelId,
    spent: 0,
  }
}

let state: State = seed()
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  for (const listener of listeners) listener()
}

export const thumbnailStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  snapshot: () => state,

  /** A new template goes first; an edited one keeps its place. */
  saveTemplate(template: ThumbnailTemplate) {
    const at = state.templates.findIndex((each) => each.id === template.id)
    commit({
      ...state,
      templates:
        at < 0
          ? [template, ...state.templates]
          : state.templates.map((each) => (each.id === template.id ? template : each)),
    })
  },
  savePostThumbnail(thumbnail: PostThumbnail) {
    commit({
      ...state,
      lastUsedTemplateId: thumbnail.templateId,
      thumbnails: { ...state.thumbnails, [thumbnail.slug]: thumbnail },
    })
  },
  setConditions(slug: string, conditions: ImageCondition[]) {
    commit({ ...state, conditions: { ...state.conditions, [slug]: conditions } })
  },
  selectModel(modelId: string) {
    commit({ ...state, modelId })
  },
  spend(credits: number) {
    commit({ ...state, spent: state.spent + credits })
  },
  /** Takes the picked images as this tab's own object URLs — nothing is sent anywhere — and puts
   *  them first among the owner's photos; a file the browser cannot draw is left out. */
  async addPhotos(files: readonly File[]): Promise<ThumbnailPhoto[]> {
    const read = await Promise.all(files.map(readPhoto))
    const taken = new Set(state.photos.map((photo) => photo.filename))
    const added = read.flatMap((photo) => {
      if (!photo) return []
      const filename = uniqueName(photo.filename, taken)
      taken.add(filename)
      return [{ ...photo, filename }]
    })
    if (added.length) commit({ ...state, photos: [...added, ...state.photos] })
    return added
  },
}

let uploads = 0

async function readPhoto(file: File): Promise<ThumbnailPhoto | undefined> {
  if (!file.type.startsWith('image/')) return undefined
  const url = URL.createObjectURL(file)
  try {
    const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
      image.onerror = reject
      image.src = url
    })
    uploads += 1
    return { key: `upload-${uploads}`, filename: file.name, url, ...size }
  } catch {
    URL.revokeObjectURL(url)
    return undefined
  }
}

/** The strip tells photos apart by file name, so a second `IMG_0001.jpg` becomes `IMG_0001 (2).jpg`. */
function uniqueName(filename: string, taken: ReadonlySet<string>): string {
  if (!taken.has(filename)) return filename
  const dot = filename.lastIndexOf('.')
  const base = dot > 0 ? filename.slice(0, dot) : filename
  const extension = dot > 0 ? filename.slice(dot) : ''
  for (let n = 2; ; n += 1) {
    const next = `${base} (${n})${extension}`
    if (!taken.has(next)) return next
  }
}

/** A new template's id: the store's own, never a server's. */
export function newTemplateId(): string {
  return `thumb-${Date.now().toString(36)}`
}
