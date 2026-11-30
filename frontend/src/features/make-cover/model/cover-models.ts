import type { CatalogModel, LevelName } from '@/entities/model-catalog'

/** The models a decoration run may use: only those that take a reference image as input. They
 *  are listed with the observe stage's grade slot, which is where a catalog model keeps a grade,
 *  and each says what one image costs. */
interface CoverModelSpec {
  modelId: string
  label: string
  level: LevelName
  /** The ceiling one image holds. */
  perImage: number
  /** A plan the account does not have. */
  requiredPlan?: string
}

const SPECS: readonly CoverModelSpec[] = [
  {
    modelId: 'google/gemini-2.5-flash-image',
    label: 'Gemini 2.5 Flash Image',
    level: 'value',
    perImage: 6,
  },
  { modelId: 'bytedance/seedream-4', label: 'Seedream 4.0', level: 'balanced', perImage: 8 },
  { modelId: 'openai/gpt-image-1', label: 'GPT Image 1', level: 'premium', perImage: 12 },
  {
    modelId: 'google/imagen-4-ultra',
    label: 'Imagen 4 Ultra',
    level: 'top',
    perImage: 16,
    requiredPlan: 'max',
  },
]

export const COVER_MODELS: readonly CatalogModel[] = SPECS.map((spec) => ({
  ref: { providerId: 'openrouter', modelId: spec.modelId },
  label: spec.label,
  vision: true,
  videoInput: false,
  structuredOutput: false,
  stages: ['observe'],
  levels: { observe: spec.level },
  access: {
    observe: {
      grade: spec.level,
      requiredPlan: spec.requiredPlan ?? 'pro',
      entitled: !spec.requiredPlan,
      freePathAvailable: false,
      unavailableReason: '',
    },
  },
  disabled: false,
  disabledReason: '',
  contextTokens: 0n,
  requiredCredits: spec.perImage,
  affordable: true,
}))

export function coverModel(modelId: string): CatalogModel {
  return COVER_MODELS.find((model) => model.ref.modelId === modelId) ?? COVER_MODELS[2]
}

/** What one image holds at most on this model. */
export function perImageCredits(modelId: string): number {
  return SPECS.find((spec) => spec.modelId === modelId)?.perImage ?? 12
}

export function coverModelLevel(modelId: string): LevelName {
  return SPECS.find((spec) => spec.modelId === modelId)?.level ?? 'premium'
}
