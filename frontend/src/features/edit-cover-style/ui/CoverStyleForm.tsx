import { useId, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Lock, X } from 'lucide-react'
import {
  BADGE_SPOTS,
  COVER_COLORS,
  COVER_COLOR_MAX,
  COVER_COLOR_MIN,
  COVER_DRAWINGS,
  COVER_FONTS,
  COVER_RATIOS,
  COVER_TEXTURES,
  CoverArtImage,
  CoverPreview,
  FIXED_AVOID,
  PaintDot,
  TEXT_SPOTS,
  coverRatioKey,
  saveCoverStyle,
  useAllCovers,
  type CoverColor,
  type CoverStyle,
} from '@/entities/cover'
import { noteRecipeReference, type Recipe } from '@/entities/recipe'
import { useTemplates } from '@/entities/template'
import {
  Badge,
  Button,
  ChipToggle,
  FieldLabel,
  Listbox,
  Notice,
  SegmentedControl,
  SurfaceButton,
  TextField,
  Typography,
} from '@/shared/ui'
import { exampleArt, newStyleDraft, sameArt, SAMPLE_MAX, type StyleDraft } from '../model/draft'

/** The style's settings — 스타일 편집, and a new style, plain or filled from a shared 만드는 법.
 *  Everything a style holds is here, each as the app's own control: the drawing, two or three
 *  paints, the texture, the mood in a line, the empty space for the letters, their face, where the
 *  'AI로 만든 그림' mark goes, the ratio, up to three of the owner's own drawings as examples, what
 *  is never drawn, and the template whose new posts start on it. An example drawn from the
 *  settings (no AI behind it) shows what they mean as they change. */
