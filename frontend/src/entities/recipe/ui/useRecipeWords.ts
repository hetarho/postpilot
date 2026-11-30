import { useTranslation } from 'react-i18next'
import { recipeAge } from '../model/age'
import type { MemoLine } from '../model/memo'
import type { Recipe } from '../model/types'

/** The words a 만드는 법 is read with wherever it is listed: its category, how often it was used,
 *  how long ago it came, and its 구성 메모 line by line. */
export function useRecipeWords() {
  const { t } = useTranslation('covers')
  const age = (recipe: Pick<Recipe, 'publishedAt'>) => {
    const value = recipeAge(recipe.publishedAt)
    return value.unit === 'today'
      ? t('recipe.age.today')
      : t(`recipe.age.${value.unit}`, { count: value.count })
  }
  const memoLine = (line: MemoLine) =>
    line.kind === 'write'
      ? t('recipe.memo.write', { text: line.text })
      : line.kind === 'photo'
        ? t('recipe.memo.photo', { count: line.count })
        : line.kind === 'ask'
          ? t('recipe.memo.ask', { text: line.text })
          : t(`recipe.memo.${line.kind}`)
  return {
    category: (category: Recipe['category']) => t(`recipe.category.${category}`),
    references: (recipe: Pick<Recipe, 'references'>) =>
      t('recipe.references', { count: recipe.references }),
    age,
    memoLine,
    /** The memo as one text, for the template conversation to take as its reference. */
    memoText: (lines: readonly MemoLine[]) => lines.map(memoLine).join('\n'),
  }
}
