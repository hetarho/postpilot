import { useMemo, useSyncExternalStore } from 'react'
import type { CoverArt } from '@/entities/cover/@x/recipe'
import { templateMemo, type MemoLine } from '../model/memo'
import type { Recipe, RecipeCategory, RecipeKind, RecipeSort, RecipeStyle } from '../model/types'

/** The market of this prototype lives in memory, in this browser tab, seeded with what other
 *  creators have shared; a reload starts from the seed again (or empty with `?mock=empty`). */
interface RecipeState {
  recipes: Recipe[]
}

const DAY = 86_400_000
const NOW = Date.parse('2026-11-30T03:00:00Z')
const ago = (days: number) => new Date(NOW - days * DAY).toISOString()

const sample = (style: Omit<RecipeStyle, 'samples'>, seeds: number[]): RecipeStyle => ({
  ...style,
  samples: seeds.map((seed): CoverArt => ({
    drawing: style.drawing,
    colors: style.colors,
    texture: style.texture,
    textSpot: style.textSpot,
    ratio: style.ratio,
    seed,
    simple: false,
  })),
})

const styleRecipe = (
  id: string,
  name: string,
  category: RecipeCategory,
  references: number,
  days: number,
  style: RecipeStyle,
): Recipe => ({
  id,
  kind: 'style',
  name,
  category,
  references,
  publishedAt: ago(days),
  style,
  saved: false,
  reported: false,
  mine: false,
})

const templateRecipe = (
  id: string,
  name: string,
  category: RecipeCategory,
  references: number,
  days: number,
  body: string[],
): Recipe => ({
  id,
  kind: 'template',
  name,
  category,
  references,
  publishedAt: ago(days),
  memo: templateMemo(body.join('\n')),
  saved: false,
  reported: false,
  mine: false,
})

function seed(): RecipeState {
  if (
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mock') === 'empty'
  )
    return { recipes: [] }
  return {
    recipes: [
      styleRecipe(
        'recipe-paper-line',
        '종이와 선',
        'living',
        31,
        14,
        sample(
          {
            drawing: 'line',
            colors: ['apricot', 'charcoal'],
            texture: 'paper',
            mood: '여백이 많고 선은 가늘게',
            textSpot: 'bottom',
            font: 'myeongjo',
            badgeSpot: 'bottom-right',
            ratio: '4:3',
          },
          [1201, 1213],
        ),
      ),
      styleRecipe(
        'recipe-headline',
        '신문 머리기사',
        'living',
        12,
        9,
        sample(
          {
            drawing: 'flat',
            colors: ['ink', 'cream'],
            texture: 'newsprint',
            mood: '굵은 띠 두 줄, 위쪽은 비워 큰 글자 자리',
            textSpot: 'top',
            font: 'myeongjo',
            badgeSpot: 'bottom-right',
            ratio: '4:3',
          },
          [3301, 3307],
        ),
      ),
      styleRecipe(
        'recipe-peach-afternoon',
        '복숭아 오후',
        'cafe',
        24,
        20,
        sample(
          {
            drawing: 'watercolor',
            colors: ['pink', 'apricot', 'mint'],
            texture: 'paper',
            mood: '번진 물감이 겹치는 느긋한 오후',
            textSpot: 'middle',
            font: 'hand',
            badgeSpot: 'bottom-left',
            ratio: '1:1',
          },
          [2201, 2209],
        ),
      ),
      styleRecipe(
        'recipe-night-market',
        '밤 시장',
        'food',
        18,
        4,
        sample(
          {
            drawing: 'flat',
            colors: ['navy', 'mustard', 'apricot'],
            texture: 'canvas',
            mood: '어두운 바탕에 등불 같은 동그라미 몇 개',
            textSpot: 'bottom',
            font: 'gothic',
            badgeSpot: 'top-right',
            ratio: '4:3',
          },
          [4401, 4421],
        ),
      ),
      styleRecipe(
        'recipe-sea-window',
        '바다 창문',
        'stay',
        9,
        33,
        sample(
          {
            drawing: 'watercolor',
            colors: ['sky', 'navy'],
            texture: 'none',
            mood: '창밖으로 번지는 파란 수평선',
            textSpot: 'top',
            font: 'myeongjo',
            badgeSpot: 'bottom-right',
            ratio: '4:3',
          },
          [5501, 5519],
        ),
      ),
      styleRecipe(
        'recipe-soft-gloss',
        '은은한 광택',
        'beauty',
        15,
        2,
        sample(
          {
            drawing: 'flat',
            colors: ['pink', 'cream', 'charcoal'],
            texture: 'none',
            mood: '둥근 면이 겹치는 매끈한 화장대 빛',
            textSpot: 'middle',
            font: 'gothic',
            badgeSpot: 'bottom-left',
            ratio: '1:1',
          },
          [6601, 6611],
        ),
      ),
      styleRecipe(
        'recipe-forest-cabin',
        '숲속 독채',
        'stay',
        6,
        48,
        sample(
          {
            drawing: 'line',
            colors: ['olive', 'cream', 'charcoal'],
            texture: 'paper',
            mood: '나뭇결 같은 긴 선과 작은 창 하나',
            textSpot: 'bottom',
            font: 'myeongjo',
            badgeSpot: 'top-left',
            ratio: '4:3',
          },
          [7701, 7709],
        ),
      ),
      templateRecipe('recipe-tmpl-menu', '메뉴판처럼 쓰는 맛집 기록', 'food', 22, 6, [
        '<write>가게를 찾게 된 계기</write>',
        '<slot kind="photo"/>',
        '<ask label="주문한 메뉴와 가격" required="true">무엇을 얼마에 주문했나요?</ask>',
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>메뉴 하나씩 맛과 양</write>',
        '</repeat>',
        '<write>다시 간다면 고를 메뉴</write>',
        '',
        '오늘 맛집 기록 끝!',
      ]),
      templateRecipe('recipe-tmpl-cafe-hour', '카페에서 보낸 한 시간', 'cafe', 14, 11, [
        '<write>도착한 시각과 첫인상</write>',
        '<slot kind="photo" count="2"/>',
        '<write>앉은 자리와 창밖</write>',
        '<ask label="마신 음료">무엇을 마셨나요?</ask>',
        '<write>한 시간 동안 한 일</write>',
      ]),
      templateRecipe('recipe-tmpl-stay-check', '숙소 체크리스트 후기', 'stay', 11, 25, [
        '<write>숙소를 고른 기준</write>',
        '<ask label="숙박 기간" required="true">언제, 몇 박 묵었나요?</ask>',
        '<repeat each="photo">',
        '<slot kind="photo"/>',
        '<write>공간마다 좋았던 점과 아쉬운 점</write>',
        '</repeat>',
        '<write>이런 분께 추천</write>',
        '',
        '궁금한 점은 댓글로 남겨 주세요',
      ]),
      templateRecipe('recipe-tmpl-routine', '일주일 사용 루틴', 'beauty', 8, 3, [
        '<write>이 제품을 고른 이유</write>',
        '<slot kind="photo"/>',
        '<ask label="사용 기간" required="true">며칠 동안 썼나요?</ask>',
        '<write>아침과 저녁 사용 순서</write>',
        '<write>일주일 뒤 달라진 점</write>',
      ]),
      templateRecipe('recipe-tmpl-tidy', '정리 전후 기록', 'living', 5, 1, [
        '<write>정리하게 된 계기</write>',
        '<slot kind="photo"/>',
        '<write>정리 전 모습</write>',
        '<slot kind="photo" count="2"/>',
        '<write>쓴 도구와 나눈 칸</write>',
        '<write>정리 후 달라진 점</write>',
      ]),
    ],
  }
}

