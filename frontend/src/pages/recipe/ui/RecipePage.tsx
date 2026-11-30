import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearch } from '@tanstack/react-router'
import { Bookmark, BookmarkCheck, Flag } from 'lucide-react'
import { CoverArtImage, PaintDot, coverRatioKey } from '@/entities/cover'
import {
  reportRecipe,
  toggleSavedRecipe,
  useRecipe,
  useRecipeWords,
  type Recipe,
} from '@/entities/recipe'
import {
  Button,
  Notice,
  PageFrame,
  RadioGroup,
  Sheet,
  TitleRow,
  Typography,
  buttonStyles,
  cardStyles,
} from '@/shared/ui'
import type { recipeSearchSchema } from '../model/search'

const REPORT_REASONS = ['realThing', 'name', 'personal', 'other'] as const
type ReportReason = (typeof REPORT_REASONS)[number]

/** `/explore/$recipeId` — 3-5: one shared 만드는 법. A style shows its 그림 보기 and its way of
 *  drawing, and says plainly that no picture comes with it; a template shows its 구성 메모 with
 *  the fixed phrases blank. 담아 두기 and 신고 sit beside it, and the one action makes the owner's
 *  OWN from it — a style filled with this recipe, or the template conversation with the memo as its
 *  reference. Nothing is copied and nothing costs. */
export function RecipePage() {
  const { t } = useTranslation('covers')
  const words = useRecipeWords()
  const { recipeId = '' } = useParams({ strict: false }) as { recipeId?: string }
  const search = useSearch({ strict: false }) as ReturnType<typeof recipeSearchSchema>
  const recipe = useRecipe(recipeId)
  const [reporting, setReporting] = useState(false)
  if (!recipe)
    return (
      <PageFrame width="prose">
        <Notice tone="danger" role="alert">
          {t('recipeScreen.notFound')}
        </Notice>
      </PageFrame>
    )
  return (
    <PageFrame width="prose" className="pb-16">
      <TitleRow>
        <Typography variant="largeTitle" as="h1" className="break-words">
          {recipe.name}
        </Typography>
      </TitleRow>
      <Typography variant="body" as="p" className="text-content-secondary mt-2">
        {t('recipeScreen.meta', {
          references: words.references(recipe),
          age: words.age(recipe),
          price: t('recipe.free'),
        })}{' '}
        · {words.category(recipe.category)}
      </Typography>
      {search.published && (
        <Notice tone="success" role="status" className="mt-4">
          {t('recipeScreen.published')}
        </Notice>
      )}
      {recipe.reported && (
        <Notice tone="info" role="status" className="mt-4">
          {t('recipeScreen.reported')}
        </Notice>
      )}

      {recipe.style ? <StyleRecipe recipe={recipe} /> : <TemplateRecipe recipe={recipe} />}

      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          aria-pressed={recipe.saved}
          onClick={() => toggleSavedRecipe(recipe.id)}
        >
          {recipe.saved ? (
            <BookmarkCheck aria-hidden="true" className="size-4" />
          ) : (
            <Bookmark aria-hidden="true" className="size-4" />
          )}
          {recipe.saved ? t('recipeScreen.saved') : t('recipeScreen.save')}
        </Button>
        {!recipe.mine && (
          <Button variant="ghost" disabled={recipe.reported} onClick={() => setReporting(true)}>
            <Flag aria-hidden="true" className="size-4" />
            {t('recipeScreen.report')}
          </Button>
        )}
      </div>

      {recipe.style ? (
        <Link
          to="/thumbnails/new"
          search={{ recipe: recipe.id }}
          className={buttonStyles({ variant: 'cta', size: 'hero', className: 'mt-6 w-full' })}
        >
          {t('recipeScreen.makeStyle')}
        </Link>
      ) : (
        <Link
          to="/templates/new"
          search={{ recipe: recipe.id }}
          className={buttonStyles({ variant: 'cta', size: 'hero', className: 'mt-6 w-full' })}
        >
          {t('recipeScreen.makeTemplate')}
        </Link>
      )}
      <ReportSheet
        open={reporting}
        onClose={() => setReporting(false)}
        onReport={() => {
          reportRecipe(recipe.id)
          setReporting(false)
        }}
      />
    </PageFrame>
  )
}

