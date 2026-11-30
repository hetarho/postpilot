import type { CatalogModel, LevelName } from '@/entities/model-catalog'
import { PLANS } from '@/entities/plan'

/** What one model charges for a cover, at most: each small draft, and the one large drawing a
 *  picked draft is finished into. Drafts are drawn small so four cost less than one finish. */
export interface CoverModelPrice {
  draft: number
  finish: number
}

/** The image models 표지 그리기 offers. They draw pictures without letters only; none of them is
 *  asked for a photo, a product, a shop or a person. */
const MODELS: readonly {
  modelId: string
  label: string
  level: LevelName
  requiredPlan: string
  price: CoverModelPrice
}[] = [
  {
    modelId: 'google/gemini-2.5-flash-image',
    label: 'Gemini 2.5 Flash Image',
    level: 'value',
    requiredPlan: 'free',
    price: { draft: 2, finish: 12 },
  },
  {
    modelId: 'black-forest-labs/flux-1.1-pro',
    label: 'FLUX 1.1 Pro',
    level: 'balanced',
    requiredPlan: 'pro',
    price: { draft: 3, finish: 16 },
  },
  {
    modelId: 'google/imagen-4',
    label: 'Imagen 4',
    level: 'premium',
    requiredPlan: 'pro',
    price: { draft: 4, finish: 20 },
  },
  {
    modelId: 'openai/gpt-image-1',
    label: 'GPT Image 1',
    level: 'top',
    requiredPlan: 'max',
    price: { draft: 6, finish: 30 },
  },
]

function entitled(plan: string, required: string): boolean {
  const order: readonly string[] = PLANS
  return order.indexOf(plan) >= order.indexOf(required)
}

/** The models as the shared picker lists them, judged against the owner's plan. */
export function coverModels(plan: string): CatalogModel[] {
  return MODELS.map((entry) => ({
    ref: { providerId: 'openrouter', modelId: entry.modelId },
    label: entry.label,
    vision: false,
    videoInput: false,
    structuredOutput: false,
    stages: [],
    levels: { cover: entry.level },
    access: {
      cover: {
        grade: entry.level,
        requiredPlan: entry.requiredPlan,
        entitled: entitled(plan, entry.requiredPlan),
        freePathAvailable: false,
        unavailableReason: entitled(plan, entry.requiredPlan) ? '' : 'MODEL_PLAN_REQUIRED',
      },
    },
    // One cover: four drafts and one finish, at most.
    postCredits: {
      cover: { credits: entry.price.draft * 4 + entry.price.finish, basis: 'estimate' },
    },
    disabled: false,
    disabledReason: '',
    contextTokens: 0n,
    requiredCredits: entry.price.finish,
    affordable: true,
  }))
}

export function coverPrice(modelId: string): CoverModelPrice {
  return (MODELS.find((entry) => entry.modelId === modelId) ?? MODELS[0]!).price
}

export function coverModelLabel(modelId: string): string {
  return (MODELS.find((entry) => entry.modelId === modelId) ?? MODELS[0]!).label
}
