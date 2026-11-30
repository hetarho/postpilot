import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  LEVELS,
  ModelChoiceList,
  levelOf,
  modelChoiceIssue,
  orderModelsForStage,
  postCreditLabel,
  refKey,
  stagePostFigure,
  useModels,
  useSaveSelection,
  useSelections,
  useStageSelection,
  type CatalogModel,
  type ModelRef,
  type StageName,
} from '@/entities/model-catalog'
import {
  AppFailureMessage,
  Badge,
  Button,
  Notice,
  SegmentedControl,
  Sheet,
  Typography,
  typographyStyles,
} from '@/shared/ui'

/** `grade` is the order the picker opens on and no switch names it: 무료 first, then 가성비 up to
 *  최고, unclassified last (MODEL-96 →MODEL-57). The three named lenses apply only once the owner
 *  picks one. */
type Lens = 'grade' | 'quality' | 'balanced' | 'price'
const NAMED_LENSES = ['quality', 'balanced', 'price'] as const

function levelRank(model: CatalogModel, stage: StageName): number {
  const level = levelOf(model, stage)
  return level === undefined ? -1 : LEVELS.indexOf(level)
}
function credits(model: CatalogModel, stage: StageName): number {
  if (model.access?.[stage]?.grade === 'free') return 0
  return stagePostFigure(model, stage)?.credits ?? Number.POSITIVE_INFINITY
}

/** The stage's models in the order the lens asks for. The opening order is the selectors' shared
 *  grade order. 품질 먼저: highest grade first. 가격 먼저: fewest credits per post first (free
 *  first). 균형: the grade nearest 밸런스 first. Inside one rank the catalog's own order survives
 *  (a stable sort). */
function orderByLens(
  models: readonly CatalogModel[],
  stage: StageName,
  lens: Lens,
): CatalogModel[] {
  if (lens === 'grade') return orderModelsForStage(models, stage)
  const middle = LEVELS.indexOf('balanced')
  const key = (model: CatalogModel) =>
    lens === 'quality'
      ? -levelRank(model, stage)
      : lens === 'price'
        ? credits(model, stage)
        : levelRank(model, stage) < 0
          ? LEVELS.length
          : Math.abs(levelRank(model, stage) - middle)
  // 균형 ties two grades equally near 밸런스; the lower one goes first so each grade stays under
  // one heading (MODEL-96). The ungraded share the last rank, as they do in every other lens.
  const tie = (model: CatalogModel) =>
    lens === 'balanced'
      ? levelRank(model, stage) < 0
        ? LEVELS.length
        : levelRank(model, stage)
      : 0
  return [...models].sort((a, b) => key(a) - key(b) || tie(a) - tie(b))
}

/** A step whose AI the server's catalog does not keep yet — a cover's 구분 장식 — read and chosen
 *  by its caller: the row and the picker are the same, only where the list and the choice come
 *  from differs. Its models carry their grade under `stage`, the stage they are listed through;
 *  `cost` says what one run of it costs, since it is not priced per post. */
export interface StageBinding {
  label: string
  /** One line under the model: what the step sends (사진은 보내지 않아요). */
  note?: string
  models: readonly CatalogModel[]
  selected?: ModelRef
  onPick: (model: CatalogModel) => void
  cost: (model: CatalogModel) => string
}

/** A failed catalog or selections read is its own answer (MODEL-24): neither one may read as
 *  "nothing chosen", and its retry asks both again. */
function useCatalogRead() {
  const models = useModels()
  const selections = useSelections()
  return {
    failed: models.isError || selections.isError,
    retry: () => {
      models.refetch()
      selections.refetch()
    },
  }
}

/** Guide: one stage's AI as a row — the plain name of the stage, the model in use with its grade
 *  and what one post costs — whose 바꾸기 opens the picker as a bottom sheet. The picker is the
 *  shared compact model list under grade headings, opening free first and resorted by what the
 *  owner says matters first (품질 · 균형 · 가격), and a tap saves the choice at once: the same save
 *  the old dropdown made. */
