import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useMyPlan } from '@/entities/plan'
import {
  DECORATION_KINDS,
  SWATCH_KEYS,
  SwatchDot,
  ThumbnailCanvas,
  runDecoration,
  useDecorationModels,
  useDecorationSpent,
  type DecorationKind,
  type DecorationRun,
  type FrameDecoration,
  type FrameLayout,
  type Swatch,
} from '@/entities/thumbnail-frame'
import {
  ChipToggle,
  CreditApproval,
  CreditSettlement,
  FieldLabel,
  MediaAction,
  Notice,
  SegmentedControl,
  TextField,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'

/** What the owner asks the decoration AI for. */
export interface DecorationDraft {
  feel: string
  colors: Swatch[]
  kinds: DecorationKind[]
}

const COUNTS = ['1', '2', '3'] as const

/** Guide: a frame's decoration, asked of the AI once — never per post. The owner says the feel,
 *  the colours and the kinds; the AI draws only the ring around the photo, never a photo and
 *  never letters. Over the action stand the model, how many drawings, the most it may cost and
 *  the balance now; a balance short of that ceiling stops it before it starts. Once drawn, the
 *  candidates are pressed to try in the preview, the settlement says what was used and what came
 *  back, and 다시 그리기 asks again at the same ceiling. */
export function DecorationPanel({
  layout,
  draft,
  onDraftChange,
  chosen,
  onChoose,
  modelRow,
}: {
  layout: FrameLayout
  draft: DecorationDraft
  onDraftChange: (draft: DecorationDraft) => void
  /** The decoration the frame wears now. */
  chosen?: string
  onChoose: (decoration: FrameDecoration | undefined) => void
  /** The decoration stage's model row — AI 토너먼트's own (`StageModelRow`). */
  modelRow: ReactNode
}) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const { myPlan } = useMyPlan()
  const spent = useDecorationSpent()
  const { selected: model } = useDecorationModels()
  const [count, setCount] = useState<(typeof COUNTS)[number]>('2')
  const [run, setRun] = useState<DecorationRun>()
  const [running, setRunning] = useState(false)
  const [round, setRound] = useState(1)
  const [addingColor, setAddingColor] = useState(false)
  const max = model.creditsPerImage * Number(count)
  const balance = myPlan?.balance
  const available = balance ? Math.max(0, balance.credits - spent) : undefined
  const insufficient = !!balance && !balance.unlimited && max > (available ?? 0)
  const quote = !balance
    ? t('decorate.balanceLoading', { count: Number(count), max })
    : balance.unlimited
      ? t('decorate.quoteUnlimited', { count: Number(count), max })
      : t('decorate.quote', { count: Number(count), max, balance: available ?? 0 })

  const toggleColor = (swatch: Swatch) =>
    onDraftChange({
      ...draft,
      colors: draft.colors.includes(swatch)
        ? draft.colors.filter((each) => each !== swatch)
        : [...draft.colors, swatch],
    })
  const toggleKind = (kind: DecorationKind) =>
    onDraftChange({
      ...draft,
      kinds: draft.kinds.includes(kind)
        ? draft.kinds.filter((each) => each !== kind)
        : [...draft.kinds, kind],
    })
  const draw = async () => {
    setRunning(true)
    try {
      const result = await runDecoration({
        request: draft,
        count: Number(count),
        ratio: layout.ratio,
        model,
        round,
      })
      setRun(result)
      setRound((value) => value + 1)
      onChoose({ ...draft, art: result.candidates[0]!, modelLabel: result.modelLabel })
    } finally {
      setRunning(false)
    }
  }
  const others = SWATCH_KEYS.filter((swatch) => !draft.colors.includes(swatch))

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
      <Typography variant="title" as="h2" id={`${id}-heading`}>
        {t('decorate.heading')}
      </Typography>
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={`${id}-feel`}>{t('decorate.feel')}</FieldLabel>
        <TextField
          id={`${id}-feel`}
          value={draft.feel}
          placeholder={t('decorate.feelPlaceholder')}
          onChange={(event) => onDraftChange({ ...draft, feel: event.target.value })}
        />
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={typographyStyles({ variant: 'label', className: 'mb-1.5' })}>
          {t('decorate.colors')}
        </legend>
        <div className="flex flex-wrap gap-2">
          {draft.colors.map((swatch) => (
            <ChipToggle key={swatch} pressed onClick={() => toggleColor(swatch)}>
              <SwatchDot swatch={swatch} />
              {t(`frame.swatch.${swatch}`)}
            </ChipToggle>
          ))}
          {addingColor &&
            others.map((swatch) => (
              <ChipToggle key={swatch} pressed={false} onClick={() => toggleColor(swatch)}>
                <SwatchDot swatch={swatch} />
                {t(`frame.swatch.${swatch}`)}
              </ChipToggle>
            ))}
          {!addingColor && others.length > 0 && (
            <ChipToggle
              pressed={false}
              aria-label={t('decorate.addColor')}
              onClick={() => setAddingColor(true)}
            >
              <Plus aria-hidden="true" className="size-4" />
            </ChipToggle>
          )}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className={typographyStyles({ variant: 'label', className: 'mb-1.5' })}>
          {t('decorate.kinds')}
        </legend>
        <div className="flex flex-wrap gap-2">
          {DECORATION_KINDS.map((kind) => (
            <ChipToggle
              key={kind}
              pressed={draft.kinds.includes(kind)}
              onClick={() => toggleKind(kind)}
            >
              {t(`frame.kind.${kind}`)}
            </ChipToggle>
          ))}
        </div>
      </fieldset>
      <Typography variant="body" className="text-content-secondary">
        {t('decorate.onlyAround')}
      </Typography>
      <div className="bg-card-bg divide-divider -mx-1 divide-y overflow-hidden rounded-xl shadow-sm">
        {modelRow}
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className={typographyStyles({ variant: 'label' })}>{t('decorate.count')}</span>
          <SegmentedControl
            size="compact"
            value={count}
            onChange={setCount}
            ariaLabel={t('decorate.count')}
            options={COUNTS.map((value) => ({
              value,
              label: t('decorate.countOption', { count: Number(value) }),
            }))}
          />
        </div>
      </div>
      <CreditApproval
        status={running ? t('decorate.drawing') : ''}
        approveVariant="secondary"
        approveLabel={run ? t('decorate.redraw', { max }) : t('decorate.draw')}
        approveDisabled={insufficient || !balance || draft.kinds.length === 0 || running}
        pending={running}
        onApprove={() => void draw()}
        refusal={
          insufficient ? (
            <Notice tone="danger" role="alert">
              <span className="min-w-0">
                {t('decorate.insufficient', { max, balance: available ?? 0 })}
              </span>
              <Link to="/plans" className={buttonStyles({ variant: 'ghost' })}>
                {t('decorate.plans')}
              </Link>
            </Notice>
          ) : (
            draft.kinds.length === 0 && (
              <Typography variant="meta" as="p">
                {t('decorate.needKind')}
              </Typography>
            )
          )
        }
      >
        <Typography variant="body" as="p">
          {quote}
        </Typography>
      </CreditApproval>
      {run && (
        <>
          <section aria-labelledby={`${id}-candidates`} className="flex flex-col gap-2">
            <Typography variant="label" as="h3" id={`${id}-candidates`}>
              {t('decorate.candidates')}
            </Typography>
            <Typography variant="meta" as="p">
              {t('decorate.candidateHelp')}
            </Typography>
            <ul className="grid grid-cols-4 gap-2">
              {run.candidates.map((art, index) => (
                <li key={art}>
                  <MediaAction
                    aria-pressed={chosen === art}
                    aria-label={t('decorate.candidate', { number: index + 1 })}
                    onClick={() => onChoose({ ...draft, art, modelLabel: run.modelLabel })}
                    className="aria-pressed:ring-stroke-accent block w-full rounded-lg ring-offset-2 aria-pressed:ring-4"
                  >
                    <ThumbnailCanvas
                      layout={layout}
                      decoration={art}
                      text=""
                      label={t('decorate.candidate', { number: index + 1 })}
                    />
                  </MediaAction>
                </li>
              ))}
              <li>
                <MediaAction
                  aria-pressed={!chosen}
                  onClick={() => onChoose(undefined)}
                  className={typographyStyles({
                    variant: 'meta',
                    className:
                      'aria-pressed:ring-stroke-accent bg-surface-recessed flex aspect-square w-full items-center justify-center rounded-lg p-2 text-center ring-offset-2 aria-pressed:ring-4',
                  })}
                >
                  {t('decorate.none')}
                </MediaAction>
              </li>
            </ul>
          </section>
          <CreditSettlement
            headingLevel={3}
            title={t('decorate.settlementTitle')}
            value={t('decorate.used', { amount: run.usedCredits })}
            lines={[
              t('decorate.usedOfMax', { amount: run.usedCredits, max: run.maxCredits }),
              ...(run.returnedCredits > 0
                ? [t('decorate.returned', { amount: run.returnedCredits })]
                : []),
              t('decorate.model', { model: run.modelLabel }),
            ]}
            className="mt-0"
          />
        </>
      )}
    </section>
  )
}
