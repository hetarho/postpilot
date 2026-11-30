import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import {
  adoptedBody,
  phraseDecided,
  updateReceived,
  type ReceivedTemplate,
} from '@/entities/market'
import { TemplatePreview, encode } from '@/entities/template'
import {
  Badge,
  Button,
  Checkbox,
  FieldLabel,
  SegmentedControl,
  Stepper,
  TextField,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import { SuggestPhrasesSheet } from './SuggestPhrasesSheet'

/** 1/3 — every place the author's own words stood, now empty: the owner writes their own line
 *  there or drops the place. The author's words never show; only what the place stood before. */
export function AdoptPhrasesStep({
  copy,
  balance,
  modelRow,
}: {
  copy: ReceivedTemplate
  balance: number | undefined
  modelRow: ReactNode
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const id = useId()
  const [suggesting, setSuggesting] = useState(false)
  const done = copy.phrases.filter(phraseDecided).length
  const total = copy.phrases.length
  const left = total - done
  const set = (slot: number, change: Partial<ReceivedTemplate['phrases'][number]>) =>
    updateReceived(ownerId, copy.id, {
      phrases: copy.phrases.map((each) => (each.slot === slot ? { ...each, ...change } : each)),
    })
  return (
    <div className="flex flex-col gap-4">
      <Typography variant="body" as="p" role="status">
        {left > 0 ? t('adopt.notYet', { count: left }) : t('adopt.notYetDone')}
      </Typography>
      <Typography variant="meta" as="p">
        {t('adopt.hidden')}
      </Typography>
      <ul className="bg-card-bg divide-divider divide-y overflow-hidden rounded-xl shadow-sm">
        {copy.phrases.map((choice) => {
          const label = t(choice.repeat ? 'adopt.slotRepeat' : 'adopt.slot', {
            slot: choice.slot,
            before: choice.before,
          })
          return (
            <li key={choice.slot} className="flex flex-col gap-3 px-4 py-4">
              <span className="flex flex-wrap items-center gap-2">
                <span
                  id={`${id}-${choice.slot}`}
                  className={typographyStyles({ variant: 'label' })}
                >
                  {label}
                </span>
                {phraseDecided(choice) && (
                  <Badge tone="done">
                    {choice.mode === 'drop' ? t('adopt.dropped') : t('adopt.decided')}
                  </Badge>
                )}
              </span>
              <SegmentedControl<'own' | 'drop'>
                value={
                  choice.mode === 'drop' ? 'drop' : choice.mode === 'own' ? 'own' : ('' as 'own')
                }
                options={[
                  { value: 'own', label: t('adopt.own') },
                  { value: 'drop', label: t('adopt.drop') },
                ]}
                onChange={(mode) => set(choice.slot, { mode })}
                ariaLabel={label}
              />
              {choice.mode === 'own' && (
                <TextField
                  aria-labelledby={`${id}-${choice.slot}`}
                  value={choice.text}
                  maxLength={80}
                  placeholder={t('adopt.ownPlaceholder')}
                  onChange={(event) => set(choice.slot, { text: event.target.value })}
                />
              )}
            </li>
          )
        })}
      </ul>
      <Button variant="secondary" className="self-start" onClick={() => setSuggesting(true)}>
        {t('adopt.suggest.open', { count: Math.max(1, left) })}
      </Button>
      <Typography variant="label" as="p">
        {t('adopt.count', { done, total })}
      </Typography>
      <SuggestPhrasesSheet
        open={suggesting}
        onClose={() => setSuggesting(false)}
        copy={copy}
        balance={balance}
        modelRow={modelRow}
      />
    </div>
  )
}

/** 2/3 — the questions each post answers and the photo places, as the shelf had them: each can be
 *  dropped, a question renamed, a photo place given more or fewer photos. */
export function AdoptQuestionsStep({ copy }: { copy: ReceivedTemplate }) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <Typography variant="fieldTitle" as="h3">
          {t('adopt.questions')}
        </Typography>
        <Typography variant="meta" as="p">
          {t('adopt.questionsHelp')}
        </Typography>
        <ul className="bg-card-bg divide-divider divide-y overflow-hidden rounded-xl shadow-sm">
          {copy.asks.map((ask, index) => (
            <li key={index} className="flex items-start gap-3 px-4 py-3">
              <Checkbox
                className="mt-3"
                aria-label={t('adopt.keepQuestion', { label: ask.label })}
                checked={ask.keep}
                onChange={(event) =>
                  updateReceived(ownerId, copy.id, {
                    asks: copy.asks.map((each, other) =>
                      other === index ? { ...each, keep: event.target.checked } : each,
                    ),
                  })
                }
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <TextField
                  aria-label={t('adopt.questionLabel', { label: ask.label })}
                  value={ask.label}
                  disabled={!ask.keep}
                  maxLength={20}
                  onChange={(event) =>
                    updateReceived(ownerId, copy.id, {
                      asks: copy.asks.map((each, other) =>
                        other === index ? { ...each, label: event.target.value } : each,
                      ),
                    })
                  }
                />
                <Typography variant="meta" as="span">
                  {ask.prompt}
                </Typography>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <Typography variant="fieldTitle" as="h3">
          {t('adopt.photos')}
        </Typography>
        <Typography variant="meta" as="p">
          {t('adopt.photosHelp')}
        </Typography>
        <ul className="bg-card-bg divide-divider divide-y overflow-hidden rounded-xl shadow-sm">
          {copy.photos.map((photo) => (
            <li key={photo.index} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                <Checkbox
                  checked={photo.keep}
                  onChange={(event) =>
                    updateReceived(ownerId, copy.id, {
                      photos: copy.photos.map((each) =>
                        each.index === photo.index ? { ...each, keep: event.target.checked } : each,
                      ),
                    })
                  }
                />
                <span className={typographyStyles({ variant: 'body' })}>
                  {t('adopt.photoSlot', { number: photo.index + 1 })}
                </span>
              </label>
              <Stepper
                label={t('adopt.photoSlot', { number: photo.index + 1 })}
                value={photo.count}
                min={1}
                max={3}
                disabled={!photo.keep}
                decrementLabel={t('adopt.fewer')}
                incrementLabel={t('adopt.more')}
                formatValue={(count) => t('adopt.photoCount', { count })}
                onChange={(count) =>
                  updateReceived(ownerId, copy.id, {
                    photos: copy.photos.map((each) =>
                      each.index === photo.index ? { ...each, count } : each,
                    ),
                  })
                }
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/** 3/3 — the name it is saved under, a line about it, and the template exactly as it will be
 *  saved, drawn by the template screens' own preview. */
export function AdoptNameStep({ copy }: { copy: ReceivedTemplate }) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const id = useId()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <FieldLabel htmlFor={`${id}-name`}>{t('adopt.name')}</FieldLabel>
        <TextField
          id={`${id}-name`}
          value={copy.finalName}
          maxLength={40}
          onChange={(event) => updateReceived(ownerId, copy.id, { finalName: event.target.value })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <FieldLabel htmlFor={`${id}-description`}>{t('adopt.description')}</FieldLabel>
        <TextField
          id={`${id}-description`}
          value={copy.description}
          maxLength={120}
          placeholder={t('adopt.descriptionPlaceholder')}
          onChange={(event) =>
            updateReceived(ownerId, copy.id, { description: event.target.value })
          }
        />
      </div>
      <section className="flex flex-col gap-2">
        <Typography variant="label" as="h3">
          {t('adopt.preview')}
        </Typography>
        <TemplatePreview titleArea="" body={adoptedBody(copy, encode)} />
      </section>
    </div>
  )
}
