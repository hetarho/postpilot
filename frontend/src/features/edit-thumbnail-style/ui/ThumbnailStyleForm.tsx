import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import {
  COVER_BANDS,
  COVER_FONTS,
  COVER_PLACES,
  COVER_RATIOS,
  CoverImage,
  saveThumbnailStyle,
  type CoverPhoto,
  type ThumbnailStyle,
} from '@/entities/thumbnail'
import {
  Badge,
  FieldLabel,
  Listbox,
  Notice,
  SegmentedControl,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Typography,
  typographyStyles,
} from '@/shared/ui'

/** Guide: one 썸네일 스타일 — the picture first, as it would look with a title on it, then the
 *  handful of choices that make it, each a switch of its own. v1 is the words' look only; what a
 *  later version adds stands greyed under it with its TBD mark. */
export function ThumbnailStyleForm({
  style,
  templates,
  photo,
  onSaved,
  shelfName,
}: {
  style: Omit<ThumbnailStyle, 'id'> & { id?: string }
  /** The post templates a style can be the default of. */
  templates: readonly { id: string; name: string }[]
  /** A photo to preview on; absent shows the frame's stand-in. */
  photo?: CoverPhoto
  onSaved: (style: ThumbnailStyle) => void
  /** For a style received from the market: the name it was shelved under, which it may not keep. */
  shelfName?: string
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const id = useId()
  const [draft, setDraft] = useState(style)
  const set = (change: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...change }))
  const name = draft.name.trim()
  const reason = !name
    ? t('styleForm.nameRequired')
    : shelfName && name === shelfName.trim()
      ? t('styleForm.receivedSameName')
      : ''
  const switchRow = <T extends string>(
    key: string,
    label: string,
    value: T,
    values: readonly T[],
    onChange: (value: T) => void,
    optionLabel: (value: T) => string,
  ): ReactNode => (
    <div className="flex flex-col gap-2">
      <span id={`${id}-${key}`} className={typographyStyles({ variant: 'label' })}>
        {label}
      </span>
      <SegmentedControl<T>
        value={value}
        options={values.map((each) => ({ value: each, label: optionLabel(each) }))}
        onChange={onChange}
        ariaLabel={label}
      />
    </div>
  )
  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (reason) return
        onSaved(saveThumbnailStyle(ownerId, { ...draft, name, origin: 'mine', ready: true }))
      }}
    >
      <div className="flex flex-col gap-6 pb-8">
        {shelfName && <Notice tone="info">{t('styleForm.received')}</Notice>}
        <CoverImage
          photo={photo}
          draft={{ offsetX: 0, offsetY: 0, zoom: 1 }}
          style={draft}
          text={t('thumbnail.sampleText')}
          label={t('styleForm.preview')}
          className="mx-auto max-w-xs shadow-sm"
        />
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={`${id}-name`}>{t('styleForm.name')}</FieldLabel>
          <TextField
            id={`${id}-name`}
            value={draft.name}
            maxLength={20}
            placeholder={t('styleForm.namePlaceholder')}
            onChange={(event) => set({ name: event.target.value })}
          />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {switchRow(
            'ratio',
            t('styleForm.ratio'),
            draft.ratio,
            COVER_RATIOS,
            (ratio) => set({ ratio }),
            (value) => t(`thumbnail.ratio.${value}`),
          )}
          {switchRow(
            'overlay',
            t('styleForm.overlay'),
            draft.overlay ? 'on' : 'off',
            ['on', 'off'] as const,
            (value) => set({ overlay: value === 'on' }),
            (value) => t(`thumbnail.overlay.${value}`),
          )}
          {switchRow(
            'place',
            t('styleForm.place'),
            draft.place,
            COVER_PLACES,
            (place) => set({ place }),
            (value) => t(`thumbnail.place.${value}`),
          )}
          {switchRow(
            'font',
            t('styleForm.font'),
            draft.font,
            COVER_FONTS,
            (font) => set({ font }),
            (value) => t(`thumbnail.font.${value}`),
          )}
          {switchRow(
            'band',
            t('styleForm.band'),
            draft.band,
            COVER_BANDS,
            (band) => set({ band }),
            (value) => t(`thumbnail.band.${value}`),
          )}
        </div>
        <div className="flex flex-col gap-2">
          <span id={`${id}-template`} className={typographyStyles({ variant: 'label' })}>
            {t('styleForm.template')}
          </span>
          <Listbox<string>
            aria-labelledby={`${id}-template`}
            value={draft.defaultTemplateId}
            options={[
              { value: '', label: t('styleForm.noTemplate') },
              ...templates.map((template) => ({ value: template.id, label: template.name })),
            ]}
            onChange={(defaultTemplateId) => set({ defaultTemplateId })}
          />
          <Typography variant="meta" as="p">
            {t('styleForm.templateHelp')}
          </Typography>
        </div>
        {/* What a later version adds to a style, in its place and greyed. */}
        <div
          aria-disabled="true"
          className="border-divider flex flex-col gap-1 rounded-lg border border-dashed px-4 py-3 opacity-60"
        >
          <span className="flex items-center gap-2">
            <span className={typographyStyles({ variant: 'label' })}>{t('styleForm.later')}</span>
            <Badge tone="neutral">{t('styleForm.tbd')}</Badge>
          </span>
          <Typography variant="meta" as="span">
            {t('styleForm.laterItems')}
          </Typography>
        </div>
      </div>
      <StepBar>
        {reason && <StepBarReason id={`${id}-reason`}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            type="submit"
            disabled={!!reason}
            aria-describedby={reason ? `${id}-reason` : undefined}
          >
            {t('styleForm.save')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </form>
  )
}
