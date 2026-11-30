import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { CoverArt, useCoverFrames, type CoverFrame } from '@/entities/cover'
import {
  MARKET_CATEGORIES,
  MY_CREATOR_ID,
  sellerCredits,
  usePublicProfile,
  validPrice,
  type Listing,
  type MarketCategory,
} from '@/entities/market'
import { useSession } from '@/entities/session'
import { TemplatePreview, useTemplates, type Template } from '@/entities/template'
import {
  fixedPhraseCount,
  publicMarks,
  publicTexts,
  publishFrame,
  type PublicTexts,
} from '@/features/publish-listing'
import {
  Button,
  ChipToggle,
  FieldLabel,
  ListEmptyState,
  Listbox,
  PageFrame,
  SegmentedControl,
  Sheet,
  StepBar,
  StepBarActions,
  StepBarReason,
  TextField,
  Typography,
  typographyStyles,
} from '@/shared/ui'
import { ListingPreview, ListingRow, ListingRows } from '@/widgets/market-shelf'

const ALL = ['color', 'ornament', 'layout'] as const

/** 4-6 공개 준비 — from 마켓's 공유 시작 or a frame's 공유 menu. The owner's original stays private;
 *  what goes up is a public copy holding only what is chosen here. The app marks the shapes it can
 *  find — a phone number, an address, a link — and leaves a template's fixed phrases blank; the
 *  rest the owner reads themselves. Each reference image is confirmed as theirs and free of people,
 *  shops, products and logos before anything goes public. */
export function PublishPage() {
  const { t } = useTranslation('market')
  const search = useSearch({ strict: false }) as { item?: string }
  const frames = useCoverFrames().filter((frame) => frame.source.kind === 'own')
  const [itemId, setItemId] = useState(search.item)
  const frame = frames.find((each) => each.id === itemId) ?? frames[0]
  if (!frame)
    return (
      <PageFrame width="prose">
        <ListEmptyState>{t('publish.noItem')}</ListEmptyState>
      </PageFrame>
    )
  return <PublishForm key={frame.id} frame={frame} frames={frames} onItem={(id) => setItemId(id)} />
}

