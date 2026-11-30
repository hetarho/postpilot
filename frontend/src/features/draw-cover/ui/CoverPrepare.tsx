import { useEffect, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Plus, X } from 'lucide-react'
import {
  COVER_COLORS,
  COVER_COLOR_MAX,
  COVER_COLOR_MIN,
  COVER_DRAWINGS,
  PaintDot,
  saveCoverSession,
  sessionFromStyle,
  useCoverSession,
  useCoverStyles,
  type CoverColor,
  type CoverSession,
  type CoverStyle,
} from '@/entities/cover'
import { CreditApproval } from '@/entities/plan'
import {
  Button,
  ChipToggle,
  FieldLabel,
  Notice,
  SegmentedControl,
  TextField,
  Typography,
  buttonStyles,
  cardStyles,
} from '@/shared/ui'
import { realThingRequested } from '../model/guard'
import { useCoverBalance } from '../model/useCoverBalance'
import { draftCeiling, useCoverRun } from '../model/useCoverRun'

/** 3-1 표지 준비: the 가제 the cover will carry, a style of the owner's (or the drawing and colours
 *  set here), what to draw in words, the model and the four drafts' ceiling against the balance.
 *  Nothing is drawn until 초안 4장 그리기 is pressed, and a request naming a real product, shop or
 *  person is refused before it is. A 협찬 post always says this way may not fit its guide, with the
 *  way out beside it. */
