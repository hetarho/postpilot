import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, X } from 'lucide-react'
import {
  Button,
  FieldLabel,
  SortableList,
  Switch,
  TextField,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import type { TemplateSlot, TemplateStructure } from '../model/types'

let nextSlot = 0
const newSlotId = () => `slot-${Date.now().toString(36)}-${(nextSlot += 1)}`

/** A post template's structure made one's own: its 자리 in order (↑ ↓ or a drag), each one's
 *  name and question, which ones repeat, and a 자리 added or taken away. */
export function TemplateStructureFields({
  value,
  onChange,
}: {
  value: TemplateStructure
  onChange: (next: TemplateStructure) => void
}) {
  const { t } = useTranslation('market')
  const setSlot = (index: number, change: Partial<TemplateSlot>) =>
    onChange({
      slots: value.slots.map((slot, at) => (at === index ? { ...slot, ...change } : slot)),
    })
  return (
    <section aria-label={t('template.fields.slots')} className="flex flex-col gap-1">
      <Typography variant="label" as="h3">
        {t('template.fields.slots')}
      </Typography>
      <SortableList
        items={value.slots.map((slot, index) => ({
          id: slot.id,
          content: (
            <SlotFields
              number={index + 1}
              slot={slot}
              removable={value.slots.length > 1}
              onChange={(change) => setSlot(index, change)}
              onRemove={() => onChange({ slots: value.slots.filter((_, at) => at !== index) })}
            />
          ),
        }))}
        onReorder={(from, to) => {
          const slots = [...value.slots]
          const [slot] = slots.splice(from, 1)
          slots.splice(to, 0, slot)
          onChange({ slots })
        }}
        labels={{
          drag: t('template.fields.move.drag'),
          up: t('template.fields.move.up'),
          down: t('template.fields.move.down'),
        }}
      />
      <Button
        variant="ghost"
        className="self-start"
        onClick={() =>
          onChange({
            slots: [...value.slots, { id: newSlotId(), name: '', question: '', repeat: false }],
          })
        }
      >
        <Plus aria-hidden="true" className="size-4" />
        {t('template.fields.add')}
      </Button>
    </section>
  )
}

function SlotFields({
  number,
  slot,
  removable,
  onChange,
  onRemove,
}: {
  number: number
  slot: TemplateSlot
  removable: boolean
  onChange: (change: Partial<TemplateSlot>) => void
  onRemove: () => void
}) {
  const { t } = useTranslation('market')
  const nameId = useId()
  const questionId = useId()
  const repeatId = useId()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <Typography variant="meta" as="p">
          {t('template.slotLabel', { number })}
        </Typography>
        {removable && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('template.fields.remove', { number })}
            onClick={onRemove}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        )}
      </div>
      <FieldLabel htmlFor={nameId} className="sr-only">
        {t('template.fields.nameAria', { number })}
      </FieldLabel>
      <TextField
        id={nameId}
        value={slot.name}
        maxLength={16}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <FieldLabel
        htmlFor={questionId}
        className={typographyStyles({ variant: 'meta', className: 'text-content-secondary' })}
      >
        {t('template.fields.question')}
      </FieldLabel>
      <TextField
        id={questionId}
        value={slot.question}
        maxLength={60}
        onChange={(event) => onChange({ question: event.target.value })}
      />
      <label htmlFor={repeatId} className="flex min-h-11 items-center justify-between gap-3">
        <Typography variant="body" as="span">
          {t('template.fields.repeat')}
        </Typography>
        <Switch
          id={repeatId}
          checked={slot.repeat}
          onChange={(event) => onChange({ repeat: event.target.checked })}
        />
      </label>
    </div>
  )
}