export function CoverStyleForm({
  ownerId,
  style,
  recipe,
  onSaved,
}: {
  ownerId: string
  style?: CoverStyle
  /** The shared 만드는 법 a new style is made from. */
  recipe?: Recipe
  onSaved: (id: string) => void
}) {
  const { t } = useTranslation('covers')
  const [draft, setDraft] = useState<StyleDraft>(() => style ?? newStyleDraft(recipe))
  const [avoidWord, setAvoidWord] = useState('')
  const [showRequired, setShowRequired] = useState(false)
  const change = (patch: Partial<StyleDraft>) => setDraft((current) => ({ ...current, ...patch }))
  const covers = useAllCovers()
  const { templates } = useTemplates(ownerId)
  // The owner's own drawings made with this style: the examples it already shows, then every
  // cover drawn with it.
  const drawings = useMemo(() => {
    const made = Object.values(covers)
      .filter((cover) => style && cover.styleId === style.id)
      .map((cover) => cover.art)
    return [...(style?.samples ?? []), ...made].filter(
      (art, index, all) => all.findIndex((other) => sameArt(other, art)) === index,
    )
  }, [covers, style])
  const ids = { name: useId(), mood: useId(), avoid: useId(), template: useId() }

  const toggleColor = (color: CoverColor) => {
    const has = draft.colors.includes(color)
    if (has && draft.colors.length > COVER_COLOR_MIN)
      change({ colors: draft.colors.filter((value) => value !== color) })
    if (!has && draft.colors.length < COVER_COLOR_MAX) change({ colors: [...draft.colors, color] })
  }
  const toggleSample = (index: number) => {
    const art = drawings[index]!
    const has = draft.samples.some((sample) => sameArt(sample, art))
    if (has) change({ samples: draft.samples.filter((sample) => !sameArt(sample, art)) })
    else if (draft.samples.length < SAMPLE_MAX) change({ samples: [...draft.samples, art] })
  }
  const addAvoid = () => {
    const word = avoidWord.trim()
    if (word && !draft.avoid.includes(word)) change({ avoid: [...draft.avoid, word] })
    setAvoidWord('')
  }
  const save = () => {
    if (!draft.name.trim()) {
      setShowRequired(true)
      document.getElementById(ids.name)?.focus()
      return
    }
    const id = saveCoverStyle({ ...draft, name: draft.name.trim() })
    if (!style && recipe) noteRecipeReference(recipe.id)
    onSaved(id)
  }

  return (
    <div className="flex flex-col gap-6">
      <figure className="flex flex-col gap-2">
        <CoverPreview
          art={exampleArt(draft)}
          text={{
            value: draft.name.trim() || t('styleForm.previewTitle'),
            font: draft.font,
            size: 0,
            x: 0,
            y: 0,
          }}
          badgeSpot={draft.badgeSpot}
          className="w-full max-w-md"
        />
        <Typography variant="meta" as="figcaption">
          {t('styleForm.preview')}
        </Typography>
      </figure>

      {recipe && !style && (
        <Notice tone="info">{t('styleForm.fromRecipe', { name: recipe.name })}</Notice>
      )}

      <div className="flex flex-col gap-1">
        <FieldLabel htmlFor={ids.name}>{t('styleForm.name')}</FieldLabel>
        <TextField
          id={ids.name}
          value={draft.name}
          placeholder={t('styleForm.namePlaceholder')}
          aria-invalid={showRequired && !draft.name.trim()}
          onChange={(event) => change({ name: event.target.value })}
        />
        {showRequired && !draft.name.trim() && (
          <Typography variant="meta" as="p" role="alert" className="text-field-error">
            {t('styleForm.nameRequired')}
          </Typography>
        )}
      </div>

      <Field label={t('styleForm.drawing')}>
        <SegmentedControl
          value={draft.drawing}
          options={COVER_DRAWINGS.map((value) => ({ value, label: t(`cover.drawing.${value}`) }))}
          onChange={(drawing) => change({ drawing })}
          ariaLabel={t('styleForm.drawing')}
        />
      </Field>

      <Field label={t('styleForm.colors')}>
        <div className="flex flex-wrap gap-2">
          {COVER_COLORS.map((color) => {
            const pressed = draft.colors.includes(color)
            return (
              <ChipToggle
                key={color}
                pressed={pressed}
                className="gap-2"
                disabled={
                  (pressed && draft.colors.length <= COVER_COLOR_MIN) ||
                  (!pressed && draft.colors.length >= COVER_COLOR_MAX)
                }
                onClick={() => toggleColor(color)}
              >
                <PaintDot color={color} />
                {t(`cover.colors.${color}`)}
              </ChipToggle>
            )
          })}
        </div>
      </Field>

      <Field label={t('styleForm.texture')}>
        <SegmentedControl
          value={draft.texture}
          options={COVER_TEXTURES.map((value) => ({ value, label: t(`cover.texture.${value}`) }))}
          onChange={(texture) => change({ texture })}
          ariaLabel={t('styleForm.texture')}
        />
      </Field>

      <div className="flex flex-col gap-1">
        <FieldLabel htmlFor={ids.mood}>{t('styleForm.mood')}</FieldLabel>
        <TextField
          id={ids.mood}
          value={draft.mood}
          placeholder={t('styleForm.moodPlaceholder')}
          onChange={(event) => change({ mood: event.target.value })}
        />
      </div>

      <Field label={t('styleForm.textSpot')}>
        <SegmentedControl
          value={draft.textSpot}
          options={TEXT_SPOTS.map((value) => ({ value, label: t(`cover.textSpot.${value}`) }))}
          onChange={(textSpot) => change({ textSpot })}
          ariaLabel={t('styleForm.textSpot')}
        />
      </Field>

      <Field label={t('styleForm.font')}>
        <SegmentedControl
          value={draft.font}
          options={COVER_FONTS.map((value) => ({ value, label: t(`cover.font.${value}`) }))}
          onChange={(font) => change({ font })}
          ariaLabel={t('styleForm.font')}
        />
      </Field>

      <Field label={t('styleForm.badgeSpot')}>
        <SegmentedControl
          value={draft.badgeSpot}
          size="compact"
          options={BADGE_SPOTS.map((value) => ({ value, label: t(`cover.badgeSpot.${value}`) }))}
          onChange={(badgeSpot) => change({ badgeSpot })}
          ariaLabel={t('styleForm.badgeSpot')}
        />
      </Field>

      <Field label={t('styleForm.ratio')}>
        <SegmentedControl
          value={draft.ratio}
          options={COVER_RATIOS.map((value) => ({
            value,
            label: t(`cover.ratio.${coverRatioKey(value)}`),
          }))}
          onChange={(ratio) => change({ ratio })}
          ariaLabel={t('styleForm.ratio')}
        />
      </Field>

      <Field label={t('styleForm.samples')} help={t('styleForm.samplesHelp')}>
        {drawings.length === 0 ? (
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('styleForm.samplesEmpty')}
          </Typography>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {drawings.map((art, index) => {
              const pressed = draft.samples.some((sample) => sameArt(sample, art))
              return (
                <li key={`${art.seed}-${index}`}>
                  <SurfaceButton
                    presentation="content"
                    padding="none"
                    aria-pressed={pressed}
                    aria-label={t('styleForm.sample', { number: index + 1 })}
                    disabled={!pressed && draft.samples.length >= SAMPLE_MAX}
                    onClick={() => toggleSample(index)}
                    className="aria-pressed:ring-stroke-accent relative block w-full rounded-lg p-0.5 transition-shadow aria-pressed:ring-2"
                  >
                    <CoverArtImage art={art} />
                    {pressed && (
                      <span className="bg-badge-done-bg text-badge-done-fg absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full">
                        <Check aria-hidden="true" className="size-3.5" />
                      </span>
                    )}
                  </SurfaceButton>
                </li>
              )
            })}
          </ul>
        )}
      </Field>

      <Field label={t('styleForm.avoid')} help={t('styleForm.avoidHelp')}>
        <div className="flex flex-wrap gap-2">
          {FIXED_AVOID.map((key) => (
            <Badge key={key} tone="neutral" className="gap-1.5">
              <Lock aria-hidden="true" className="size-3.5" />
              {t(`cover.avoid.${key}`)}
            </Badge>
          ))}
          {draft.avoid.map((word) => (
            <ChipToggle
              key={word}
              pressed
              className="gap-1.5"
              aria-label={t('styleForm.avoidRemove', { word })}
              onClick={() => change({ avoid: draft.avoid.filter((value) => value !== word) })}
            >
              {word}
              <X aria-hidden="true" className="size-3.5" />
            </ChipToggle>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            addAvoid()
          }}
        >
          <TextField
            id={ids.avoid}
            aria-label={t('styleForm.avoid')}
            value={avoidWord}
            placeholder={t('styleForm.avoidPlaceholder')}
            onChange={(event) => setAvoidWord(event.target.value)}
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant="secondary" disabled={!avoidWord.trim()}>
            {t('styleForm.avoidAdd')}
          </Button>
        </form>
      </Field>

      <div className="flex flex-col gap-1">
        <FieldLabel id={ids.template}>{t('styleForm.template')}</FieldLabel>
        <Listbox
          value={draft.templateId}
          aria-labelledby={ids.template}
          options={[
            { value: '', label: t('styleForm.noTemplate') },
            ...templates.map((template) => ({ value: template.id, label: template.name })),
          ]}
          onChange={(templateId) => change({ templateId })}
        />
        <Typography variant="meta" as="p">
          {t('styleForm.templateHelp')}
        </Typography>
      </div>

      <Button variant="cta" size="hero" className="w-full" onClick={save}>
        {t('styleForm.save')}
      </Button>
    </div>
  )
}

function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <Typography variant="label" as="h2">
        {label}
      </Typography>
      {help && (
        <Typography variant="meta" as="p" className="-mt-1">
          {help}
        </Typography>
      )}
      {children}
    </section>
  )
}
