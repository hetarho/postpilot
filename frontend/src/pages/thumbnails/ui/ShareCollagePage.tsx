import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Eye, GitCompare, ShieldCheck } from 'lucide-react'
import {
  CollagePreview,
  CollageStructureFields,
  markCollageShared,
  pickStructure,
  structureChanges,
  useCollageTemplate,
  useCollageText,
  type CollageStructure,
  type CollageTemplate,
} from '@/entities/collage'
import {
  MarketItemStructure,
  personalMarks,
  publishItem,
  useChangeText,
  useMarketItem,
  useMarketNickname,
  type PersonalMark,
} from '@/entities/market'
import {
  Badge,
  Button,
  Checkbox,
  FieldLabel,
  Notice,
  PageFrame,
  Sheet,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  TitleRow,
  Typography,
  buttonStyles,
} from '@/shared/ui'

/** 5-6 변형 공개 (내 조합 → 장터에 나누기): a template shared as a PUBLIC COPY, the original
 *  staying private. A template taken from the market is shared as a variant of its original —
 *  only when that original allowed a changed copy to be shared again — with why it was changed;
 *  one of the owner's own goes up as a new original, with no origin line. Before it goes, the
 *  owner reads the public copy themselves: the app marks only what is shaped like an address, a
 *  phone number or a link, and nothing but the structure travels (no photo, title or caption). */
export function ShareCollagePage() {
  const { templateId } = useParams({ strict: false }) as { templateId?: string }
  const template = useCollageTemplate(templateId)
  const { t } = useTranslation('covers')
  if (!template)
    return (
      <PageFrame width="prose">
        <Notice tone="danger" role="alert" className="mt-4">
          {t('editor.notFound')}
        </Notice>
      </PageFrame>
    )
  return <ShareForm key={template.id} template={template} />
}