let state: RecipeState = seed()
const listeners = new Set<() => void>()

function update(change: (current: RecipeState) => RecipeState) {
  state = change(state)
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function useRecipeList(): Recipe[] {
  return useSyncExternalStore(
    subscribe,
    () => state.recipes,
    () => state.recipes,
  )
}

/** The market's list for one kind, narrowed to a category and in the chosen order. `empty` shows
 *  the list as a market with nothing shared yet would (`?empty=1`). */
export function useRecipes({
  kind,
  category,
  sort,
  empty = false,
}: {
  kind: RecipeKind
  category?: RecipeCategory
  sort: RecipeSort
  empty?: boolean
}): Recipe[] {
  const recipes = useRecipeList()
  return useMemo(() => {
    if (empty) return []
    const shown = recipes.filter(
      (recipe) =>
        recipe.kind === kind && !recipe.reported && (!category || recipe.category === category),
    )
    return shown.sort((a, b) =>
      sort === 'referenced'
        ? b.references - a.references || b.publishedAt.localeCompare(a.publishedAt)
        : b.publishedAt.localeCompare(a.publishedAt),
    )
  }, [recipes, kind, category, sort, empty])
}

export function useRecipe(id: string): Recipe | undefined {
  const recipes = useRecipeList()
  return recipes.find((recipe) => recipe.id === id)
}

export function useSavedRecipes(): Recipe[] {
  const recipes = useRecipeList()
  return useMemo(() => recipes.filter((recipe) => recipe.saved), [recipes])
}

function change(id: string, patch: (recipe: Recipe) => Partial<Recipe>) {
  update((current) => ({
    recipes: current.recipes.map((recipe) =>
      recipe.id === id ? { ...recipe, ...patch(recipe) } : recipe,
    ),
  }))
}

export function toggleSavedRecipe(id: string) {
  change(id, (recipe) => ({ saved: !recipe.saved }))
}

export function reportRecipe(id: string) {
  change(id, () => ({ reported: true }))
}

/** One more owner made their own from it. */
export function noteRecipeReference(id: string) {
  change(id, (recipe) => ({ references: recipe.references + 1 }))
}

let nextRecipe = 1

/** Publishes a 공개본 and answers with its id. */
export function publishRecipe(
  recipe: Pick<Recipe, 'kind' | 'name' | 'category'> & {
    style?: RecipeStyle
    memo?: MemoLine[]
  },
): string {
  const id = `recipe-mine-${Date.now().toString(36)}-${nextRecipe++}`
  update((current) => ({
    recipes: [
      {
        ...recipe,
        id,
        references: 0,
        publishedAt: new Date().toISOString(),
        saved: false,
        reported: false,
        mine: true,
      },
      ...current.recipes,
    ],
  }))
  return id
}
