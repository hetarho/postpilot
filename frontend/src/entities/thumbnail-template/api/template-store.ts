import type { ImageCondition, PostThumbnail, ThumbnailTemplate } from '../model/types'
import { thumbnailExample } from './assets'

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
    templates: [
      {
        id: 'handwritten-title',
        name: '손글씨 제목',
        request:
          '사진은 그대로 두고 아래쪽에 흰 손글씨 느낌으로 제목을 크게 써 주세요. 글자 뒤에 옅은 그림자를 넣어 잘 읽히게.',
        text: 'title',
        examples: [
          thumbnailExample('handwritten-title', 'cafe-latte'),
          thumbnailExample('handwritten-title', 'cafe-exterior'),
        ],
        origin: 'own',
        updatedAt: '2026-11-28T04:00:00Z',
      },
      {
        id: 'white-band',
        name: '아래 흰 띠',
        request: '사진 아래쪽에 흰 띠를 깔고 굵은 검은 고딕체로 제목을 한 줄로 써 주세요.',
        text: 'title',
        examples: [
          thumbnailExample('white-band', 'stay-exterior'),
          thumbnailExample('white-band', 'cafe-exterior'),
        ],
        origin: 'own',
        updatedAt: '2026-11-24T09:00:00Z',
      },
      {
        id: 'film-tone',
        name: '필름 톤',
        request:
          '글자는 넣지 말고 따뜻한 필름 카메라 색감과 옅은 입자, 가장자리 빛 번짐만 더해 주세요.',
        text: 'none',
        examples: [
          thumbnailExample('film-tone', 'cafe-window'),
          thumbnailExample('film-tone', 'cafe-exterior'),
        ],
        origin: 'own',
        updatedAt: '2026-11-20T09:00:00Z',
      },
    ],
    thumbnails: {},
    conditions: {
      'seongsu-latte': [{ id: 'condition-drink', text: '음료가 크게 보이게', checked: false }],
    },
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
}

/** A new template's id: the store's own, never a server's. */
export function newTemplateId(): string {
  return `thumb-${Date.now().toString(36)}`
}