function StyleRecipe({ recipe }: { recipe: Recipe }) {
  const { t } = useTranslation('covers')
  const style = recipe.style!
  return (
    <>
      <section aria-labelledby="recipe-samples" className="mt-6">
        <Typography variant="label" as="h2" id="recipe-samples" className="sr-only">
          {t('recipeScreen.samples')}
        </Typography>
        <ul className="grid grid-cols-2 gap-3">
          {style.samples.map((art, index) => (
            <li key={`${art.seed}-${index}`}>
              <CoverArtImage art={art} alt={t('recipeScreen.sample', { number: index + 1 })} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="recipe-how" className={cardStyles({ className: 'mt-6 shadow-sm' })}>
        <Typography variant="fieldTitle" as="h2" id="recipe-how">
          {t('recipeScreen.how')}
        </Typography>
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
          <Row label={t('recipeScreen.drawing')}>{t(`cover.drawing.${style.drawing}`)}</Row>
          <Row label={t('recipeScreen.colors')}>
            <span className="flex flex-wrap gap-x-3 gap-y-1">
              {style.colors.map((color) => (
                <span key={color} className="inline-flex items-center gap-1.5">
                  <PaintDot color={color} />
                  {t(`cover.colors.${color}`)}
                </span>
              ))}
            </span>
          </Row>
          <Row label={t('recipeScreen.texture')}>{t(`cover.texture.${style.texture}`)}</Row>
          <Row label={t('recipeScreen.mood')}>“{style.mood}”</Row>
          <Row label={t('recipeScreen.textSpot')}>{t(`cover.textSpot.${style.textSpot}`)}</Row>
          <Row label={t('recipeScreen.font')}>{t(`cover.font.${style.font}`)}</Row>
          <Row label={t('recipeScreen.ratio')}>
            {t(`cover.ratio.${coverRatioKey(style.ratio)}`)}
          </Row>
        </dl>
      </section>
      <Typography variant="body" as="p" className="text-content-secondary mt-4">
        {t('recipeScreen.styleNote')}
      </Typography>
    </>
  )
}

function TemplateRecipe({ recipe }: { recipe: Recipe }) {
  const { t } = useTranslation('covers')
  const words = useRecipeWords()
  return (
    <>
      <section
        aria-labelledby="recipe-memo"
        className={cardStyles({ className: 'mt-6 shadow-sm' })}
      >
        <Typography variant="fieldTitle" as="h2" id="recipe-memo">
          {t('recipeScreen.memo')}
        </Typography>
        <ol className="divide-divider mt-3 flex flex-col divide-y">
          {(recipe.memo ?? []).map((line, index) => (
            <li key={index} className="py-2">
              <Typography
                variant="body"
                as="span"
                className={line.kind === 'fixed' ? 'text-content-tertiary' : undefined}
              >
                {words.memoLine(line)}
              </Typography>
            </li>
          ))}
        </ol>
      </section>
      <Typography variant="body" as="p" className="text-content-secondary mt-4">
        {t('recipeScreen.templateNote')}
      </Typography>
    </>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <Typography variant="label" as="dt">
        {label}
      </Typography>
      <Typography variant="body" as="dd">
        {children}
      </Typography>
    </>
  )
}

function ReportSheet({
  open,
  onClose,
  onReport,
}: {
  open: boolean
  onClose: () => void
  onReport: (reason: ReportReason) => void
}) {
  const { t } = useTranslation('covers')
  const [reason, setReason] = useState<ReportReason>()
  const headingId = useId()
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('recipeScreen.reportTitle')}
        </Typography>
      }
      bodyClassName="px-5 pb-4 sm:px-6"
      footer={
        <div className="flex gap-2 px-5 pt-2 pb-5 sm:px-6">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            {t('recipeScreen.reportCancel')}
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={!reason}
            onClick={() => reason && onReport(reason)}
          >
            {t('recipeScreen.reportSend')}
          </Button>
        </div>
      }
    >
      <Typography variant="body" as="p" className="text-content-secondary mb-3">
        {t('recipeScreen.reportHelp')}
      </Typography>
      <RadioGroup
        label={t('recipeScreen.reportTitle')}
        value={reason ?? ''}
        options={REPORT_REASONS.map((value) => ({
          value,
          label: t(`recipeScreen.reportReasons.${value}`),
        }))}
        onChange={(value) => setReason(value as ReportReason)}
      />
    </Sheet>
  )
}