function PublishForm({
  frame,
  frames,
  onItem,
}: {
  frame: CoverFrame
  frames: readonly CoverFrame[]
  onItem: (id: string) => void
}) {
  const { t } = useTranslation('market')
  const navigate = useNavigate()
  const { user } = useSession()
  const profile = usePublicProfile()
  const { templates } = useTemplates(user?.id ?? '')
  const template: Template | undefined = frame.pairedTemplate?.confirmed
    ? templates.find((each) => each.id === frame.pairedTemplate?.id)
    : undefined
  const [name, setName] = useState(profile?.name ?? '')
  const [intro, setIntro] = useState(profile?.intro ?? '')
  const [rights, setRights] = useState<Record<string, { own: boolean; clean: boolean }>>({})
  const [decisions, setDecisions] = useState<Record<string, 'remove' | 'keep'>>({})
  const [pricing, setPricing] = useState<'free' | 'paid'>('paid')
  const [price, setPrice] = useState('30')
  const [categories, setCategories] = useState<MarketCategory[]>([])
  const [sheet, setSheet] = useState<'public' | 'preview' | null>(null)
  const [attempted, setAttempted] = useState(false)
  const ids = { name: useId(), intro: useId(), item: useId(), price: useId(), reason: useId() }
  const publicId = useId()
  const previewId = useId()

  const texts: PublicTexts = {
    memo: [frame.memo, frame.avoid].filter(Boolean).join(' '),
    intro,
    description: template?.description ?? '',
    body: template?.body ?? '',
  }
  const marks = publicMarks(texts)
  const removed = marks.filter((mark) => decisions[mark.text] === 'remove')
  const copy = publicTexts(texts, removed)
  const fixed = template ? fixedPhraseCount(template.body) : 0
  const amount = pricing === 'free' ? 0 : Number(price)
  const priceOk = pricing === 'free' || validPrice(amount)

  const reasons = [
    !name.trim() && t('publish.need.name'),
    frame.references.some(
      (reference) => !rights[reference.id]?.own || !rights[reference.id]?.clean,
    ) && t('publish.need.rights'),
    marks.some((mark) => !decisions[mark.text]) && t('publish.need.marks'),
    !priceOk && t('publish.need.price'),
  ].filter(Boolean) as string[]

  const draft: Listing = {
    id: 'preview',
    creatorId: MY_CREATOR_ID,
    name: frame.name,
    kind: template ? 'set' : 'thumbnail',
    price: priceOk ? amount : 0,
    version: 1,
    changeNote: '',
    categories,
    publishedAt: new Date().toISOString(),
    received: 0,
    thumbnail: {
      name: frame.name,
      look: frame.look,
      variants: frame.references.map((reference) => reference.variant),
      layouts: frame.layouts,
      memo: copy.memo,
    },
    template: template && {
      name: template.name,
      description: copy.description,
      titleArea: template.titleArea,
      body: copy.body,
    },
    usage: { summary: '', details: [] },
  }

  const submit = () => {
    setAttempted(true)
    if (reasons.length) return
    const listing = publishFrame({
      profile: { name: name.trim(), intro: copy.intro },
      frame,
      template: template && { name: template.name, titleArea: template.titleArea },
      texts: copy,
      price: amount,
      categories,
    })
    void navigate({
      to: '/market/items/$listingId',
      params: { listingId: listing.id },
      search: { published: 1 },
      replace: true,
    })
  }

  const confirmChip = (referenceId: string, key: 'own' | 'clean', label: string) => {
    const on = !!rights[referenceId]?.[key]
    return (
      <span className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
        <span className={typographyStyles({ variant: 'body', className: 'min-w-0 flex-1' })}>
          {label}
        </span>
        <ChipToggle
          pressed={on}
          aria-label={`${label} · ${t(on ? 'publish.confirmed' : 'publish.confirm')}`}
          onClick={() =>
            setRights((current) => ({
              ...current,
              [referenceId]: {
                ...(current[referenceId] ?? { own: false, clean: false }),
                [key]: !on,
              },
            }))
          }
        >
          {t(on ? 'publish.confirmed' : 'publish.confirm')}
        </ChipToggle>
      </span>
    )
  }

  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pb-0"
      title={
        <Typography variant="title" as="h1" className="text-right">
          {t('publish.title')}
        </Typography>
      }
    >
      <div className="flex flex-col gap-7 pb-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <FieldLabel htmlFor={ids.name}>{t('publish.name')}</FieldLabel>
            <TextField
              id={ids.name}
              value={name}
              placeholder={t('publish.namePlaceholder')}
              aria-invalid={attempted && !name.trim()}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <FieldLabel htmlFor={ids.intro}>{t('publish.intro')}</FieldLabel>
            <TextField
              id={ids.intro}
              value={intro}
              placeholder={t('publish.introPlaceholder')}
              onChange={(event) => setIntro(event.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-2">
          <FieldLabel htmlFor={ids.item} id={`${ids.item}-label`}>
            {t('publish.item')}
          </FieldLabel>
          <Listbox
            id={ids.item}
            aria-labelledby={`${ids.item}-label`}
            value={frame.id}
            options={frames.map((each) => ({
              value: each.id,
              label: each.pairedTemplate?.confirmed
                ? t('publish.itemSet', { name: each.name })
                : t('publish.itemThumbnail', { name: each.name }),
            }))}
            onChange={onItem}
          />
        </div>

        <fieldset className="grid gap-3">
          <legend className={typographyStyles({ variant: 'label', className: 'mb-1' })}>
            {t('publish.references', { count: frame.references.length })}
          </legend>
          {frame.references.map((reference, index) => (
            <div key={reference.id} className="flex items-start gap-3">
              <span className="w-16 shrink-0">
                <CoverArt
                  look={frame.look}
                  variant={reference.variant}
                  ratio="1:1"
                  follow={ALL}
                  label={t('publish.referenceAria', { index: index + 1 })}
                  className="rounded-md shadow-none"
                />
              </span>
              <span className="grid min-w-0 flex-1">
                <span className={typographyStyles({ variant: 'meta' })}>[{index + 1}]</span>
                {confirmChip(reference.id, 'own', t('publish.own'))}
                {confirmChip(reference.id, 'clean', t('publish.clean'))}
              </span>
            </div>
          ))}
        </fieldset>

        {template && (
          <Typography variant="body" as="p">
            {fixed ? t('publish.fixed', { count: fixed }) : t('publish.fixedNone')}
          </Typography>
        )}

        {marks.length > 0 && (
          <ul className="grid gap-3">
            {marks.map((mark) => (
              <li key={mark.text} className="grid gap-2">
                <Typography variant="body" as="p">
                  {t('publish.mark', { text: mark.text, kind: t(`mark.${mark.kind}`) })}
                </Typography>
                <div className="flex gap-2">
                  {(['remove', 'keep'] as const).map((choice) => (
                    <ChipToggle
                      key={choice}
                      pressed={decisions[mark.text] === choice}
                      onClick={() =>
                        setDecisions((current) => ({ ...current, [mark.text]: choice }))
                      }
                    >
                      {t(`publish.${choice}`)}
                    </ChipToggle>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Typography variant="body" as="p" className="min-w-0 flex-1">
            {t('publish.readRest')}
          </Typography>
          <Button variant="secondary" onClick={() => setSheet('public')}>
            {t('publish.readPublic')}
          </Button>
        </div>

        <div className="grid gap-1">
          <span className={typographyStyles({ variant: 'label' })}>{t('publish.private')}</span>
          <Typography variant="meta" as="p">
            {t('publish.privateList')}
          </Typography>
        </div>

        <fieldset>
          <legend className={typographyStyles({ variant: 'label', className: 'mb-2' })}>
            {t('publish.categories')}
          </legend>
          <div className="flex flex-wrap gap-2">
            {MARKET_CATEGORIES.map((each) => (
              <ChipToggle
                key={each}
                pressed={categories.includes(each)}
                onClick={() =>
                  setCategories((current) =>
                    current.includes(each)
                      ? current.filter((one) => one !== each)
                      : [...current, each],
                  )
                }
              >
                {t(`category.${each}`)}
              </ChipToggle>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-2">
          <span className={typographyStyles({ variant: 'label' })}>{t('publish.price')}</span>
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl
              size="compact"
              value={pricing}
              onChange={(value: 'free' | 'paid') => setPricing(value)}
              options={(['free', 'paid'] as const).map((value) => ({
                value,
                label: t(`publish.${value}`),
              }))}
              ariaLabel={t('publish.price')}
            />
            {pricing === 'paid' && (
              <span className="flex items-center gap-2">
                <label htmlFor={ids.price} className="sr-only">
                  {t('publish.priceField')}
                </label>
                <TextField
                  id={ids.price}
                  type="number"
                  inputMode="numeric"
                  min={10}
                  step={10}
                  value={price}
                  aria-invalid={!priceOk}
                  onChange={(event) => setPrice(event.target.value)}
                  className="w-24"
                />
                <span className={typographyStyles({ variant: 'body' })}>{t('publish.unit')}</span>
              </span>
            )}
          </div>
          {pricing === 'paid' && (
            <Typography variant="meta" as="p" role="status">
              {priceOk
                ? t('publish.priceHelp', { count: sellerCredits(amount) })
                : t('publish.priceInvalid')}
            </Typography>
          )}
        </div>

        <Button variant="secondary" className="w-fit" onClick={() => setSheet('preview')}>
          {t('publish.preview')}
        </Button>
      </div>

      <StepBar ariaLabel={t('publish.title')} className="mt-auto">
        {attempted && reasons[0] && <StepBarReason id={ids.reason}>{reasons[0]}</StepBarReason>}
        <StepBarActions>
          <Button
            variant="cta"
            size="hero"
            className="min-w-0 flex-1"
            aria-describedby={attempted && reasons[0] ? ids.reason : undefined}
            onClick={submit}
          >
            {t('publish.submit')}
          </Button>
        </StepBarActions>
      </StepBar>

      <Sheet
        open={sheet === 'public'}
        labelledBy={publicId}
        onClose={() => setSheet(null)}
        size="wide"
        header={
          <Typography variant="title" as="h2" id={publicId} className="px-5 pt-5 sm:px-6">
            {t('publish.publicTitle')}
          </Typography>
        }
        bodyClassName="px-5 pb-6 sm:px-6"
      >
        <dl className="grid gap-4">
          <div className="grid gap-1">
            <dt className={typographyStyles({ variant: 'label' })}>{t('publish.name')}</dt>
            <dd className={typographyStyles({ variant: 'body' })}>{name || '—'}</dd>
            {copy.intro && <dd className={typographyStyles({ variant: 'meta' })}>{copy.intro}</dd>}
          </div>
          <div className="grid gap-2">
            <dt className={typographyStyles({ variant: 'label' })}>{t('publish.item')}</dt>
            <dd className="flex gap-2">
              {frame.references.map((reference, index) => (
                <span key={reference.id} className="w-20">
                  <CoverArt
                    look={frame.look}
                    variant={reference.variant}
                    ratio="1:1"
                    follow={ALL}
                    label={t('publish.referenceAria', { index: index + 1 })}
                    className="rounded-md shadow-none"
                  />
                </span>
              ))}
            </dd>
          </div>
          {copy.memo && (
            <div className="grid gap-1">
              <dt className={typographyStyles({ variant: 'label' })}>{t('publish.publicMemo')}</dt>
              <dd className={typographyStyles({ variant: 'body' })}>{copy.memo}</dd>
            </div>
          )}
          {template && (
            <div className="grid gap-2">
              <dt className={typographyStyles({ variant: 'label' })}>
                {t('publish.publicTemplate')}
              </dt>
              <dd>
                <TemplatePreview titleArea={template.titleArea} body={copy.body} />
              </dd>
            </div>
          )}
        </dl>
      </Sheet>
      <Sheet
        open={sheet === 'preview'}
        labelledBy={previewId}
        onClose={() => setSheet(null)}
        header={
          <Typography variant="title" as="h2" id={previewId} className="px-5 pt-5 sm:px-6">
            {t('publish.previewTitle')}
          </Typography>
        }
        bodyClassName="px-5 pb-6 sm:px-6"
      >
        <div inert className="grid gap-4">
          <ListingPreview listing={draft} className="mx-auto w-48" />
          <ListingRows>
            <ListingRow listing={draft} creatorName={name || '—'} />
          </ListingRows>
        </div>
      </Sheet>
    </PageFrame>
  )
}
