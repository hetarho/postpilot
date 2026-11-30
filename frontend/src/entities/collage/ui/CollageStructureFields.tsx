import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  FieldLabel,
  SegmentedControl,
  SortableList,
  TextField,
  Textarea,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import { moveCell, withLayout } from '../model/structure'
import {
  COLLAGE_LAYOUTS,
  COLLAGE_RATIOS,
  DIVIDER_COLORS,
  DIVIDER_WIDTHS,
  TITLE_COLORS,
  TITLE_FONTS,
  TITLE_PLACES,
  type CollageCell,
  type CollageStructure,
} from '../model/types'

/** The ONE editor of a collage template's structure: how many cells and which layout, each
 *  cell's name and question with ↑ ↓ (and a drag) to reorder them, the title's place — and, in
 *  `full`, the ratio, the divider, the title's face and colour, its rule and the 구분 장식 note.
 *  A template made or edited (내 조합) and a market item made one's own (내 용도에 맞추기) both
 *  draw it; the second asks only for what changes what the template is for. */
export function CollageStructureFields({
  value,
  onChange,
  detail = 'full',
}: {
  value: CollageStructure
  onChange: (next: CollageStructure) => void
  detail?: 'full' | 'adapt'
}) {
  const { t } = useTranslation('covers')
  const full = detail === 'full'
  const setCell = (index: number, change: Partial<CollageCell>) =>
    onChange({
      ...value,
      cells: value.cells.map((cell, at) => (at === index ? { ...cell, ...change } : cell)),
    })
  return (
    <div className="flex flex-col gap-6">
      <Setting label={t('collage.fields.layout')}>
        {() => (
          <SegmentedControl
            value={value.layout}
            options={COLLAGE_LAYOUTS.map((layout) => ({
              value: layout,
              label: t(`collage.layouts.${layout}`),
            }))}
            onChange={(layout) => onChange(withLayout(value, layout))}
            ariaLabel={t('collage.fields.layout')}
          />
        )}
      </Setting>
      {full && (
        <Setting label={t('collage.fields.ratio')}>
          {() => (
            <SegmentedControl
              value={value.ratio}
              options={COLLAGE_RATIOS.map((ratio) => ({
                value: ratio,
                label: t(`collage.ratios.${ratio}`),
              }))}
              onChange={(ratio) => onChange({ ...value, ratio })}
              ariaLabel={t('collage.fields.ratio')}
            />
          )}
        </Setting>
      )}
      <section aria-label={t('collage.fields.cells')} className="flex flex-col gap-1">
        <Typography variant="label" as="h3">
          {t('collage.fields.cells')}
        </Typography>
        <Typography variant="meta" as="p">
          {t('collage.fields.cellsHelp')}
        </Typography>
        <SortableList
          density="comfortable"
          items={value.cells.map((cell, index) => ({
            id: cell.id,
            content: (
              <CellFields
                number={index + 1}
                cell={cell}
                onChange={(change) => setCell(index, change)}
              />
            ),
          }))}
          onReorder={(from, to) => onChange({ ...value, cells: moveCell(value.cells, from, to) })}
          labels={{
            drag: t('collage.fields.move.drag'),
            up: t('collage.fields.move.up'),
            down: t('collage.fields.move.down'),
          }}
        />
      </section>
      <Setting label={t('collage.fields.titlePlace')}>
        {() => (
          <SegmentedControl
            value={value.title.place}
            options={TITLE_PLACES.map((place) => ({
              value: place,
              label: t(`collage.places.${place}`),
            }))}
            onChange={(place) => onChange({ ...value, title: { ...value.title, place } })}
            ariaLabel={t('collage.fields.titlePlace')}
          />
        )}
      </Setting>
      {full && (
        <>
          <Setting label={t('collage.fields.titleFont')}>
            {() => (
              <SegmentedControl
                value={value.title.font}
                options={TITLE_FONTS.map((font) => ({
                  value: font,
                  label: t(`collage.fonts.${font}`),
                }))}
                onChange={(font) => onChange({ ...value, title: { ...value.title, font } })}
                ariaLabel={t('collage.fields.titleFont')}
              />
            )}
          </Setting>
          <Setting label={t('collage.fields.titleColor')}>
            {() => (
              <SegmentedControl
                value={value.title.color}
                options={TITLE_COLORS.map((color) => ({
                  value: color,
                  label: t(`collage.colors.${color}`),
                }))}
                onChange={(color) => onChange({ ...value, title: { ...value.title, color } })}
                ariaLabel={t('collage.fields.titleColor')}
              />
            )}
          </Setting>
          <Setting label={t('collage.fields.dividerWidth')}>
            {() => (
              <SegmentedControl
                value={value.divider.width}
                options={DIVIDER_WIDTHS.map((width) => ({
                  value: width,
                  label: t(`collage.widths.${width}`),
                }))}
                onChange={(width) => onChange({ ...value, divider: { ...value.divider, width } })}
                ariaLabel={t('collage.fields.dividerWidth')}
              />
            )}
          </Setting>
          <Setting label={t('collage.fields.dividerColor')}>
            {() => (
              <SegmentedControl
                value={value.divider.color}
                options={DIVIDER_COLORS.map((color) => ({
                  value: color,
                  label: t(`collage.colors.${color}`),
                }))}
                onChange={(color) => onChange({ ...value, divider: { ...value.divider, color } })}
                ariaLabel={t('collage.fields.dividerColor')}
              />
            )}
          </Setting>
          <TextSetting
            label={t('collage.fields.titleRule')}
            value={value.titleRule}
            placeholder={t('collage.fields.titleRulePlaceholder')}
            onChange={(titleRule) => onChange({ ...value, titleRule })}
          />
          <TextSetting
            label={t('collage.fields.decorNote')}
            value={value.decorNote}
            placeholder={t('collage.fields.decorNotePlaceholder')}
            onChange={(decorNote) => onChange({ ...value, decorNote })}
            multiline
          />
        </>
      )}
    </div>
  )
}

function CellFields({
  number,
  cell,
  onChange,
}: {
  number: number
  cell: CollageCell
  onChange: (change: Partial<CollageCell>) => void
}) {
  const { t } = useTranslation('covers')
  const nameId = useId()
  const questionId = useId()
  return (
    <div className="flex flex-col gap-2">
      <Typography variant="meta" as="p">
        {t('collage.cellLabel', { number })}
      </Typography>
      <FieldLabel htmlFor={nameId} className="sr-only">
        {t('collage.fields.cellNameAria', { number })}
      </FieldLabel>
      <TextField
        id={nameId}
        value={cell.name}
        maxLength={12}
        placeholder={t('collage.fields.cellNamePlaceholder')}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <FieldLabel
        htmlFor={questionId}
        className={typographyStyles({ variant: 'meta', className: 'text-content-secondary' })}
      >
        {t('collage.fields.cellQuestion')}
      </FieldLabel>
      <TextField
        id={questionId}
        value={cell.question}
        maxLength={60}
        placeholder={t('collage.fields.questionPlaceholder')}
        onChange={(event) => onChange({ question: event.target.value })}
      />
    </div>
  )
}

/** A labelled control row: the label over its control. */
function Setting({ label, children }: { label: string; children: () => ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Typography variant="label" as="p" aria-hidden="true">
        {label}
      </Typography>
      {children()}
    </div>
  )
}

function TextSetting({
  label,
  value,
  placeholder,
  onChange,
  multiline = false,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
  multiline?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {multiline ? (
        <Textarea
          id={id}
          value={value}
          rows={2}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <TextField
          id={id}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  )
}
