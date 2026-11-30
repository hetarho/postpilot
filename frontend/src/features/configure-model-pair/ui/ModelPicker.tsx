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
  type ModelStage,
  type StageModelSource,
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

function levelRank(model: CatalogModel, stage: ModelStage): number {
  const level = levelOf(model, stage)
  return level === undefined ? -1 : LEVELS.indexOf(level)
}
function credits(model: CatalogModel, stage: ModelStage): number {
  if (model.access?.[stage]?.grade === 'free') return 0
  return stagePostFigure(model, stage)?.credits ?? Number.POSITIVE_INFINITY
}

/** The stage's models in the order the lens asks for. The opening order is the selectors' shared
 *  grade order. 품질 먼저: highest grade first. 가격 먼저: fewest credits per post first (free
 *  first). 균형: the grade nearest 밸런스 first. Inside one rank the catalog's own order survives
 *  (a stable sort). */
function orderByLens(
  models: readonly CatalogModel[],
  stage: ModelStage,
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

/** A catalog stage's models and the server's saved choice, as the row and the picker draw them. A
 *  failed catalog or selections read is its own answer (MODEL-24): neither one may read as
 *  "nothing chosen", and its retry asks both again. */
function useCatalogStageSource(stage: StageName): StageModelSource {
  const active = useStageSelection(stage)
  const models = useModels()
  const selections = useSelections()
  const save = useSaveSelection()
  return {
    stage,
    models: active.models,
    selected: active.selected,
    unavailable: active.unavailable,
    isPending: active.isPending,
    failed: models.isError || selections.isError,
    retry: () => {
      models.refetch()
      selections.refetch()
    },
    pendingKey:
      save.isPending && save.variables?.ref
        ? refKey({
            providerId: save.variables.ref.providerId ?? '',
            modelId: save.variables.ref.modelId ?? '',
          })
        : '',
    save: (model, onSaved) => save.save(stage, model.ref, onSaved),
    failure: save.failure,
  }
}

type StageBinding =
  { stage: StageName; source?: never } | { source: StageModelSource; stage?: never }

/** Guide: one stage's AI as a row — the plain name of the stage, the model in use with its grade
 *  and what one post costs — whose 바꾸기 opens the picker as a bottom sheet. The picker is the
 *  shared compact model list under grade headings, opening free first and resorted by what the
 *  owner says matters first (품질 · 균형 · 가격), and a tap saves the choice at once: the same save
 *  the old dropdown made.
 *
 *  A catalog stage reads the server's choice; a stage the catalog does not carry yet (표지 그리기)
 *  passes its own `source`, and is drawn by the same row and the same picker. */
export function StageModelRow(binding: StageBinding) {
  return binding.source ? (
    <StageModelRowView source={binding.source} />
  ) : (
    <CatalogStageModelRow stage={binding.stage} />
  )
}

function CatalogStageModelRow({ stage }: { stage: StageName }) {
  return <StageModelRowView source={useCatalogStageSource(stage)} />
}

function StageModelRowView({ source }: { source: StageModelSource }) {
  const { t } = useTranslation(['models', 'common'])
  const { stage } = source
  const [open, setOpen] = useState(false)
  const reference = source.selected ?? source.unavailable?.ref
  const current = reference
    ? source.models.find((model) => refKey(model.ref) === refKey(reference))
    : undefined
  const name = current?.label ?? (reference ? refKey(reference) : t('picker.none'))
  const figure = current ? stagePostFigure(current, stage) : undefined
  const level = current ? levelOf(current, stage) : undefined
  const headingId = useId()
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={typographyStyles({ variant: 'label' })}>{t(`picker.stage.${stage}`)}</span>
        {source.failed ? (
          <span className={typographyStyles({ variant: 'body', className: 'text-field-error' })}>
            {t('picker.rowFailed')}
          </span>
        ) : (
          <span className={typographyStyles({ variant: 'fieldTitle', className: 'truncate' })}>
            {source.isPending ? '—' : name}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          {level && <Badge tone="accent">{t(`level.${level}`)}</Badge>}
          {figure && (
            <span className={typographyStyles({ variant: 'meta' })}>{postCreditLabel(figure)}</span>
          )}
          {source.unavailable && (
            <span className={typographyStyles({ variant: 'meta', className: 'text-field-error' })}>
              {source.unavailable.reason}
            </span>
          )}
        </span>
      </div>
      {source.failed ? (
        <Button
          variant="secondary"
          onClick={source.retry}
          aria-label={`${t('action.retry', { ns: 'common' })} · ${t(`picker.stage.${stage}`)}`}
        >
          {t('action.retry', { ns: 'common' })}
        </Button>
      ) : (
        <Button
          variant="secondary"
          onClick={() => setOpen(true)}
          aria-label={`${t('picker.change')} · ${t(`picker.stage.${stage}`)}`}
          disabled={source.isPending}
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
            {t('picker.title', { stage: t(`picker.stage.${stage}`) })}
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
        <ModelPickerView source={source} />
      </Sheet>
    </div>
  )
}

/** The picker itself: a lens switch, none of whose lenses is on until the owner picks one, and
 *  the stage's models as radio rows under grade headings — none under 가격 먼저, whose order
 *  mixes the grades, so each row names its own. The row being saved shows it; `onSaved` is for a
 *  surface that closes once the server has the choice (홈's 글 쓰는 AI dropdown). */
export function ModelPicker({ onSaved, ...binding }: StageBinding & { onSaved?: () => void }) {
  return binding.source ? (
    <ModelPickerView source={binding.source} onSaved={onSaved} />
  ) : (
    <CatalogModelPicker stage={binding.stage} onSaved={onSaved} />
  )
}

function CatalogModelPicker({ stage, onSaved }: { stage: StageName; onSaved?: () => void }) {
  return <ModelPickerView source={useCatalogStageSource(stage)} onSaved={onSaved} />
}

function ModelPickerView({ source, onSaved }: { source: StageModelSource; onSaved?: () => void }) {
  const { t } = useTranslation(['models', 'common'])
  const { stage } = source
  const [lens, setLens] = useState<Lens>('grade')
  const selectedKey = source.selected ? refKey(source.selected) : ''
  const pendingKey = source.pendingKey
  const models = orderByLens(source.models, stage, lens)
  if (source.failed)
    return (
      <Notice tone="danger" role="alert">
        {t('picker.listFailed')}
        <Button variant="ghost" className="mt-3" onClick={source.retry}>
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
        aria-label={t('picker.choices', { stage: t(`picker.stage.${stage}`) })}
      >
        <ModelChoiceList
          stage={stage}
          models={models}
          mode="radio"
          grouped={lens !== 'price'}
          checked={(model) => (pendingKey || selectedKey) === refKey(model.ref)}
          issue={(model) => modelChoiceIssue(model, stage)}
          onPick={(model) => source.save(model, onSaved)}
          disabled={!!pendingKey}
          pending={(model) => pendingKey === refKey(model.ref)}
          mark={(model) =>
            (pendingKey || selectedKey) === refKey(model.ref) && (
              <Badge tone="success">{t('picker.inUse')}</Badge>
            )
          }
        />
      </div>
      {source.failure && (
        <Typography variant="body" as="div" role="alert" className="text-field-error">
          <AppFailureMessage failure={source.failure} />
        </Typography>
      )}
    </div>
  )
}
