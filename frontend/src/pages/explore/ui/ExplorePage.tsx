import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronRight, LayoutList } from 'lucide-react'
import { CoverArtImage } from '@/entities/cover'
import {
  RECIPE_CATEGORIES,
  RECIPE_KINDS,
  useRecipeWords,
  useRecipes,
  type Recipe,
} from '@/entities/recipe'
import {
  Badge,
  ChipToggle,
  ListEmptyState,
  SegmentedControl,
  Typography,
  buttonStyles,
  pageStyles,
  typographyStyles,
} from '@/shared/ui'
import type { exploreSearchSchema } from '../model/search'

/** Guide: 둘러보기 — the fifth tab, where creators share HOW they make a cover style or a post
 *  template, free. It opens on the tab's large title and one line, then what the recipes are for
 *  (표지 스타일 · 글 템플릿), a category row and the order; the recipes are rows split by thin
 *  lines, not cards — a style's row leads with one of its example drawings. Everything is in the
 *  address, so a filtered list can be returned to and shared. */
export function ExplorePage() {
  const { t } = useTranslation('covers')
  const words = useRecipeWords()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as ReturnType<typeof exploreSearchSchema>
  const kind = search.kind ?? 'style'
  const sort = search.sort ?? 'latest'
  const recipes = useRecipes({ kind, category: search.category, sort, empty: search.empty })
  const go = (patch: Partial<ReturnType<typeof exploreSearchSchema>>) =>
    void navigate({ to: '/explore', search: { ...search, ...patch }, replace: true })
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-2 sm:pt-6' })}>
      <header className="flex flex-col gap-1">
        <Typography variant="largeTitle" as="h1">
          {t('explore.title')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('explore.lead')}
        </Typography>
      </header>
      <div className="mt-5 flex max-w-3xl flex-col gap-3">
        <SegmentedControl
          value={kind}
          options={RECIPE_KINDS.map((value) => ({ value, label: t(`recipe.kind.${value}`) }))}
          onChange={(value) => go({ kind: value })}
          ariaLabel={t('explore.kindAria')}
        />
        <div
          role="group"
          aria-label={t('explore.categoryAria')}
          className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:px-0"
        >
          <ChipToggle pressed={!search.category} onClick={() => go({ category: undefined })}>
            {t('recipe.category.all')}
          </ChipToggle>
          {RECIPE_CATEGORIES.map((category) => (
            <ChipToggle
              key={category}
              pressed={search.category === category}
              onClick={() => go({ category })}
            >
              {words.category(category)}
            </ChipToggle>
          ))}
        </div>
        <SegmentedControl
          value={sort}
          size="compact"
          options={(['latest', 'referenced'] as const).map((value) => ({
            value,
            label: t(`explore.sort.${value}`),
          }))}
          onChange={(value) => go({ sort: value })}
          ariaLabel={t('explore.sortAria')}
          className="self-start"
        />
      </div>

      <div className="mt-6 max-w-3xl">
        {recipes.length === 0 ? (
          <ListEmptyState>
            <span className="flex flex-col items-center gap-4">
              <span>{t('explore.empty')}</span>
              <Link
                to={kind === 'style' ? '/thumbnails' : '/templates'}
                className={buttonStyles({ variant: 'secondary' })}
              >
                {t('explore.share')}
              </Link>
            </span>
          </ListEmptyState>
        ) : (
          <ul
            aria-label={t('explore.list')}
            className="divide-divider border-divider divide-y border-y"
          >
            {recipes.map((recipe) => (
              <RecipeRow key={recipe.id} recipe={recipe} />
            ))}
          </ul>
        )}
        <Typography variant="meta" as="p" className="mt-4">
          {t('explore.note')}
        </Typography>
      </div>
    </main>
  )
}

function RecipeRow({ recipe }: { recipe: Recipe }) {
  const { t } = useTranslation('covers')
  const words = useRecipeWords()
  const sample = recipe.style?.samples[0]
  return (
    <li>
      <Link
        to="/explore/$recipeId"
        params={{ recipeId: recipe.id }}
        className="hover:bg-row-bg-hover active:bg-row-bg-active flex min-h-20 items-center gap-3 px-1 py-3 transition-colors"
      >
        {sample ? (
          <CoverArtImage art={sample} className="w-24 shrink-0 sm:w-28" />
        ) : (
          <span
            aria-hidden="true"
            className="bg-badge-accent-bg text-badge-accent-fg flex size-14 shrink-0 items-center justify-center rounded-lg"
          >
            <LayoutList className="size-6" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={typographyStyles({
              variant: 'label',
              className: 'text-content-primary truncate',
            })}
          >
            {recipe.name}
          </span>
          <span className={typographyStyles({ variant: 'meta' })}>
            {words.references(recipe)} · {words.age(recipe)} · {words.category(recipe.category)}
            {recipe.memo && ` · ${t('explore.memoLines', { count: recipe.memo.length })}`}
          </span>
          {(recipe.saved || recipe.mine) && (
            <span className="mt-1 flex gap-1.5">
              {recipe.saved && <Badge tone="accent">{t('explore.savedBadge')}</Badge>}
              {recipe.mine && <Badge tone="neutral">{t('explore.mineBadge')}</Badge>}
            </span>
          )}
        </span>
        <ChevronRight aria-hidden="true" className="text-content-tertiary size-4 shrink-0" />
      </Link>
    </li>
  )
}
