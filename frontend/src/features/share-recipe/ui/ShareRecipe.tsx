import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CoverArtImage, PaintDot, type CoverStyle } from '@/entities/cover'
import {
  RECIPE_CATEGORIES,
  privacyMarks,
  publishRecipe,
  templateMemo,
  useRecipeWords,
  type MemoLine,
  type RecipeCategory,
} from '@/entities/recipe'
import type { Template } from '@/entities/template'
import {
  Button,
  Checkbox,
  ChipToggle,
  Notice,
  StepBarReason,
  TextField,
  Typography,
  cardStyles,
  typographyStyles,
} from '@/shared/ui'

/** 3-6 올리기 전 확인 for a cover style: what goes (the way of making it and the owner's chosen
 *  example drawings, without letters), what stays behind, the 공개본's own words to read and fix,
 *  the app's marks on anything shaped like an address, a phone number or a link, a category, and
 *  the owner's two confirmations. The style itself stays private; the published copy is apart
 *  from it. */
export function ShareStyleRecipe({
  style,
  onPublished,
}: {
  style: CoverStyle
  onPublished: (id: string) => void
}) {
  const { t } = useTranslation('covers')
  const [name, setName] = useState(style.name)
  const [mood, setMood] = useState(style.mood)
  return (
    <ShareReview
      goes={
        <>
          <Typography variant="body" as="p">
            {t('share.goesStyle')}
          </Typography>
          <ul
            className={typographyStyles({
              variant: 'label',
              className: 'flex flex-wrap gap-x-3 gap-y-1',
            })}
          >
            <li>{t(`cover.drawing.${style.drawing}`)}</li>
            <li className="flex items-center gap-1">
              {style.colors.map((color) => (
                <span key={color} className="inline-flex items-center gap-1">
                  <PaintDot color={color} />
                  {t(`cover.colors.${color}`)}
                </span>
              ))}
            </li>
            <li>{t(`cover.texture.${style.texture}`)}</li>
            <li>{t(`cover.textSpot.${style.textSpot}`)}</li>
          </ul>
          {style.samples.length > 0 ? (
            <>
              <Typography variant="body" as="p">
                {t('share.samples', { count: style.samples.length })}
              </Typography>
              <ul className="grid grid-cols-3 gap-2">
                {style.samples.map((art, index) => (
                  <li key={`${art.seed}-${index}`}>
                    <CoverArtImage
                      art={art}
                      alt={t('cover.sampleAlt', { name: style.name, number: index + 1 })}
                    />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Typography variant="meta" as="p">
              {t('share.noSamples')}
            </Typography>
          )}
        </>
      }
      stays={t('share.staysStyle')}
      texts={[
        { key: 'name', label: t('share.name'), value: name, onChange: setName },
        { key: 'mood', label: t('share.mood'), value: mood, onChange: setMood },
      ]}
      checks={[t('share.checkMarks'), t('share.checkNames')]}
      onPublish={(category) =>
        onPublished(
          publishRecipe({
            kind: 'style',
            name: name.trim() || style.name,
            category,
            style: {
              drawing: style.drawing,
              colors: style.colors,
              texture: style.texture,
              mood: mood.trim(),
              textSpot: style.textSpot,
              font: style.font,
              badgeSpot: style.badgeSpot,
              ratio: style.ratio,
              samples: style.samples,
            },
          }),
        )
      }
    />
  )
}

/** 3-6 for a post template: its 구성 메모 — the order, what the AI writes and what the writer is
 *  asked, with every fixed phrase left blank — read and fixed line by line before it goes. */
export function ShareTemplateRecipe({
  template,
  onPublished,
}: {
  template: Template
  onPublished: (id: string) => void
}) {
  const { t } = useTranslation('covers')
  const words = useRecipeWords()
  const [name, setName] = useState(template.name)
  const [memo, setMemo] = useState<MemoLine[]>(() => templateMemo(template.body))
  const [editing, setEditing] = useState(false)
  const lineTexts = memo.flatMap((line) =>
    line.kind === 'write' || line.kind === 'ask' ? [line.text] : [],
  )
  return (
    <ShareReview
      goes={
        <Typography variant="body" as="p">
          {t('share.goesTemplate')}
        </Typography>
      }
      stays={t('share.staysTemplate')}
      texts={[{ key: 'name', label: t('share.name'), value: name, onChange: setName }]}
      extraTexts={lineTexts}
      extra={
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <Typography variant="label" as="h3">
              {t('share.memo')}
            </Typography>
            <Button variant="ghost" size="compact" onClick={() => setEditing(!editing)}>
              {editing ? t('share.done') : t('share.edit')}
            </Button>
          </div>
          <ol className="divide-divider flex flex-col divide-y">
            {memo.map((line, index) => (
              <li key={index} className="py-2">
                {editing && (line.kind === 'write' || line.kind === 'ask') ? (
                  <TextField
                    aria-label={words.memoLine(line)}
                    value={line.text}
                    onChange={(event) =>
                      setMemo(
                        memo.map((current, at) =>
                          at === index && (current.kind === 'write' || current.kind === 'ask')
                            ? { ...current, text: event.target.value }
                            : current,
                        ),
                      )
                    }
                  />
                ) : (
                  <Typography
                    variant="body"
                    as="span"
                    className={line.kind === 'fixed' ? 'text-content-tertiary' : undefined}
                  >
                    {words.memoLine(line)}
                  </Typography>
                )}
              </li>
            ))}
          </ol>
        </div>
      }
      checks={[t('share.checkMemo'), t('share.checkNames')]}
      onPublish={(category) =>
        onPublished(
          publishRecipe({ kind: 'template', name: name.trim() || template.name, category, memo }),
        )
      }
    />
  )
}

interface ShareText {
  key: string
  label: string
  value: string
  onChange: (value: string) => void
}

function ShareReview({
  goes,
  stays,
  texts,
  extra,
  extraTexts = [],
  checks,
  onPublish,
}: {
  goes: ReactNode
  stays: string
  texts: ShareText[]
  extra?: ReactNode
  /** More of the 공개본's text the app reads for marks. */
  extraTexts?: readonly string[]
  checks: [string, string]
  onPublish: (category: RecipeCategory) => void
}) {
  const { t } = useTranslation('covers')
  const words = useRecipeWords()
  const [category, setCategory] = useState<RecipeCategory>()
  const [ticked, setTicked] = useState([false, false])
  const [editing, setEditing] = useState<string>()
  const reasonId = useId()
  const categoryId = useId()
  const marks = privacyMarks(...texts.map((text) => text.value), ...extraTexts)
  const ready = !!category && ticked.every(Boolean) && marks.length === 0
  return (
    <div className="flex flex-col gap-6">
      <section className={cardStyles({ className: 'flex flex-col gap-3 shadow-sm' })}>
        <Typography variant="fieldTitle" as="h2">
          {t('share.goes')}
        </Typography>
        {goes}
      </section>
      <section className="flex flex-col gap-1 px-1">
        <Typography variant="label" as="h2">
          {t('share.stays')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {stays}
        </Typography>
      </section>

      <section className="flex flex-col gap-3">
        <Typography variant="fieldTitle" as="h2">
          {t('share.read')}
        </Typography>
        {texts.map((text) => (
          <div key={text.key} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <Typography variant="label" as="h3">
                {text.label}
              </Typography>
              <Button
                variant="ghost"
                size="compact"
                onClick={() => setEditing(editing === text.key ? undefined : text.key)}
              >
                {editing === text.key ? t('share.done') : t('share.edit')}
              </Button>
            </div>
            {editing === text.key ? (
              <TextField
                aria-label={text.label}
                value={text.value}
                autoFocus
                onChange={(event) => text.onChange(event.target.value)}
              />
            ) : (
              <Typography
                variant="body"
                as="p"
                className="bg-surface-recessed rounded-lg px-3 py-2"
              >
                {text.value || '—'}
              </Typography>
            )}
          </div>
        ))}
        {extra}
        {marks.length > 0 && (
          <Notice tone="warning" role="alert">
            <span>{t('share.marks')}</span>
            <ul className="mt-1 list-disc pl-5">
              {marks.map((mark, index) => (
                <li key={index}>
                  {t('share.markLine', { kind: t(`share.mark.${mark.kind}`), text: mark.text })}
                </li>
              ))}
            </ul>
          </Notice>
        )}
      </section>

      <section aria-labelledby={categoryId} className="flex flex-col gap-2">
        <Typography variant="label" as="h2" id={categoryId}>
          {t('share.category')}
        </Typography>
        <div className="flex flex-wrap gap-2">
          {RECIPE_CATEGORIES.map((value) => (
            <ChipToggle key={value} pressed={category === value} onClick={() => setCategory(value)}>
              {words.category(value)}
            </ChipToggle>
          ))}
        </div>
      </section>

      <Typography variant="body" as="p" className="text-content-secondary">
        {t('share.anonymous')}
      </Typography>

      <div className="flex flex-col gap-3">
        {checks.map((label, index) => (
          <label key={label} className="flex min-h-11 items-center gap-3">
            <Checkbox
              checked={ticked[index]}
              onChange={(event) =>
                setTicked(ticked.map((value, at) => (at === index ? event.target.checked : value)))
              }
            />
            <Typography variant="body" as="span">
              {label}
            </Typography>
          </label>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {!ready && <StepBarReason id={reasonId}>{t('share.publishReason')}</StepBarReason>}
        <Button
          variant="cta"
          size="hero"
          className="w-full"
          disabled={!ready}
          aria-describedby={ready ? undefined : reasonId}
          onClick={() => category && onPublish(category)}
        >
          {t('share.publish')}
        </Button>
      </div>
    </div>
  )
}