function ShareForm({ template }: { template: CollageTemplate }) {
  const { t } = useTranslation(['covers', 'market'])
  const navigate = useNavigate()
  const collageText = useCollageText()
  const changeText = useChangeText()
  const origin = template.origin
  const originItem = useMarketItem(origin?.itemId)
  const storedNickname = useMarketNickname()
  const [nickname, setNickname] = useState(storedNickname)
  const [reason, setReason] = useState('')
  const [name, setName] = useState(template.name)
  const [copy, setCopy] = useState<CollageStructure>(() => pickStructure(template))
  const [reshare, setReshare] = useState(false)
  const [read, setRead] = useState(false)
  const [sheet, setSheet] = useState<'copy' | 'compare' | 'preview'>()
  const ids = { reason: useId(), name: useId(), nickname: useId(), bar: useId() }
  const blocked = origin && !origin.reshare
  const changes = originItem?.collage ? structureChanges(originItem.collage, copy) : []
  const marks = copyMarks(copy)
  const holdReason = blocked
    ? t('share.blocked')
    : origin && !reason.trim()
      ? t('share.reasonRequired')
      : !name.trim() || !nickname.trim()
        ? t('share.nameRequired')
        : !read
          ? t('share.readRequired')
          : undefined
  const publish = () => {
    const id = publishItem({
      kind: 'collage',
      name: name.trim(),
      headline: origin ? (changes[0] && changeText.one(changes[0], 'collage')) || name.trim() : '',
      nickname: nickname.trim(),
      originId: origin?.itemId,
      reason: origin ? reason.trim() : '',
      changes,
      reshare,
      collage: copy,
    })
    markCollageShared(template.id, id)
    void navigate({ to: '/market/$itemId', params: { itemId: id }, search: { published: 1 } })
  }
  return (
    <PageFrame width="prose" className="flex flex-1 flex-col pb-0 sm:pb-0">
      <TitleRow>
        <Typography variant="largeTitle" as="h1">
          {origin ? t('share.titleVariant') : t('share.titleOriginal')}
        </Typography>
      </TitleRow>
      <Typography variant="body" as="p" className="text-content-secondary mt-2">
        {t('share.lead', { name: template.name })}
      </Typography>

      {origin ? (
        <section aria-label={t('share.originAria')} className="mt-6 flex flex-col gap-2">
          <Row label={t('share.origin')}>
            {t('share.originValue', { name: origin.name, nickname: origin.nickname })}
          </Row>
          {blocked ? (
            <Notice tone="danger" role="alert">
              {t('share.blockedNotice', { nickname: origin.nickname })}
            </Notice>
          ) : (
            <Typography variant="meta" as="p" className="flex items-center gap-1.5">
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t('share.reshareAllowed', { nickname: origin.nickname })}
            </Typography>
          )}
        </section>
      ) : (
        <Notice tone="info" role="status" className="mt-6">
          {t('share.newOriginal')}
        </Notice>
      )}

      {origin && (
        <div className="mt-6 flex flex-col gap-2">
          <FieldLabel htmlFor={ids.reason}>{t('share.reason')}</FieldLabel>
          <TextField
            id={ids.reason}
            value={reason}
            maxLength={40}
            placeholder={t('share.reasonPlaceholder')}
            disabled={blocked}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
      )}
      <div className="mt-6 flex flex-col gap-2">
        <FieldLabel htmlFor={ids.name}>{t('share.name')}</FieldLabel>
        <TextField
          id={ids.name}
          value={name}
          maxLength={20}
          disabled={blocked}
          onChange={(event) => setName(event.target.value)}
        />
      </div>

      {origin && (
        <section aria-label={t('share.changesAria')} className="mt-6 flex flex-col gap-2">
          <Typography variant="label" as="h2">
            {t('share.changes')}
          </Typography>
          <Typography variant="body" as="p">
            {changes.length > 0
              ? changeText.all(changes, 'collage').join(' · ')
              : t('share.noChanges')}
          </Typography>
          <Button variant="secondary" className="self-start" onClick={() => setSheet('compare')}>
            <GitCompare aria-hidden="true" className="size-4" />
            {t('share.compare')}
          </Button>
        </section>
      )}

      <section aria-label={t('share.privateAria')} className="mt-8 flex flex-col gap-3">
        <Row label={t('share.notTravelling')}>{t('share.notTravellingValue')}</Row>
        <Typography variant="body" as="p">
          {t('share.readYourself')}
        </Typography>
        {marks.length > 0 && (
          <Notice tone="warning" role="status">
            {t('share.marksFound', {
              found: marks.length,
              list: marks.map((mark) => mark.text).join(', '),
            })}
          </Notice>
        )}
        <Button variant="secondary" className="self-start" onClick={() => setSheet('copy')}>
          <Eye aria-hidden="true" className="size-4" />
          {t('share.openCopy')}
        </Button>
        <label className="flex min-h-11 items-center gap-3">
          <Checkbox
            checked={read}
            disabled={blocked}
            onChange={(event) => setRead(event.target.checked)}
          />
          <Typography variant="body" as="span">
            {t('share.readDone')}
          </Typography>
        </label>
      </section>

      <section aria-label={t('share.optionsAria')} className="mt-6 flex flex-col gap-4">
        <label className="flex min-h-11 items-center gap-3">
          <Checkbox
            checked={reshare}
            disabled={blocked}
            onChange={(event) => setReshare(event.target.checked)}
          />
          <Typography variant="body" as="span">
            {t('share.reshare')}
          </Typography>
        </label>
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor={ids.nickname}>{t('share.nickname')}</FieldLabel>
          <TextField
            id={ids.nickname}
            value={nickname}
            maxLength={12}
            disabled={blocked}
            onChange={(event) => setNickname(event.target.value)}
          />
          <Typography variant="meta" as="p">
            {t('share.nicknameHelp')}
          </Typography>
        </div>
        <Button variant="secondary" className="self-start" onClick={() => setSheet('preview')}>
          {t('share.preview')}
        </Button>
      </section>

      <StepBar ariaLabel={t('share.barAria')}>
        {holdReason && <StepBarReason id={ids.bar}>{holdReason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!holdReason}
            aria-describedby={holdReason ? ids.bar : undefined}
            onClick={publish}
          >
            {origin ? t('share.publishVariant') : t('share.publishOriginal')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>

      <Sheet
        open={sheet === 'copy'}
        label={t('share.copyTitle')}
        onClose={() => setSheet(undefined)}
        header={
          <Typography variant="title" as="h2" className="mb-2">
            {t('share.copyTitle')}
          </Typography>
        }
        footer={<SheetDone onDone={() => setSheet(undefined)} />}
      >
        <div className="flex flex-col gap-4">
          <Typography variant="body" as="p" className="text-content-secondary">
            {t('share.copyHelp')}
          </Typography>
          <MarkList structure={copy} />
          <CollageStructureFields
            value={copy}
            onChange={(next) => {
              setCopy(next)
              setRead(false)
            }}
          />
        </div>
      </Sheet>

      <Sheet
        open={sheet === 'compare'}
        label={t('share.compare')}
        onClose={() => setSheet(undefined)}
        size="wide"
        header={
          <Typography variant="title" as="h2" className="mb-2">
            {t('share.compare')}
          </Typography>
        }
        footer={<SheetDone onDone={() => setSheet(undefined)} />}
      >
        <div className="grid grid-cols-2 gap-4">
          <figure className="flex min-w-0 flex-col gap-2">
            {originItem ? (
              <MarketItemStructure item={originItem} />
            ) : (
              <Typography variant="meta" as="p">
                {t('share.originMissing')}
              </Typography>
            )}
            <Typography variant="label" as="figcaption">
              {t('share.originSide', { name: origin?.name ?? '' })}
            </Typography>
            {originItem?.collage && <CellList structure={originItem.collage} />}
          </figure>
          <figure className="flex min-w-0 flex-col gap-2">
            <CollagePreview
              structure={copy}
              titlePlaceholder={t('collage.titleSlot')}
              label={collageText.structureLabel(name, copy)}
            />
            <Typography variant="label" as="figcaption">
              {t('share.copySide')}
            </Typography>
            <CellList structure={copy} />
          </figure>
        </div>
        <Typography variant="body" as="p" className="mt-4">
          {changes.length > 0
            ? changeText.all(changes, 'collage').join(' · ')
            : t('share.noChanges')}
        </Typography>
      </Sheet>

      <Sheet
        open={sheet === 'preview'}
        label={t('share.preview')}
        onClose={() => setSheet(undefined)}
        header={
          <Typography variant="title" as="h2" className="mb-2">
            {t('share.preview')}
          </Typography>
        }
        footer={<SheetDone onDone={() => setSheet(undefined)} />}
      >
        <div className="flex flex-col gap-3">
          <Typography variant="meta" as="p">
            {t('share.previewHelp')}
          </Typography>
          <div className="mx-auto w-full max-w-60">
            <CollagePreview
              structure={copy}
              titlePlaceholder={t('collage.titleSlot')}
              label={collageText.structureLabel(name, copy)}
            />
          </div>
          <Typography variant="title" as="p">
            {t('share.previewName', {
              name: name || template.name,
              kind: t('kinds.collage', { ns: 'market' }),
            })}
          </Typography>
          <Typography variant="body" as="p">
            {t('byline', { ns: 'market', nickname: nickname || '—' })}
            {origin && ` · ${t('originLine', { ns: 'market', name: origin.name })}`}
          </Typography>
          {origin && changes.length > 0 && (
            <Typography variant="body" as="p">
              {t('share.changesLine', { list: changeText.all(changes, 'collage').join(' · ') })}
            </Typography>
          )}
          {origin && reason.trim() && (
            <Typography variant="body" as="p">
              {t('share.reasonLine', { reason: reason.trim() })}
            </Typography>
          )}
          <span className="flex flex-wrap gap-2">
            <Badge tone="neutral">{t('free', { ns: 'market' })}</Badge>
            {reshare && <Badge tone="accent">{t('share.reshareBadge')}</Badge>}
          </span>
        </div>
      </Sheet>
      {template.sharedAs && (
        <Notice tone="info" role="status" className="order-first mb-4">
          <span className="flex flex-wrap items-center gap-2">
            {t('share.alreadyShared')}
            <Link
              to="/market/$itemId"
              params={{ itemId: template.sharedAs }}
              className={buttonStyles({ variant: 'secondary', size: 'compact' })}
            >
              {t('share.seeShared')}
            </Link>
          </span>
        </Notice>
      )}
    </PageFrame>
  )
}

/** Everything of the public copy a person wrote, each with what the app marked in it. */
function copyMarks(structure: CollageStructure): PersonalMark[] {
  return [
    ...structure.cells.flatMap((cell) => [cell.name, cell.question]),
    structure.titleRule,
    structure.decorNote,
  ].flatMap(personalMarks)
}

function MarkList({ structure }: { structure: CollageStructure }) {
  const { t } = useTranslation('covers')
  const fields = [
    ...structure.cells.flatMap((cell, index) => [
      { where: t('share.where.cellName', { number: index + 1 }), text: cell.name },
      { where: t('share.where.cellQuestion', { number: index + 1 }), text: cell.question },
    ]),
    { where: t('collage.fields.titleRule'), text: structure.titleRule },
    { where: t('collage.fields.decorNote'), text: structure.decorNote },
  ]
  const marked = fields.flatMap((field) =>
    personalMarks(field.text).map((mark) => ({ ...field, mark })),
  )
  if (marked.length === 0)
    return (
      <Notice tone="success" role="status">
        {t('share.noMarks')}
      </Notice>
    )
  return (
    <Notice tone="warning" role="status">
      <span className="flex flex-col gap-1">
        <span>{t('share.marksTitle')}</span>
        <ul className="list-disc pl-5">
          {marked.map((entry, index) => (
            <li key={index}>
              {t('share.markLine', {
                where: entry.where,
                kind: t(`share.markKinds.${entry.mark.kind}`),
                text: entry.mark.text,
              })}
            </li>
          ))}
        </ul>
      </span>
    </Notice>
  )
}

function CellList({ structure }: { structure: CollageStructure }) {
  return (
    <ol className="divide-divider divide-y">
      {structure.cells.map((cell) => (
        <li key={cell.id} className="py-1.5">
          <Typography variant="label" as="span" className="block">
            {cell.name}
          </Typography>
          <Typography variant="meta" as="span" className="block">
            {cell.question}
          </Typography>
        </li>
      ))}
    </ol>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-3">
      <Typography variant="label" as="span">
        {label}
      </Typography>
      <Typography variant="body" as="span">
        {children}
      </Typography>
    </p>
  )
}

function SheetDone({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('covers')
  return (
    <div className="pt-3">
      <Button variant="cta" size="hero" className="w-full" onClick={onDone}>
        {t('share.done')}
      </Button>
    </div>
  )
}
