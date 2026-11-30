import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import {
  DEFAULT_LAYOUT,
  RATIO_KEY,
  SWATCH_KEYS,
  SwatchDot,
  ThumbnailCanvas,
  frameStore,
  newFrameId,
  useThumbnailFrame,
  type FrameDecoration,
  type FrameLayout,
  type Swatch,
  type ThumbnailFrame,
} from '@/entities/thumbnail-frame'
import { StageModelRow, useDecorationModelSource } from '@/features/configure-model-pair'
import { DecorationPanel, type DecorationDraft } from '@/features/decorate-frame'
import {
  ActionMenu,
  Badge,
  Button,
  ChipToggle,
  FieldLabel,
  Listbox,
  Notice,
  PageFrame,
  SegmentedControl,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'

/** Guide: 틀 만들기 (1-1) — a focused screen, opened from 썸네일's 새 틀 만들기 or a frame's row. The
 *  preview stands at the top and answers every change at once; under it the 배치, which needs no
 *  AI and, saved as it is, makes a frame with no decoration; then the optional 장식, drawn once
 *  by the AI around the photo, never on it; then the post template that starts on this frame;
 *  and 틀 저장 at the foot. */
export function ThumbnailFramePage() {
  const { t } = useTranslation('thumbnails')
  const { frameId } = useParams({ strict: false }) as { frameId?: string }
  const frame = useThumbnailFrame(frameId)
  if (frameId && !frame)
    return (
      <PageFrame width="board" className="py-4 sm:py-8">
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{t('editor.missing')}</span>
          <Link to="/thumbnails" search={{}} className={buttonStyles({ variant: 'ghost' })}>
            {t('editor.backToList')}
          </Link>
        </Notice>
      </PageFrame>
    )
  return <FrameEditor key={frame?.id ?? 'new'} frame={frame} />
}

function FrameEditor({ frame }: { frame?: ThumbnailFrame }) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as { template?: string }
  const { user } = useSession()
  const { templates } = useTemplates(user?.id ?? '')
  const decorationSource = useDecorationModelSource()
  const [name, setName] = useState(frame?.name ?? '')
  const [layout, setLayout] = useState<FrameLayout>(frame?.layout ?? DEFAULT_LAYOUT)
  const [decoration, setDecoration] = useState<FrameDecoration | undefined>(frame?.decoration)
  const [draft, setDraft] = useState<DecorationDraft>({
    feel: frame?.decoration?.feel ?? '',
    colors: frame?.decoration?.colors ?? ['lime', 'cream'],
    kinds: frame?.decoration?.kinds ?? ['border'],
  })
  const [templateId, setTemplateId] = useState(frame?.templateId ?? search.template ?? '')
  const set = <K extends keyof FrameLayout>(key: K, value: FrameLayout[K]) =>
    setLayout((current) => ({ ...current, [key]: value }))
  const reasonId = `${id}-reason`
  const reason = name.trim() ? undefined : t('editor.needName')

  const save = () => {
    if (reason) return
    frameStore.saveFrame({
      id: frame?.id ?? newFrameId(),
      name: name.trim(),
      layout,
      decoration,
      templateId: templateId || undefined,
      origin: frame?.origin ?? 'own',
      updatedAt: new Date().toISOString(),
    })
    void navigate({ to: '/thumbnails', search: {} })
  }

  return (
    <PageFrame
      width="board"
      className="flex flex-1 flex-col pt-4 pb-0 sm:pt-8"
      title={
        <Typography variant="title" as="h1" className="text-content-secondary truncate">
          {frame?.name ?? t('editor.newTitle')}
        </Typography>
      }
      actions={
        frame && (
          <ActionMenu
            label={t('editor.menu')}
            triggerVariant="ghost"
            items={[
              {
                id: 'share',
                label: t('editor.share'),
                onSelect: () =>
                  void navigate({
                    to: '/market/share',
                    search: { kind: 'frame', id: frame.id, entry: '/thumbnails' },
                  }),
              },
            ]}
          />
        )
      }
    >
      <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-8 pb-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        {/* The preview stays in sight on the desk while the controls scroll beside it. */}
        <div className="lg:sticky lg:top-[calc(var(--spacing-chrome,4rem)+1rem)] lg:self-start">
          <div className="mx-auto w-full max-w-xs lg:max-w-none">
            <ThumbnailCanvas
              layout={layout}
              decoration={decoration?.art}
              text={t('frame.placeholderTitle')}
              label={t('editor.preview')}
              className="shadow-md"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor={`${id}-name`}>{t('editor.name')}</FieldLabel>
            <TextField
              id={`${id}-name`}
              value={name}
              placeholder={t('editor.namePlaceholder')}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <section aria-labelledby={`${id}-layout`} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Typography variant="title" as="h2" id={`${id}-layout`}>
                {t('editor.layout')}
              </Typography>
              <Badge tone="neutral">{t('editor.noAi')}</Badge>
            </div>
            <Typography variant="meta" as="p" className="-mt-2">
              {t('editor.layoutHelp')}
            </Typography>
            <Control label={t('editor.ratio')}>
              <SegmentedControl
                size="compact"
                value={layout.ratio}
                onChange={(value) => {
                  set('ratio', value)
                }}
                ariaLabel={t('editor.ratio')}
                options={(['1:1', '4:3'] as const).map((value) => ({
                  value,
                  label: t(`frame.ratio.${RATIO_KEY[value]}`),
                }))}
              />
            </Control>
            <Control label={t('editor.textPlace')}>
              <SegmentedControl
                size="compact"
                value={layout.textPlace}
                onChange={(value) => set('textPlace', value)}
                ariaLabel={t('editor.textPlace')}
                options={(['top', 'bottom', 'none'] as const).map((value) => ({
                  value,
                  label: t(`frame.textPlace.${value}`),
                }))}
              />
            </Control>
            <Control label={t('editor.font')}>
              <SegmentedControl
                size="compact"
                value={layout.font}
                onChange={(value) => set('font', value)}
                ariaLabel={t('editor.font')}
                options={(['gothic', 'myeongjo', 'hand'] as const).map((value) => ({
                  value,
                  label: t(`frame.font.${value}`),
                }))}
              />
            </Control>
            {layout.textPlace !== 'none' && (
              <>
                <Control label={t('editor.align')}>
                  <SegmentedControl
                    size="compact"
                    value={layout.align}
                    onChange={(value) => set('align', value)}
                    ariaLabel={t('editor.align')}
                    options={(['start', 'center'] as const).map((value) => ({
                      value,
                      label: t(`frame.align.${value}`),
                    }))}
                  />
                </Control>
                <Control label={t('editor.size')}>
                  <SegmentedControl
                    size="compact"
                    value={layout.textSize}
                    onChange={(value) => set('textSize', value)}
                    ariaLabel={t('editor.size')}
                    options={(['s', 'm', 'l'] as const).map((value) => ({
                      value,
                      label: t(`frame.size.${value}`),
                    }))}
                  />
                </Control>
                <Control label={t('editor.lines')}>
                  <SegmentedControl
                    size="compact"
                    value={String(layout.maxLines) as '1' | '2' | '3'}
                    onChange={(value) => set('maxLines', Number(value))}
                    ariaLabel={t('editor.lines')}
                    options={(['1', '2', '3'] as const).map((value) => ({
                      value,
                      label: t('editor.linesOption', { count: Number(value) }),
                    }))}
                  />
                </Control>
                <SwatchControl
                  label={t('editor.textColor')}
                  value={layout.textColor}
                  onChange={(value) => set('textColor', value)}
                />
              </>
            )}
            <SwatchControl
              label={t('editor.margin')}
              value={layout.margin}
              onChange={(value) => set('margin', value)}
            />
          </section>

          <DecorationPanel
            layout={layout}
            draft={draft}
            onDraftChange={setDraft}
            chosen={decoration?.art}
            onChoose={setDecoration}
            modelRow={<StageModelRow source={decorationSource} />}
          />

          <section aria-labelledby={`${id}-link`} className="flex flex-col gap-2">
            <Typography variant="title" as="h2" id={`${id}-link`}>
              {t('editor.link')}
            </Typography>
            <Typography variant="meta" as="p">
              {t('editor.linkHelp')}
            </Typography>
            <Listbox
              aria-labelledby={`${id}-link`}
              value={templateId}
              onChange={setTemplateId}
              options={[
                { value: '', label: t('editor.noLink') },
                ...templates.map((template) => ({ value: template.id, label: template.name })),
              ]}
            />
          </section>
        </div>
      </div>
      <StepBar className="mt-auto">
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={save}
          >
            {t('editor.save')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </PageFrame>
  )
}

/** One layout control: its name, then the control, on one row where they fit. */
function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className={typographyStyles({ variant: 'label' })}>{label}</span>
      {children}
    </div>
  )
}

