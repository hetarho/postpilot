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
  type LevelName,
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
  source?: StageModelSource,
): CatalogModel[] {
  const rankOf = (model: CatalogModel) => {
    if (!source) return levelRank(model, stage)
    const level = source.level(model)
    return level === undefined ? -1 : LEVELS.indexOf(level)
  }
  const creditsOf = (model: CatalogModel) =>
    source ? source.credits(model) : credits(model, stage)
  if (lens === 'grade')
    return source
      ? [...models].sort(
          (a, b) =>
            (rankOf(a) < 0 ? LEVELS.length : rankOf(a)) -
            (rankOf(b) < 0 ? LEVELS.length : rankOf(b)),
        )
      : orderModelsForStage(models, stage)
  const middle = LEVELS.indexOf('balanced')
  const key = (model: CatalogModel) =>
    lens === 'quality'
      ? -rankOf(model)
      : lens === 'price'
        ? creditsOf(model)
        : rankOf(model) < 0
          ? LEVELS.length
          : Math.abs(rankOf(model) - middle)
  // 균형 ties two grades equally near 밸런스; the lower one goes first so each grade stays under
  // one heading (MODEL-96). The ungraded share the last rank, as they do in every other lens.
  const tie = (model: CatalogModel) =>
    lens === 'balanced' ? (rankOf(model) < 0 ? LEVELS.length : rankOf(model)) : 0
  return [...models].sort((a, b) => key(a) - key(b) || tie(a) - tie(b))
}

/** A stage the catalog does not carry yet — 썸네일's image models — told to the same row and
 *  picker by the caller: its plain name, its models, the one in use, each model's grade and cost,
 *  and how a pick is kept. The row and the sheet are the ones every other stage uses. */
export interface StageModelSource {
  name: string
  models: readonly CatalogModel[]
  selected?: ModelRef
  level: (model: CatalogModel) => LevelName | undefined
  /** What one use costs, for the 가격 먼저 order. */
  credits: (model: CatalogModel) => number
  /** The same, in words: `장당 예상 8 크레딧`. */
  cost: (model: CatalogModel) => string
  pick: (ref: ModelRef) => void
  /** A saved choice that cannot be used, with the reason to show beside the row. */
  unavailable?: { ref: ModelRef; reason: string }
  /** The stage's reads are still arriving. */
  isPending?: boolean
  /** The stage's reads failed: the row says so and offers `retry`, never an empty choice. */
  failed?: boolean
  retry?: () => void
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
  stage = 'write',
  source,
  onCompare,
}: ({ stage: StageName; source?: never } | { stage?: never; source: StageModelSource }) & {
  /** 모델 비교 beside 바꾸기: starts a comparison of this stage's AIs. A stage no comparison
   *  covers, or a screen that is not the place to start one, passes none. */
  onCompare?: () => void
}) {
  const { t } = useTranslation(['models', 'common'])
  const catalog = useStageSelection(stage)
  const catalogRead = useCatalogRead()
  const active = source
    ? {
        selected: source.selected,
        unavailable: source.unavailable,
        models: source.models,
        isPending: source.isPending ?? false,
      }
    : catalog
  const read = source
    ? { failed: source.failed ?? false, retry: source.retry ?? (() => {}) }
    : catalogRead
  const stageName = source ? source.name : t(`picker.stage.${stage}`)
  const [open, setOpen] = useState(false)
  const reference = active.selected ?? active.unavailable?.ref
  const current = reference
    ? active.models.find((model) => refKey(model.ref) === refKey(reference))
    : undefined
  const name = current?.label ?? (reference ? refKey(reference) : t('picker.none'))
  const figure = current && !source ? stagePostFigure(current, stage) : undefined
  const costLine = current && source ? source.cost(current) : figure && postCreditLabel(figure)
  const level = current ? (source ? source.level(current) : levelOf(current, stage)) : undefined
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
            {active.isPending ? '—' : name}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          {level && <Badge tone="accent">{t(`level.${level}`)}</Badge>}
          {costLine && <span className={typographyStyles({ variant: 'meta' })}>{costLine}</span>}
          {active.unavailable && (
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
        <>
          {onCompare && (
            <Button
              variant="secondary"
              onClick={onCompare}
              aria-label={`${t('picker.compare')} · ${stageName}`}
            >
              {t('picker.compare')}
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => setOpen(true)}
            aria-label={`${t('picker.change')} · ${stageName}`}
            disabled={active.isPending}
          >
            {t('picker.change')}
          </Button>
        </>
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
        {source ? <ModelPicker source={source} /> : <ModelPicker stage={stage} />}
      </Sheet>
    </div>
  )
}

/** The picker itself: a lens switch, none of whose lenses is on until the owner picks one, and
 *  the stage's models as radio rows under grade headings — none under 가격 먼저, whose order
 *  mixes the grades, so each row names its own. The row being saved shows it; `onSaved` is for a
 *  surface that closes once the server has the choice (홈's 글 쓰는 AI dropdown). */
export function ModelPicker({
  stage = 'write',
  source,
  onSaved,
}: ({ stage: StageName; source?: never } | { stage?: never; source: StageModelSource }) & {
  onSaved?: () => void
}) {
  const { t } = useTranslation(['models', 'common'])
  const catalog = useStageSelection(stage)
  const catalogRead = useCatalogRead()
  const save = useSaveSelection()
  const [lens, setLens] = useState<Lens>('grade')
  const read = source ? { failed: false, retry: () => {} } : catalogRead
  const selected = source ? source.selected : catalog.selected
  const stageName = source ? source.name : t(`picker.stage.${stage}`)
  const selectedKey = selected ? refKey(selected) : ''
  const pendingKey =
    !source && save.isPending && save.variables?.ref
      ? refKey({
          providerId: save.variables.ref.providerId ?? '',
          modelId: save.variables.ref.modelId ?? '',
        })
      : ''
  const models = orderByLens(source ? source.models : catalog.models, stage, lens, source)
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
          issue={(model) => (source ? '' : modelChoiceIssue(model, stage))}
          onPick={(model) => {
            if (!source) return save.save(stage, model.ref, onSaved)
            source.pick(model.ref)
            onSaved?.()
          }}
          disabled={!source && save.isPending}
          describe={
            source && ((model) => ({ level: source.level(model), cost: source.cost(model) }))
          }
          pending={(model) => pendingKey === refKey(model.ref)}
          mark={(model) =>
            (pendingKey || selectedKey) === refKey(model.ref) && (
              <Badge tone="success">{t('picker.inUse')}</Badge>
            )
          }
        />
      </div>
      {!source && save.failure && (
        <Typography variant="body" as="div" role="alert" className="text-field-error">
          <AppFailureMessage failure={save.failure} />
        </Typography>
      )}
    </div>
  )
}
