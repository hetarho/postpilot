import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import { Compass, Plus } from 'lucide-react'
import {
  CoverArtImage,
  CoverPreview,
  useAllCovers,
  useCoverStyles,
  type CoverStyle,
} from '@/entities/cover'
import { useRecipe, useRecipeWords, useSavedRecipes } from '@/entities/recipe'
import { KitScreenHeader } from '@/widgets/writing-kit'
import {
  TemplateDirectoryEmpty,
  TemplateTile,
  TemplateTileGrid,
} from '@/widgets/template-directory'
import {
  ListGroup,
  Notice,
  Typography,
  buttonStyles,
  listRowStyles,
  pageStyles,
  typographyStyles,
} from '@/shared/ui'
import type { thumbnailsSearchSchema } from '../model/search'

/** Guide: 홈 > 썸네일 — the owner's cover styles, each shown AS what it draws: a picture drawn from
 *  its settings with its name over it, on the same tiles 템플릿 draws its shapes on. A tile opens
 *  the style; a new one is made from nothing or from a shared 만드는 법 in 둘러보기. The covers
 *  drawn lately and the recipes put aside to try wait under it. */
export function ThumbnailsPage() {
  const { t } = useTranslation('covers')
  const search = useSearch({ strict: false }) as ReturnType<typeof thumbnailsSearchSchema>
  const all = useCoverStyles()
  const styles = search.empty ? [] : all
  const covers = useAllCovers()
  const saved = useSavedRecipes()
  const words = useRecipeWords()
  const recent = Object.values(covers)
    .sort((a, b) => b.madeAt.localeCompare(a.madeAt))
    .slice(0, 4)
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader
        kit="thumbnail"
        title={t('thumbnails.title')}
        statement={t('thumbnails.statement')}
        actions={
          <>
            <Link to="/thumbnails/new" className={buttonStyles({ variant: 'cta' })}>
              <Plus aria-hidden="true" className="size-4" />
              {t('thumbnails.newStyle')}
            </Link>
            <Link
              to="/explore"
              search={{ kind: 'style' }}
              className={buttonStyles({ variant: 'secondary' })}
            >
              <Compass aria-hidden="true" className="size-4" />
              {t('thumbnails.explore')}
            </Link>
          </>
        }
      />
      {search.saved && (
        <Notice tone="success" role="status" className="mt-6">
          {t('thumbnails.savedNotice')}
        </Notice>
      )}

      {styles.length === 0 ? (
        <TemplateDirectoryEmpty
          title={t('thumbnails.emptyTitle')}
          body={t('thumbnails.emptyBody')}
        />
      ) : (
        <TemplateTileGrid label={t('thumbnails.styles')}>
          {styles.map((style) => (
            <StyleTile
              key={style.id}
              style={style}
              covers={Object.values(covers).filter((cover) => cover.styleId === style.id).length}
            />
          ))}
        </TemplateTileGrid>
      )}

      {!search.empty && recent.length > 0 && (
        <section aria-labelledby="recent-covers" className="mt-10">
          <Typography variant="eyebrow" as="h2" id="recent-covers">
            {t('thumbnails.recent')}
          </Typography>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {recent.map((cover) => (
              <li key={cover.slug}>
                <Link
                  to="/posts/$slug/cover"
                  params={{ slug: cover.slug }}
                  search={{ step: 'finish' }}
                  className="block rounded-lg"
                >
                  <CoverPreview art={cover.art} text={cover.text} badgeSpot={cover.badgeSpot} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!search.empty && saved.length > 0 && (
        <ListGroup heading={t('thumbnails.saved')} className="mt-10 max-w-xl">
          {saved.map((recipe) => (
            <li key={recipe.id}>
              <Link
                to="/explore/$recipeId"
                params={{ recipeId: recipe.id }}
                className={listRowStyles()}
              >
                {recipe.style?.samples[0] && (
                  <CoverArtImage art={recipe.style.samples[0]} className="w-14 shrink-0" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={typographyStyles({
                      variant: 'label',
                      className: 'text-content-primary truncate',
                    })}
                  >
                    {recipe.name}
                  </span>
                  <Typography variant="meta" as="span">
                    {words.references(recipe)} · {words.category(recipe.category)}
                  </Typography>
                </span>
              </Link>
            </li>
          ))}
        </ListGroup>
      )}
    </main>
  )
}

/** One style on the shared tile: what it draws, its name over it, its mood, how many covers it
 *  drew, and the 만드는 법 it was made from. */
function StyleTile({ style, covers }: { style: CoverStyle; covers: number }) {
  const { t } = useTranslation('covers')
  const recipe = useRecipe(style.recipeId ?? '')
  const art = style.samples[0] ?? {
    drawing: style.drawing,
    colors: style.colors,
    texture: style.texture,
    textSpot: style.textSpot,
    ratio: style.ratio,
    seed: 424242,
    simple: false,
  }
  return (
    <TemplateTile
      link={(props) => <Link to="/thumbnails/$styleId" params={{ styleId: style.id }} {...props} />}
      miniature={
        <CoverPreview
          art={art}
          text={{ value: style.name, font: style.font, size: 0, x: 0, y: 0 }}
          badgeSpot={style.badgeSpot}
          className="duration-slow ease-emphasized mx-auto max-h-44 w-auto max-w-full transition-transform group-hover:-translate-y-1"
        />
      }
      name={style.name}
      description={style.mood || undefined}
      count={t('thumbnails.covers', { count: covers })}
      workState={recipe ? t('thumbnails.fromRecipe', { name: recipe.name }) : undefined}
    />
  )
}
