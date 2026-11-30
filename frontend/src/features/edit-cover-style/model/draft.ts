import type { CoverArt, CoverStyle } from '@/entities/cover'
import type { Recipe } from '@/entities/recipe'

export type StyleDraft = Omit<CoverStyle, 'id' | 'updatedAt'> & { id?: string }

export const SAMPLE_MAX = 3

/** A new style: plain, or filled from a shared 만드는 법 — its drawing, colours, texture, mood and
 *  letters' place. Its 그림 보기 never come along: those are the publisher's drawings. */
export function newStyleDraft(recipe?: Recipe, name = ''): StyleDraft {
  const style = recipe?.style
  return {
    name: recipe ? recipe.name : name,
    drawing: style?.drawing ?? 'line',
    colors: style?.colors ?? ['apricot', 'charcoal'],
    texture: style?.texture ?? 'paper',
    mood: style?.mood ?? '',
    textSpot: style?.textSpot ?? 'bottom',
    font: style?.font ?? 'gothic',
    badgeSpot: style?.badgeSpot ?? 'bottom-right',
    ratio: style?.ratio ?? '4:3',
    samples: [],
    avoid: [],
    templateId: '',
    recipeId: recipe?.id,
  }
}

/** The example the form draws from the draft as it stands: a picture with no AI behind it, only
 *  to show what the settings mean. */
export function exampleArt(draft: StyleDraft): CoverArt {
  return {
    drawing: draft.drawing,
    colors: draft.colors,
    texture: draft.texture,
    textSpot: draft.textSpot,
    ratio: draft.ratio,
    seed: 424242,
    simple: false,
  }
}

export function sameArt(a: CoverArt, b: CoverArt): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
