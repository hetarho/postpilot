import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  MARKET_CATEGORIES,
  OWN_SHARER,
  marketStore,
  structureParts,
  type MarketCategory,
  type StructurePart,
} from '@/entities/market-item'
import { TemplatePreview, type Template } from '@/entities/template'
import { ThumbnailCanvas, frameSummary, type ThumbnailFrame } from '@/entities/thumbnail-frame'
import {
  Checkbox,
  ChipToggle,
  FieldLabel,
  SegmentedControl,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import {
  MASK,
  findPrivateShapes,
  keptText,
  publicStructure,
  topicsOf,
  type Finding,
} from '../lib/public-copy'

export type ShareSource =
  { kind: 'structure'; template: Template } | { kind: 'frame'; frame: ThumbnailFrame }

type Choice = 'keep' | 'remove'

function photoPlaces(parts: readonly StructurePart[]): number {
  return parts.reduce(
    (sum, part) =>
      sum + (part.kind === 'photo' ? 1 : part.kind === 'repeat' ? photoPlaces(part.parts) : 0),
    0,
  )
}

function guessCategory(name: string): MarketCategory {
  if (/카페|커피|라테/.test(name)) return 'cafe'
  if (/숙소|호텔|독채|펜션/.test(name)) return 'stay'
  if (/맛집|식당|한 끼/.test(name)) return 'food'
  if (/화장품|뷰티|제품/.test(name)) return 'beauty'
  return 'life'
}

/** Guide: 공개 전 점검 — what goes up to 마켓 is a public copy, never the original. The screen
 *  shows both (원본 보기 · 공개본 보기), says in three lines what the copy drops and keeps, lets the
 *  owner remove each AI topic and each address-, phone- or link-shaped text the app found by its
 *  shape alone, and asks them to read the copy for shop names and personal remarks themselves.
 *  Then a name, a category, how they will be shown, one honest tick, and 공개하기. Nothing here
 *  calls a model. */
export function ShareCheck({
  source,
  onPublished,
}: {
  source: ShareSource
  onPublished: (itemId: string) => void
}) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const originalName = source.kind === 'structure' ? source.template.name : source.frame.name
  const [view, setView] = useState<'original' | 'public'>('public')
  const [name, setName] = useState(
    source.kind === 'structure' ? `${originalName} 구조` : originalName,
  )
  const [category, setCategory] = useState<MarketCategory>(guessCategory(originalName))
  const [topicChoices, setTopicChoices] = useState<Record<string, Choice>>({})
  const [findingChoices, setFindingChoices] = useState<Record<string, Choice>>({})
  const [confirmed, setConfirmed] = useState(false)

  const original =
    source.kind === 'structure'
      ? { titleArea: source.template.titleArea, body: source.template.body }
      : undefined
  const topics = original ? topicsOf(original.titleArea, original.body) : []
  const removedTopics = new Set(topics.filter((topic) => topicChoices[topic] === 'remove'))
  const unmasked = original ? publicStructure(original, removedTopics, []) : undefined
  const findings = findPrivateShapes(unmasked ? keptText(unmasked, name) : [name])
  // A flagged shape is removed unless the owner says to keep it.
  const removedFindings = findings.filter((finding) => findingChoices[finding.key] !== 'keep')
  const copy = original ? publicStructure(original, removedTopics, removedFindings) : undefined
  const publicName = removedFindings.reduce(
    (text, finding) => text.split(finding.text).join(MASK),
    name,
  )
  const parts = copy ? structureParts(copy.body) : []
  const reasonId = `${id}-reason`
  const reason = !name.trim()
    ? t('share.needName')
    : !confirmed
      ? t('share.needConfirm')
      : undefined

  const publish = () => {
    if (reason) return
    const itemId =
      source.kind === 'structure' && copy
        ? marketStore.publish({
            kind: 'structure',
            name: publicName.trim(),
            category,
            titleArea: copy.titleArea,
            body: copy.body,
            targetLength: source.template.targetLength,
            tagCount: source.template.tagCount,
          })
        : marketStore.publish({
            kind: 'frame',
            name: publicName.trim(),
            category,
            layout: source.kind === 'frame' ? source.frame.layout : undefined,
          })
    onPublished(itemId)
  }

  return (
    <>
      <div className="flex flex-col gap-6 pb-6">
        <SegmentedControl
          value={view}
          onChange={setView}
          ariaLabel={t('share.view')}
          options={[
            { value: 'original', label: t('share.original') },
            { value: 'public', label: t('share.public') },
          ]}
        />
        <div aria-label={view === 'original' ? t('share.originalLabel') : t('share.publicLabel')}>
          {source.kind === 'structure' && original && copy ? (
            <TemplatePreview
              titleArea={view === 'original' ? original.titleArea : copy.titleArea}
              body={view === 'original' ? original.body : copy.body}
            />
          ) : (
            source.kind === 'frame' && (
              <div className="mx-auto w-full max-w-xs">
                <ThumbnailCanvas
                  layout={source.frame.layout}
                  decoration={view === 'original' ? source.frame.decoration?.art : undefined}
                  text={view === 'original' ? source.frame.name : ''}
                  variant={view === 'original' ? 'picture' : 'layout'}
                  label={
                    view === 'original'
                      ? t('frame.pictureLabel', { name: source.frame.name })
                      : t('frame.layoutLabel', {
                          name: publicName,
                          summary: frameSummary(source.frame.layout),
                        })
                  }
                />
              </div>
            )
          )}
        </div>

        <section aria-labelledby={`${id}-emptied`} className="flex flex-col gap-3">
          <Typography variant="fieldTitle" as="h2" id={`${id}-emptied`}>
            {t('share.emptied')}
          </Typography>
          <dl className="divide-divider border-divider divide-y border-y">
            <Row term={t('share.removed')}>
              {source.kind === 'structure'
                ? t('share.structure.removed', { count: copy?.fixed ?? 0 })
                : t('share.frame.removed')}
            </Row>
            <Row term={t('share.kept')}>
              {source.kind === 'structure'
                ? t('share.structure.kept', { count: photoPlaces(parts) })
                : t('share.frame.kept')}
            </Row>
            {topics.length > 0 && (
              <Row term={t('share.kept')}>
                <span>{t('share.structure.topics', { count: topics.length })}</span>
                <ul className="mt-2 flex flex-col gap-2">
                  {topics.map((topic) => (
                    <ChoiceLine
                      key={topic}
                      text={`“${topic}”`}
                      label={t('share.topicChoice', { topic })}
                      value={topicChoices[topic] ?? 'keep'}
                      onChange={(choice) => setTopicChoices({ ...topicChoices, [topic]: choice })}
                    />
                  ))}
                </ul>
              </Row>
            )}
            <Row term={t('share.auto')}>
              {findings.length === 0 ? (
                t('share.noFinding')
              ) : (
                <ul className="flex flex-col gap-2">
                  {findings.map((finding) => (
                    <ChoiceLine
                      key={finding.key}
                      text={findingText(t, finding)}
                      label={t('share.findingChoice', { text: finding.text })}
                      value={findingChoices[finding.key] ?? 'remove'}
                      onChange={(choice) =>
                        setFindingChoices({ ...findingChoices, [finding.key]: choice })
                      }
                    />
                  ))}
                </ul>
              )}
            </Row>
          </dl>
          <Typography variant="body" className="text-content-secondary">
            {t('share.readYourself')}
          </Typography>
        </section>

        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${id}-name`}>{t('share.name')}</FieldLabel>
          <TextField
            id={`${id}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <fieldset>
          <legend className={typographyStyles({ variant: 'label', className: 'mb-1.5' })}>
            {t('share.category')}
          </legend>
          <div className="flex flex-wrap gap-2">
            {MARKET_CATEGORIES.map((value) => (
              <ChipToggle
                key={value}
                pressed={category === value}
                onClick={() => setCategory(value)}
              >
                {t(`market.category.${value}`)}
              </ChipToggle>
            ))}
          </div>
        </fieldset>
        <Typography variant="body" as="p">
          {t('share.sharer', { sharer: OWN_SHARER })}
        </Typography>
        <label
          className={typographyStyles({
            variant: 'body',
            className: 'flex min-h-11 items-start gap-3 py-2',
          })}
        >
          <span className="mt-1">
            <Checkbox
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
          </span>
          <span className="min-w-0">{t('share.confirm')}</span>
        </label>
      </div>
      <StepBar className="mt-auto">
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={publish}
          >
            {t('share.publish')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </>
  )
}

type Translate = ReturnType<typeof useTranslation<'thumbnails'>>['t']

function findingText(t: Translate, finding: Finding): string {
  return t(`share.finding.${finding.kind}`, { text: finding.text })
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 py-3">
      <dt className={typographyStyles({ variant: 'label', className: 'text-content-secondary' })}>
        {term}
      </dt>
      <dd className={typographyStyles({ variant: 'body', className: 'min-w-0 break-words' })}>
        {children}
      </dd>
    </div>
  )
}

/** One kept text with its two choices: 두기 or 지우기. */
function ChoiceLine({
  text,
  label,
  value,
  onChange,
}: {
  text: string
  label: string
  value: Choice
  onChange: (choice: Choice) => void
}) {
  const { t } = useTranslation('thumbnails')
  return (
    <li className="flex flex-wrap items-center justify-between gap-2">
      <span className="min-w-0 break-words">{text}</span>
      <SegmentedControl
        size="compact"
        value={value}
        onChange={onChange}
        ariaLabel={label}
        options={[
          { value: 'keep', label: t('share.keep') },
          { value: 'remove', label: t('share.remove') },
        ]}
      />
    </li>
  )
}