export function CoverPrepare({
  slug,
  title,
  sponsored,
  preferredStyleId,
  newStyleHref,
  modelChoice,
  onDrawn,
  onSkip,
}: {
  slug: string
  title: string
  sponsored: boolean
  /** A style just made from here, to start on. */
  preferredStyleId?: string
  newStyleHref: { to: string; search?: Record<string, string> }
  /** The shared model row bound to 표지 그리기 (`StageModelRow` with the cover's source), drawn
   *  by the page that composes both. */
  modelChoice: ReactNode
  onDrawn: () => void
  onSkip: () => void
}) {
  const { t } = useTranslation('covers')
  const styles = useCoverStyles()
  const stored = useCoverSession(slug)
  const preferred = styles.find((style) => style.id === preferredStyleId)
  const session = stored ?? sessionFromStyle(slug, preferred ?? styles[0])
  const change = (patch: Partial<CoverSession>) => saveCoverSession({ ...session, ...patch })
  const applyStyle = (style: CoverStyle) =>
    change({
      styleId: style.id,
      drawing: style.drawing,
      colors: style.colors,
      texture: style.texture,
      textSpot: style.textSpot,
      ratio: style.ratio,
    })
  // A style made from 새 스타일 comes back named in the address: start on it once.
  useEffect(() => {
    if (preferred && stored && stored.styleId !== preferred.id)
      saveCoverSession({
        ...stored,
        styleId: preferred.id,
        drawing: preferred.drawing,
        colors: preferred.colors,
        texture: preferred.texture,
        textSpot: preferred.textSpot,
        ratio: preferred.ratio,
      })
    // Only when the named style changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferred?.id])

  const balance = useCoverBalance()
  const run = useCoverRun(slug)
  const ceiling = draftCeiling(run.modelId)
  const refused = realThingRequested(session.subject)
  const [palette, setPalette] = useState(false)
  const subjectId = useId()
  const colorsId = useId()
  const stylesId = useId()

  const toggleColor = (color: CoverColor) => {
    const has = session.colors.includes(color)
    if (has && session.colors.length > COVER_COLOR_MIN)
      change({ colors: session.colors.filter((value) => value !== color), styleId: undefined })
    if (!has && session.colors.length < COVER_COLOR_MAX) {
      change({ colors: [...session.colors, color], styleId: undefined })
      if (session.colors.length + 1 >= COVER_COLOR_MAX) setPalette(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex items-baseline gap-3">
        <Typography variant="label" as="h2" className="shrink-0">
          {t('draw.prepare.workingTitle')}
        </Typography>
        {title.trim() ? (
          <Typography variant="fieldTitle" as="p" className="min-w-0 break-words">
            {title}
          </Typography>
        ) : (
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('draw.prepare.noTitle')}
          </Typography>
        )}
      </section>

      <section aria-labelledby={stylesId} className="flex flex-col gap-2">
        <Typography variant="label" as="h2" id={stylesId}>
          {t('draw.prepare.styles')}
        </Typography>
        <div className="flex flex-wrap gap-2">
          {styles.map((style) => (
            <ChipToggle
              key={style.id}
              pressed={session.styleId === style.id}
              onClick={() => applyStyle(style)}
            >
              {style.name}
            </ChipToggle>
          ))}
          <Link
            {...newStyleHref}
            className={buttonStyles({ variant: 'ghost', size: 'compact', className: 'gap-1' })}
          >
            <Plus aria-hidden="true" className="size-4" />
            {t('draw.prepare.newStyle')}
          </Link>
        </div>
        {styles.length === 0 && (
          <Typography variant="meta" as="p">
            {t('draw.prepare.noStyles')}
          </Typography>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <Typography variant="label" as="h2">
          {t('draw.prepare.drawingStyle')}
        </Typography>
        <SegmentedControl
          value={session.drawing}
          options={COVER_DRAWINGS.map((value) => ({
            value,
            label: t(`cover.drawing.${value}`),
          }))}
          onChange={(drawing) => change({ drawing, styleId: undefined })}
          ariaLabel={t('draw.prepare.drawingStyle')}
        />
      </section>

      <section aria-labelledby={colorsId} className="flex flex-col gap-2">
        <Typography variant="label" as="h2" id={colorsId}>
          {t('draw.prepare.colors')}
        </Typography>
        <div className="flex flex-wrap items-center gap-2">
          {session.colors.map((color) => (
            <ChipToggle
              key={color}
              pressed
              className="gap-2"
              aria-label={t('draw.prepare.removeColor', { color: t(`cover.colors.${color}`) })}
              disabled={session.colors.length <= COVER_COLOR_MIN}
              onClick={() => toggleColor(color)}
            >
              <PaintDot color={color} />
              {t(`cover.colors.${color}`)}
              {session.colors.length > COVER_COLOR_MIN && (
                <X aria-hidden="true" className="size-3.5" />
              )}
            </ChipToggle>
          ))}
          {session.colors.length < COVER_COLOR_MAX && (
            <Button
              variant="secondary"
              size="icon"
              aria-expanded={palette}
              aria-label={palette ? t('draw.prepare.closePalette') : t('draw.prepare.addColor')}
              onClick={() => setPalette(!palette)}
            >
              {palette ? (
                <X aria-hidden="true" className="size-4" />
              ) : (
                <Plus aria-hidden="true" className="size-4" />
              )}
            </Button>
          )}
        </div>
        {palette && (
          <div className="flex flex-wrap gap-2">
            {COVER_COLORS.filter((color) => !session.colors.includes(color)).map((color) => (
              <ChipToggle
                key={color}
                pressed={false}
                className="gap-2"
                onClick={() => toggleColor(color)}
              >
                <PaintDot color={color} />
                {t(`cover.colors.${color}`)}
              </ChipToggle>
            ))}
          </div>
        )}
        <Typography variant="meta" as="p">
          {t('draw.prepare.colorLimit')}
        </Typography>
      </section>

      <section className="flex flex-col gap-1">
        <FieldLabel htmlFor={subjectId}>{t('draw.prepare.subject')}</FieldLabel>
        <TextField
          id={subjectId}
          value={session.subject}
          placeholder={t('draw.prepare.subjectPlaceholder')}
          aria-invalid={!!refused}
          aria-describedby={`${subjectId}-help`}
          onChange={(event) => change({ subject: event.target.value })}
        />
        <Typography
          variant="meta"
          as="p"
          id={`${subjectId}-help`}
          className={refused ? 'text-field-error' : undefined}
          role={refused ? 'alert' : undefined}
        >
          {refused
            ? t('draw.prepare.realThingRefused', { word: refused })
            : t('draw.prepare.noRealThings')}
        </Typography>
      </section>

      {sponsored && (
        <Notice tone="warning">
          <span>{t('draw.prepare.sponsored')}</span>
          <Button variant="ghost" size="compact" onClick={onSkip}>
            {t('draw.prepare.withoutCover')}
          </Button>
        </Notice>
      )}

      <div className={cardStyles({ padding: 'none', className: 'overflow-hidden shadow-sm' })}>
        {modelChoice}
      </div>

      <CreditApproval
        ceiling={ceiling}
        balance={balance}
        run={t('draw.prepare.run')}
        approveLabel={run.running === 'drafts' ? t('draw.prepare.running') : t('draw.prepare.draw')}
        approveDisabled={!!refused || !title.trim()}
        pending={run.running === 'drafts'}
        onApprove={() => run.drawDrafts(session, undefined, onDrawn)}
      />
      <Button variant="ghost" className="self-center" onClick={onSkip}>
        {t('draw.prepare.skip')}
      </Button>
    </div>
  )
}