export function StageModelRow({
  stage,
  binding,
}: {
  stage: StageName
  /** A step the caller reads and saves itself (구분 장식). */
  binding?: StageBinding
}) {
  const { t } = useTranslation(['models', 'common'])
  const active = useStageSelection(stage)
  const catalogRead = useCatalogRead()
  const read = binding ? { failed: false, retry: () => {} } : catalogRead
  const [open, setOpen] = useState(false)
  const reference = binding ? binding.selected : (active.selected ?? active.unavailable?.ref)
  const models = binding ? binding.models : active.models
  const current = reference
    ? models.find((model) => refKey(model.ref) === refKey(reference))
    : undefined
  const name = current?.label ?? (reference ? refKey(reference) : t('picker.none'))
  const figure = current ? stagePostFigure(current, stage) : undefined
  const level = current ? levelOf(current, stage) : undefined
  const stageName = binding ? binding.label : t(`picker.stage.${stage}`)
  const pending = !binding && active.isPending
  const headingId = useId()
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={typographyStyles({ variant: 'label' })}>{stageName}</span>
        {read.failed ? (
          <span className={typographyStyles({ variant: 'body', className: 'text-field-error' })}>
            {t('picker.rowFailed')}
          </span>
        ) : (
          <span className={typographyStyles({ variant: 'fieldTitle', className: 'truncate' })}>
            {pending ? '—' : name}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          {level && <Badge tone="accent">{t(`level.${level}`)}</Badge>}
          {binding && current ? (
            <span className={typographyStyles({ variant: 'meta' })}>{binding.cost(current)}</span>
          ) : (
            figure && (
              <span className={typographyStyles({ variant: 'meta' })}>
                {postCreditLabel(figure)}
              </span>
            )
          )}
          {binding?.note && (
            <span className={typographyStyles({ variant: 'meta' })}>{binding.note}</span>
          )}
          {!binding && active.unavailable && (
            <span className={typographyStyles({ variant: 'meta', className: 'text-field-error' })}>
              {active.unavailable.reason}
            </span>
          )}
        </span>
      </div>
      {read.failed ? (
        <Button
          variant="secondary"
          onClick={read.retry}
          aria-label={`${t('action.retry', { ns: 'common' })} · ${stageName}`}
        >
          {t('action.retry', { ns: 'common' })}
        </Button>
      ) : (
        <Button
          variant="secondary"
          onClick={() => setOpen(true)}
          aria-label={`${t('picker.change')} · ${stageName}`}
          disabled={pending}
        >
          {t('picker.change')}
        </Button>
      )}
      <Sheet
        open={open}
        labelledBy={headingId}
        onClose={() => setOpen(false)}
        header={
          <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
            {t('picker.title', { stage: stageName })}
          </Typography>
        }
        bodyClassName="px-5 pb-4 sm:px-6"
        footer={
          <div className="px-5 pt-2 pb-5 sm:px-6">
            <Button variant="cta" size="hero" className="w-full" onClick={() => setOpen(false)}>
              {t('picker.done')}
            </Button>
          </div>
        }
      >
        <ModelPicker stage={stage} binding={binding} />
      </Sheet>
    </div>
  )
}

/** The picker itself: a lens switch, none of whose lenses is on until the owner picks one, and
 *  the stage's models as radio rows under grade headings — none under 가격 먼저, whose order
 *  mixes the grades, so each row names its own. The row being saved shows it; `onSaved` is for a
 *  surface that closes once the server has the choice (홈's 글 쓰는 AI dropdown). */
export function ModelPicker({
  stage,
  onSaved,
  binding,
}: {
  stage: StageName
  onSaved?: () => void
  /** A step the caller reads and saves itself (구분 장식); its pick is saved at once. */
  binding?: StageBinding
}) {
  const { t } = useTranslation(['models', 'common'])
  const active = useStageSelection(stage)
  const catalogRead = useCatalogRead()
  const read = binding ? { failed: false, retry: () => {} } : catalogRead
  const save = useSaveSelection()
  const [lens, setLens] = useState<Lens>('grade')
  const chosen = binding ? binding.selected : active.selected
  const selectedKey = chosen ? refKey(chosen) : ''
  const pendingKey =
    !binding && save.isPending && save.variables?.ref
      ? refKey({
          providerId: save.variables.ref.providerId ?? '',
          modelId: save.variables.ref.modelId ?? '',
        })
      : ''
  const models = orderByLens(binding ? binding.models : active.models, stage, lens)
  const stageName = binding ? binding.label : t(`picker.stage.${stage}`)
  if (read.failed)
    return (
      <Notice tone="danger" role="alert">
        {t('picker.listFailed')}
        <Button variant="ghost" className="mt-3" onClick={read.retry}>
          {t('action.retry', { ns: 'common' })}
        </Button>
      </Notice>
    )
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        value={lens}
        onChange={(value) => setLens(value as Lens)}
        options={NAMED_LENSES.map((value) => ({
          value,
          label: t(`picker.lens.${value}`),
        }))}
        ariaLabel={t('picker.lensAria')}
      />
      <div role="radiogroup" aria-label={t('picker.choices', { stage: stageName })}>
        <ModelChoiceList
          stage={stage}
          models={models}
          mode="radio"
          grouped={lens !== 'price'}
          checked={(model) => (pendingKey || selectedKey) === refKey(model.ref)}
          issue={(model) => modelChoiceIssue(model, stage)}
          onPick={(model) => {
            if (!binding) return save.save(stage, model.ref, onSaved)
            binding.onPick(model)
            onSaved?.()
          }}
          disabled={!binding && save.isPending}
          cost={binding?.cost}
          pending={(model) => pendingKey === refKey(model.ref)}
          mark={(model) =>
            (pendingKey || selectedKey) === refKey(model.ref) && (
              <Badge tone="success">{t('picker.inUse')}</Badge>
            )
          }
        />
      </div>
      {save.failure && (
        <Typography variant="body" as="div" role="alert" className="text-field-error">
          <AppFailureMessage failure={save.failure} />
        </Typography>
      )}
    </div>
  )
}
