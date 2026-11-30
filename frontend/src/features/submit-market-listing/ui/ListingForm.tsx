import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import {
  findFlags,
  saveListingDraft,
  sellerCredits,
  submitListing,
  useMarketAccount,
  withoutFlags,
  type ListingDraft,
} from '@/entities/market'
import {
  Checkbox,
  FieldLabel,
  Notice,
  SegmentedControl,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  Stepper,
  TextField,
  Textarea,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import type { ListingSource } from '../model/source'

/** Guide: before anything goes to the shelf, the owner reads exactly what will — the public copy —
 *  beside the original it was made from. The author's own phrases are already out; what still
 *  LOOKS like an address, a phone number or a link is marked by its shape alone and the owner
 *  decides each; names and personal remarks they read for themselves. Then the shelf name, the
 *  price in steps of 10 with the seller's share, and the promise that nothing was copied. */
export function ListingForm({
  source,
  onSubmitted,
}: {
  source: ListingSource
  onSubmitted: (listingId: string) => void
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const id = useId()
  const key = `${source.kind}:${source.id}`
  const stored = useMarketAccount(ownerId).drafts[key]
  const draft: ListingDraft = stored ?? {
    intro: source.summary,
    displayName: '',
    paid: false,
    price: 20,
    decisions: {},
  }
  const set = (change: Partial<ListingDraft>) =>
    saveListingDraft(ownerId, key, { ...draft, ...change })
  const [view, setView] = useState<'original' | 'public'>('public')
  const [agreed, setAgreed] = useState(false)
  const kept = source.lines.filter((line) => !line.removed)
  const removedCount = source.lines.filter((line) => line.removed).length
  const flags = findFlags([...kept.map((line) => line.text), draft.intro].join('\n')).filter(
    (flag, index, all) => all.findIndex((other) => other.id === flag.id) === index,
  )
  const undecided = flags.some((flag) => !draft.decisions[flag.id])
  const removedFlags = flags.filter((flag) => draft.decisions[flag.id] === 'remove')
  const keptFlags = flags.filter((flag) => draft.decisions[flag.id] === 'keep')
  const publicText = (text: string) => withoutFlags(text, removedFlags)
  const reason = undecided ? t('submit.undecided') : !agreed ? t('submit.agreeRequired') : ''
  const lineLabel = (line: ListingSource['lines'][number]) =>
    line.role === 'photo' ? t('submit.photoLine', { count: line.count ?? 1 }) : line.text

  return (
    <form
      className="flex flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        if (reason) return
        onSubmitted(
          submitListing(ownerId, {
            kind: source.kind,
            sourceId: source.id,
            sourceName: source.name,
            displayName: draft.displayName.trim(),
            price: draft.paid ? draft.price : 0,
            summary: publicText(draft.intro),
            category: source.category,
            parts: source.parts,
            look: source.look,
            kept: keptFlags.map((flag) => t(`submit.fixReason.${flag.kind}`, { text: flag.text })),
          }),
        )
      }}
    >
      <div className="flex flex-col gap-6 pb-8">
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('submit.lead')}
        </Typography>

        <SegmentedControl<'original' | 'public'>
          value={view}
          options={[
            { value: 'original', label: t('submit.view.original') },
            { value: 'public', label: t('submit.view.public') },
          ]}
          onChange={setView}
          ariaLabel={t('submit.viewAria')}
        />
        <section className="bg-card-bg flex flex-col gap-1 rounded-xl px-4 py-3 shadow-sm">
          {source.kind === 'style' ? (
            <Typography variant="body" as="p">
              {t('submit.styleLine')}
            </Typography>
          ) : (
            <ul className="divide-divider divide-y">
              {source.lines
                .filter((line) => view === 'original' || !line.removed)
                .map((line, index) => (
                  <li
                    key={index}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2"
                  >
                    <span
                      className={typographyStyles({
                        variant: 'body',
                        className: line.removed ? 'text-content-tertiary line-through' : undefined,
                      })}
                    >
                      {view === 'public' ? publicText(lineLabel(line)) : lineLabel(line)}
                    </span>
                    <Typography variant="meta" as="span">
                      {line.removed ? t('submit.removedMark') : t(`submit.lines.${line.role}`)}
                    </Typography>
                  </li>
                ))}
            </ul>
          )}
          <div className="border-divider mt-2 flex flex-col gap-2 border-t pt-3">
            <FieldLabel htmlFor={`${id}-intro`}>{t('submit.intro')}</FieldLabel>
            {view === 'original' ? (
              <Textarea
                id={`${id}-intro`}
                rows={2}
                autoGrow
                value={draft.intro}
                maxLength={120}
                onChange={(event) => set({ intro: event.target.value })}
              />
            ) : (
              <Typography variant="body" as="p" id={`${id}-intro`}>
                {publicText(draft.intro)}
              </Typography>
            )}
            <Typography variant="meta" as="p">
              {t('submit.introHelp')}
            </Typography>
          </div>
        </section>

        <dl className="grid gap-2">
          <div className="flex flex-wrap gap-x-3">
            <dt className={typographyStyles({ variant: 'label' })}>{t('submit.removed')}</dt>
            <dd className={typographyStyles({ variant: 'body' })}>
              {removedCount > 0
                ? t('submit.removedValue', { count: removedCount })
                : t('submit.removedNone')}
            </dd>
          </div>
          <Typography variant="meta" as="p">
            {t('submit.notFollowing')}
          </Typography>
        </dl>

        <section aria-labelledby={`${id}-flags`} className="flex flex-col gap-2">
          <Typography variant="label" as="h3" id={`${id}-flags`}>
            {t('submit.flagsTitle', { count: flags.length })}
          </Typography>
          <Typography variant="meta" as="p">
            {flags.length > 0 ? t('submit.flagsHelp') : t('submit.flagsNone')}
          </Typography>
          {flags.length > 0 && (
            <ul className="bg-card-bg divide-divider divide-y overflow-hidden rounded-xl shadow-sm">
              {flags.map((flag) => {
                const label = t(`submit.flag.${flag.kind}`, { text: flag.text })
                return (
                  <li key={flag.id} className="flex flex-col gap-2 px-4 py-3">
                    <Typography variant="body" as="span">
                      {label}
                    </Typography>
                    <SegmentedControl<'remove' | 'keep'>
                      size="compact"
                      value={draft.decisions[flag.id] ?? ('' as 'remove')}
                      options={[
                        { value: 'remove', label: t('submit.remove') },
                        { value: 'keep', label: t('submit.keep') },
                      ]}
                      onChange={(choice) =>
                        set({ decisions: { ...draft.decisions, [flag.id]: choice } })
                      }
                      ariaLabel={label}
                    />
                  </li>
                )
              })}
            </ul>
          )}
          <Notice tone="info">{t('submit.readYourself')}</Notice>
        </section>

        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={`${id}-name`}>{t('submit.displayName')}</FieldLabel>
          <TextField
            id={`${id}-name`}
            value={draft.displayName}
            maxLength={20}
            placeholder={t('submit.displayNamePlaceholder')}
            onChange={(event) => set({ displayName: event.target.value })}
          />
        </div>

        <section aria-labelledby={`${id}-price`} className="flex flex-col gap-2">
          <Typography variant="label" as="h3" id={`${id}-price`}>
            {t('submit.price')}
          </Typography>
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl<'free' | 'paid'>
              value={draft.paid ? 'paid' : 'free'}
              options={[
                { value: 'free', label: t('submit.priceMode.free') },
                { value: 'paid', label: t('submit.priceMode.paid') },
              ]}
              onChange={(mode) => set({ paid: mode === 'paid' })}
              ariaLabel={t('submit.price')}
              className="w-auto"
            />
            {draft.paid && (
              <Stepper
                label={t('submit.price')}
                value={draft.price / 10}
                min={1}
                max={10}
                decrementLabel={t('submit.lower')}
                incrementLabel={t('submit.higher')}
                formatValue={(value) => t('submit.priceValue', { count: value * 10 })}
                onChange={(value) => set({ price: value * 10 })}
              />
            )}
          </div>
          {draft.paid && (
            <Typography variant="meta" as="p">
              {t('submit.priceHelp', { seller: sellerCredits(draft.price) })} ·{' '}
              {t('submit.priceSplit')}
            </Typography>
          )}
        </section>

        <Typography variant="meta" as="p">
          {t('submit.afterStates')}
        </Typography>
        <label className="flex min-h-11 items-center gap-3">
          <Checkbox checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          <span className={typographyStyles({ variant: 'body' })}>{t('submit.agree')}</span>
        </label>
      </div>
      <StepBar>
        {reason && <StepBarReason id={`${id}-reason`}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            type="submit"
            disabled={!!reason}
            aria-describedby={reason ? `${id}-reason` : undefined}
          >
            {t('submit.apply')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </form>
  )
}