/** A colour of the frame: the one in use and 바꾸기, which lays the palette out as chips. */
function SwatchControl({
  label,
  value,
  onChange,
}: {
  label: string
  value: Swatch
  onChange: (value: Swatch) => void
}) {
  const { t } = useTranslation('thumbnails')
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className={typographyStyles({ variant: 'label' })}>{label}</span>
        <span className="flex items-center gap-2">
          <span className={typographyStyles({ variant: 'body', className: 'flex items-center' })}>
            <SwatchDot swatch={value} />
            {t(`frame.swatch.${value}`)}
          </span>
          <Button
            variant="ghost"
            size="compact"
            aria-expanded={open}
            aria-label={t('editor.swatches', { what: label })}
            onClick={() => setOpen(!open)}
          >
            {open ? t('editor.close') : t('editor.change')}
          </Button>
        </span>
      </div>
      {open && (
        <div
          role="group"
          aria-label={t('editor.swatches', { what: label })}
          className="flex flex-wrap gap-2"
        >
          {SWATCH_KEYS.map((swatch) => (
            <ChipToggle
              key={swatch}
              pressed={value === swatch}
              onClick={() => {
                onChange(swatch)
                setOpen(false)
              }}
            >
              <SwatchDot swatch={swatch} />
              {t(`frame.swatch.${swatch}`)}
            </ChipToggle>
          ))}
        </div>
      )}
    </div>
  )
}
