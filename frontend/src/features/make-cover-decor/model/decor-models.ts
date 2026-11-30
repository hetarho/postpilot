import type { CatalogModel, LevelName } from '@/entities/model-catalog'

/** The stage the decor models are listed through: they carry their grade under it. */
export const DECOR_STAGE = 'observe' as const

/** What one 구분 장식 holds at most, by model, and what it is expected to use of that. */
export interface DecorPrice {
  max: number
  used: number
}

function decorModel(
  modelId: string,
  label: string,
  grade: LevelName,
  price: DecorPrice,
): CatalogModel & { price: DecorPrice } {
  return {
    ref: { providerId: 'openrouter', modelId },
    label,
    vision: false,
    videoInput: false,
    structuredOutput: false,
    stages: [DECOR_STAGE],
    levels: { [DECOR_STAGE]: grade },
    access: {
      [DECOR_STAGE]: {
        grade,
        requiredPlan: '',
        entitled: true,
        freePathAvailable: false,
        unavailableReason: '',
      },
    },
    disabled: false,
    disabledReason: '',
    contextTokens: 0n,
    requiredCredits: price.max,
    affordable: true,
    price,
  }
}

/** The image models a 구분 장식 can be drawn with. None of them is sent a photo or a word: the
 *  request is the template's 구분 장식 note and the cover's size, and the answer is a picture
 *  with no text in it. */
export const DECOR_MODELS = [
  decorModel('google/gemini-2.5-flash-image', 'Gemini 2.5 Flash Image', 'value', {
    max: 8,
    used: 6,
  }),
  decorModel('openai/gpt-image-1-mini', 'GPT Image 1 mini', 'balanced', { max: 12, used: 9 }),
  decorModel('google/imagen-4', 'Imagen 4', 'premium', { max: 20, used: 16 }),
] as const

export type DecorModel = (typeof DECOR_MODELS)[number]
