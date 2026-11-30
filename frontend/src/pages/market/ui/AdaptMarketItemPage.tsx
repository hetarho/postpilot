import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from '@tanstack/react-router'
import {
  CollagePreview,
  CollageStructureFields,
  pickStructure,
  saveCollageTemplate,
  structureChanges,
  useCollageText,
  type CollageStructure,
} from '@/entities/collage'
import {
  TemplateStructureFields,
  TemplateStructurePreview,
  copyTemplateStructure,
  saveTakenTemplate,
  templateChanges,
  useChangeText,
  useMarketItem,
  type MarketItem,
  type TemplateStructure,
} from '@/entities/market'
import {
  FieldLabel,
  Notice,
  PageFrame,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  TitleRow,
  Typography,
} from '@/shared/ui'

/** 5-5 내 용도에 맞추기 — the one way to take a market item: say what it is for, change its
 *  structure in at least one place (cells, their names, questions or order, the title's place;
 *  for a post structure, its 자리, order, questions or repeats) and save it as an independent copy
 *  of one's own. A copy that only renames is not saved. */
export function AdaptMarketItemPage() {
  const { itemId } = useParams({ strict: false }) as { itemId?: string }
  const item = useMarketItem(itemId)
  const { t } = useTranslation('market')
  if (!item)
    return (
      <PageFrame width="prose">
        <Notice tone="danger" role="alert" className="mt-4">
          {t('detail.notFound')}
        </Notice>
      </PageFrame>
    )
  return <AdaptForm key={item.id} item={item} />
}

function AdaptForm({ item }: { item: MarketItem }) {
  const { t } = useTranslation(['market', 'covers'])
  const navigate = useNavigate()
  const changeText = useChangeText()
  const collageText = useCollageText()
  const ids = { purpose: useId(), name: useId(), bar: useId() }
  const [purpose, setPurpose] = useState('')
  const [name, setName] = useState(item.name)
  const [collage, setCollage] = useState<CollageStructure | undefined>(() =>
    item.collage ? pickStructure(item.collage) : undefined,
  )
  const [template, setTemplate] = useState<TemplateStructure | undefined>(() =>
    item.template ? copyTemplateStructure(item.template) : undefined,
  )
  const changes =
    item.collage && collage
      ? structureChanges(item.collage, collage)
      : item.template && template
        ? templateChanges(item.template, template)
        : []
  const reason = !purpose.trim()
    ? t('adapt.purposeRequired')
    : changes.length === 0
      ? name.trim() !== item.name
        ? t('adapt.nameOnly')
        : t('adapt.changeRequired')
      : !name.trim()
        ? t('adapt.nameRequired')
        : collage?.cells.some((cell) => !cell.name.trim()) ||
            template?.slots.some((slot) => !slot.name.trim())
          ? t('adapt.partNameRequired')
          : undefined
  const save = () => {
    if (collage) {
      const id = saveCollageTemplate({
        ...collage,
        name: name.trim(),
        purpose: purpose.trim(),
        origin: {
          itemId: item.id,
          name: item.name,
          nickname: item.nickname,
          reshare: item.reshare,
        },
      })
      void navigate({ to: '/thumbnails', search: { saved: id } })
    } else if (template) {
      saveTakenTemplate({
        name: name.trim(),
        purpose: purpose.trim(),
        itemId: item.id,
        originName: item.name,
        nickname: item.nickname,
        structure: template,
      })
      void navigate({ to: '/market', search: { tab: 'kept' } })
    }
  }
  return (
    <PageFrame width="prose" className="flex flex-1 flex-col pb-0 sm:pb-0">
      <TitleRow>
        <Typography variant="largeTitle" as="h1">
          {t('adapt.title')}
        </Typography>
      </TitleRow>
      <Typography variant="body" as="p" className="text-content-secondary mt-1">
        {t('adapt.from', {
          name: item.name,
          kind: t(`kinds.${item.kind}`),
          nickname: item.nickname,
        })}
      </Typography>
      <Notice tone="info" role="status" className="mt-4">
        {t('adapt.rule')}
      </Notice>

      <div className="mt-6 flex flex-col gap-2">
        <FieldLabel htmlFor={ids.purpose}>{t('adapt.purpose')}</FieldLabel>
        <TextField
          id={ids.purpose}
          value={purpose}
          maxLength={30}
          placeholder={
            item.kind === 'collage' ? t('adapt.purposeCollage') : t('adapt.purposeTemplate')
          }
          onChange={(event) => setPurpose(event.target.value)}
        />
      </div>

      <div className="mx-auto mt-6 w-full max-w-xs">
        {collage ? (
          <CollagePreview
            structure={collage}
            titlePlaceholder={t('collage.titleSlot', { ns: 'covers' })}
            label={collageText.structureLabel(name, collage)}
          />
        ) : (
          template && (
            <TemplateStructurePreview
              structure={template}
              label={t('template.aria', {
                name,
                slots: template.slots.map((slot) => slot.name).join(' · '),
              })}
            />
          )
        )}
      </div>

      <div className="mt-6">
        {collage ? (
          <CollageStructureFields value={collage} onChange={setCollage} detail="adapt" />
        ) : (
          template && <TemplateStructureFields value={template} onChange={setTemplate} />
        )}
      </div>

      <section aria-label={t('adapt.changesAria')} className="mt-6">
        <Typography variant="body" as="p" role="status">
          {changes.length > 0
            ? t('adapt.changes', { list: changeText.all(changes, item.kind).join(' · ') })
            : t('adapt.noChanges')}
        </Typography>
      </section>

      <div className="mt-6 flex flex-col gap-2">
        <FieldLabel htmlFor={ids.name}>{t('adapt.name')}</FieldLabel>
        <TextField
          id={ids.name}
          value={name}
          maxLength={20}
          onChange={(event) => setName(event.target.value)}
        />
        <Typography variant="meta" as="p">
          {t('adapt.copyNote')}
        </Typography>
      </div>

      <StepBar ariaLabel={t('adapt.barAria')}>
        {reason && <StepBarReason id={ids.bar}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            aria-describedby={reason ? ids.bar : undefined}
            onClick={save}
          >
            {item.kind === 'collage' ? t('adapt.saveCollage') : t('adapt.saveTemplate')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </PageFrame>
  )
}
