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

/** A stage the server does not choose for yet (the cover studio's 썸네일): its own models, its own
 *  choice and its own save, drawn by the same row and the same picker as the catalog's stages. The
 *  rows read their grade from `gradeStage`, and say what one use costs with `costLabel`. */
export interface StageModelSource {
  /** The plain name of the stage, as 글 쓰기 is the write stage's. */
  name: string
  /** One line under the row about which models are listed. */
  note?: string
  models: readonly CatalogModel[]
  selected: ModelRef | null
  onPick: (model: CatalogModel) => void
  gradeStage: StageName
  costLabel: (model: CatalogModel) => string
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
  source,
}: {
  stage: StageName
  /** A stage outside the catalog's selections; `stage` is then only where the grades are read. */
  source?: StageModelSource
}) {
  const { t } = useTranslation(['models', 'common'])
  const saved = useStageSelection(stage)
  const catalogRead = useCatalogRead()
  const read = source ? { failed: false, retry: () => {} } : catalogRead
  const active = source
    ? { ...saved, models: source.models, selected: source.selected, unavailable: undefined }
    : saved
  const [open, setOpen] = useState(false)
  const reference = active.selected ?? active.unavailable?.ref
  const current = reference
    ? active.models.find((model) => refKey(model.ref) === refKey(reference))
    : undefined
  const name = current?.label ?? (reference ? refKey(reference) : t('picker.none'))
  const figure = current && !source ? stagePostFigure(current, stage) : undefined
  const level = current ? levelOf(current, source?.gradeStage ?? stage) : undefined
  const stageName = source?.name ?? t(`picker.stage.${stage}`)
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
            {active.isPending && !source ? '—' : name}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          {level && <Badge tone="accent">{t(`level.${level}`)}</Badge>}
          {figure && (
            <span className={typographyStyles({ variant: 'meta' })}>{postCreditLabel(figure)}</span>
          )}
          {source && current && (
            <span className={typographyStyles({ variant: 'meta' })}>
              {source.costLabel(current)}
            </span>
          )}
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
        <Button
          variant="secondary"
          onClick={() => setOpen(true)}
          aria-label={`${t('picker.change')} · ${stageName}`}
          disabled={active.isPending && !source}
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
        {source?.note && (
          <Typography variant="meta" as="p" className="mb-3">
            {source.note}
          </Typography>
        )}
        <ModelPicker stage={stage} source={source} />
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
  source,
}: {
  stage: StageName
  onSaved?: () => void
  /** A stage outside the catalog's selections, picked and kept by its owner. */
  source?: StageModelSource
}) {
  const { t } = useTranslation(['models', 'common'])
  const saved = useStageSelection(stage)
  const catalogRead = useCatalogRead()
  const read = source ? { failed: false, retry: () => {} } : catalogRead
  const save = useSaveSelection()
  const [lens, setLens] = useState<Lens>('grade')
  const gradeStage = source?.gradeStage ?? stage
  const active = source ? { models: source.models, selected: source.selected } : saved
  const selectedKey = active.selected ? refKey(active.selected) : ''
  const pendingKey =
    !source && save.isPending && save.variables?.ref
      ? refKey({
          providerId: save.variables.ref.providerId ?? '',
          modelId: save.variables.ref.modelId ?? '',
        })
      : ''
  const models = orderByLens(active.models, gradeStage, lens)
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
      <div
        role="radiogroup"
        aria-label={t('picker.choices', { stage: source?.name ?? t(`picker.stage.${stage}`) })}
      >
        <ModelChoiceList
          stage={gradeStage}
          models={models}
          mode="radio"
          grouped={lens !== 'price'}
          checked={(model) => (pendingKey || selectedKey) === refKey(model.ref)}
          issue={(model) => modelChoiceIssue(model, gradeStage)}
          onPick={(model) => (source ? source.onPick(model) : save.save(stage, model.ref, onSaved))}
          disabled={!source && save.isPending}
          costLabel={source?.costLabel}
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
