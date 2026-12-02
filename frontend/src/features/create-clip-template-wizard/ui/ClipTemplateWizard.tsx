import { useId, useRef, useState, type ReactNode } from 'react'
import { useActorRef, useSelector } from '@xstate/react'
import { useTranslation } from 'react-i18next'
import { useBlocker } from '@tanstack/react-router'
import { CLIP_COMPOSITION_LIMITS } from '@/entities/clip-design'
import {
  parseClipTemplate,
  validateClipRecipe,
  useClipTemplateMutations,
  type ClipComposition,
  type ClipRecipe,
} from '@/entities/clip-template'
import {
  templateTargetAt,
  templateTargetQuestionCount,
  useWizardHeadingSuggestions,
  type TargetNode,
} from '@/entities/template'
import { formatAppFailure } from '@/shared/lib'
import {
  Button,
  Checkbox,
  ChoiceButton,
  Dialog,
  Disclosure,
  FieldCount,
  FieldLabel,
  FieldMessage,
  TextField,
  Typography,
  WizardFrame,
  WizardPreviewDock,
} from '@/shared/ui'
import { clipStageSeeds, subjectOf } from '../config/catalog'
import { toClipWizardBody } from '../lib/to-composition'
import type { ClipWizardSeed } from '../lib/seed'
import { saveClipTemplateMachine } from '../model/save-clip-template-machine'
import {
  checkedStages,
  clipWizardMachine,
  clipWizardStateOf,
  clipWizardTransition,
  nameProblem,
  stageProblem,
  STAGE_ROLES,
  type ClipWizardEvent,
  type ClipWizardState,
} from '../model/wizard-machine'
import { ClipWizardPreview } from './ClipWizardPreview'
import { HeadingChoices, HeadingSuggestions } from './HeadingSuggestions'

interface Props {
  ownerId: string
  onSaved: (id: string) => void
  beforeSave?: () => boolean
  onSaveFailure?: () => void
  /** A flow the wizard sits in (setup): its way back once the wizard is on its first question,
   *  and its own action under the step bar's row, so the screen keeps ONE bar. */
  host?: { back: () => void; backDisabled?: boolean; footer?: ReactNode }
  /** A clip's storyline and design selection to start from (CLIP-233). */
  seed?: ClipWizardSeed
}
export function ClipTemplateWizard(props: Props) {
  return <OwnedClipTemplateWizard key={props.ownerId} {...props} />
}
/** The bar's name for the screen on show: each "what is it" level is its own step. */
const stepKey = (state: ClipWizardState) =>
  state.step === 'target' ? `target:${state.depth}` : state.step

function OwnedClipTemplateWizard({
  ownerId,
  onSaved,
  beforeSave,
  onSaveFailure,
  host,
  seed,
}: Props) {
  const { t } = useTranslation(['clipWizard', 'templateTargets'])
  const id = useId()
  const actor = useActorRef(clipWizardMachine, { input: { seed } })
  const state = useSelector(actor, clipWizardStateOf)
  const send = actor.send
  const selected = checkedStages(state)
  const headings = useWizardHeadingSuggestions(
    ownerId,
    'clip',
    state.path.map((key) => t(`targets.${key as 'restaurant'}.name`, { ns: 'templateTargets' })),
    selected.map((stage) => ({ id: stage.id, role: stage.name, description: stage.intent })),
    CLIP_COMPOSITION_LIMITS.labelChars,
  )
  const mutation = useClipTemplateMutations(ownerId)
  const leaving = useRef(false)
  const saveActor = useActorRef(saveClipTemplateMachine, {
    input: {
      ownerId,
      beforeSave,
      onFailure: onSaveFailure,
      save: async (recipe) => (await mutation.save.mutateAsync({ recipe })).id,
      onSaved: (templateId) => {
        leaving.current = true
        onSaved(templateId)
      },
    },
  })
  const savingSnapshot = useSelector(saveActor, (snapshot) => snapshot)
  const saving = savingSnapshot.matches('saving')
  const blocker = useBlocker({
    shouldBlockFn: () => state.path.length > 0 && !leaving.current,
    enableBeforeUnload: () => state.path.length > 0 && !leaving.current,
    withResolver: true,
  })
  const body = toClipWizardBody(state.stages)
  const recipe: ClipRecipe = {
    name: state.name.trim(),
    compositionBody: body,
    introPreset: state.introPreset,
    outroPreset: state.outroPreset,
    allowedCaptionStyles: [...state.allowedCaptionStyles],
  }
  // The preview redraws on every answer (CLIP-221). Deriving from the previous render — React's
  // pattern for a value that depends on the last one — counts the body's changes for the phone's
  // 미리보기 glow and keeps the last body that parsed on show while a stage is mid-edit (a blank
  // name does not parse; named field errors keep the draft editable).
  const [seen, setSeen] = useState<{
    body: string
    changes: number
    document: ClipComposition | undefined
  }>(() => ({ body, changes: 0, document: parsed(body) }))
  if (seen.body !== body)
    setSeen({ body, changes: seen.changes + 1, document: parsed(body) ?? seen.document })
  const document = seen.document
  const previewing = state.step !== 'target' && state.step !== 'design'
  const currentId = state.step === 'stage' ? selected[state.cursor]?.id : undefined
  const save = () => {
    if (nameProblem(state.name) || !validateClipRecipe(recipe).valid) {
      send({ type: 'next' })
      return
    }
    saveActor.send({ type: 'save', ownerId, fields: recipe })
  }
  const back = { label: t('back', { ns: 'clipWizard' }), onClick: () => send({ type: 'back' }) }
  const next = {
    label: t('next', { ns: 'clipWizard' }),
    forward: true,
    onClick: () => send({ type: 'next' }),
  }
  const screen =
    state.step === 'target'
      ? `target:${state.depth}`
      : state.step === 'stage'
        ? `stage:${state.cursor}`
        : state.step
  // One segment per question the owner actually answers, the way the post template wizard and the
  // writing guide count them: each "what is it" level is its own step, and the per-stage screens
  // share 내용, where the position names the stage.
  const stepValues = [
    ...Array.from({ length: templateTargetQuestionCount(state.path) }, (_, at) => `target:${at}`),
    'stages',
    'order',
    'headings',
    'stage',
    'design',
    'finish',
  ]
  const currentStep = stepKey(state)
  const at = Math.max(0, stepValues.indexOf(currentStep)) + 1
  // A jump from the bar is the same 이전 or 다음 pressed until the step is on screen, so every
  // screen between keeps its own guard: a step ahead opens only while those screens all pass.
  const walk = (target: string): ClipWizardEvent[] | undefined => {
    const from = stepValues.indexOf(currentStep)
    const to = stepValues.indexOf(target)
    if (from < 0 || to < 0 || from === to) return undefined
    const event: ClipWizardEvent = { type: to < from ? 'back' : 'next' }
    const events: ClipWizardEvent[] = []
    let walked: ClipWizardState = state
    for (let limit = 0; limit < 64; limit++) {
      const after = clipWizardTransition(walked, event)
      if (stepKey(after) === stepKey(walked) && after.cursor === walked.cursor) return undefined
      events.push(event)
      walked = after
      if (stepKey(walked) === target) return events
    }
    return undefined
  }
  const progress = {
    steps: stepValues.map((value) => ({
      value,
      label: t(
        `steps.${value.startsWith('target:') ? `target${value.slice(7)}` : value}` as 'steps.stages',
        { ns: 'clipWizard' },
      ),
    })),
    current: currentStep,
    label: t('progressLabel', { ns: 'clipWizard' }),
    onSelect: (value: string) => walk(value)?.forEach((event) => send(event)),
    canEnter: (value: string) => walk(value) !== undefined,
    position:
      state.step === 'stage'
        ? t('positionPart', {
            ns: 'clipWizard',
            current: at,
            total: stepValues.length,
            part: state.cursor + 1,
            parts: selected.length,
          })
        : t('position', { ns: 'clipWizard', current: at, total: stepValues.length }),
  }
  const edit = (stageId: string, patch: Extract<ClipWizardEvent, { type: 'edit' }>['patch']) =>
    send({ type: 'edit', id: stageId, patch })
  const error = (problem: ReturnType<typeof stageProblem> | ReturnType<typeof nameProblem>) =>
    problem
      ? t(`problems.${problem}`, {
          ns: 'clipWizard',
          max:
            problem === 'intentLong'
              ? CLIP_COMPOSITION_LIMITS.promptChars
              : CLIP_COMPOSITION_LIMITS.labelChars,
        })
      : ''

  return (
    <>
      {state.step !== 'headings' && headings.pending && (
        <Typography variant="body" role="status">
          {t('headings.running', { ns: 'templateTargets' })}
        </Typography>
      )}
      {previewing ? (
        // Flex columns down to the frame, so its step bar meets the screen's bottom edge; on a
        // desk the grid's one row stretches to the column's height for the same reason.
        <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-12">
          <div className="flex min-w-0 flex-1 flex-col lg:max-w-2xl">
            <WizardFrame
              screen={screen}
              progress={progress}
              {...frame()}
              barFooter={host?.footer}
              barAction={
                document && (
                  <WizardPreviewDock
                    changes={seen.changes}
                    label={t('preview.open', { ns: 'clipWizard' })}
                    closeLabel={t('preview.close', { ns: 'clipWizard' })}
                  >
                    {preview(document, currentId)}
                  </WizardPreviewDock>
                )
              }
            />
          </div>
          {/* Below the app's sticky chrome, like the post wizard's preview, with its own scroll
              so a long outline never pushes the step's actions away. */}
          <aside className="sticky top-[calc(var(--spacing-chrome)+1.5rem)] hidden max-h-[calc(100dvh-var(--spacing-chrome)-3rem)] min-w-0 self-start overflow-y-auto lg:block">
            {document && preview(document, currentId)}
          </aside>
        </div>
      ) : (
        <WizardFrame screen={screen} progress={progress} {...frame()} barFooter={host?.footer} />
      )}
      <Dialog
        open={blocker.status === 'blocked'}
        title={t('leaveTitle', { ns: 'clipWizard' })}
        confirmLabel={t('leave', { ns: 'clipWizard' })}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      >
        {t('leaveBody', { ns: 'clipWizard' })}
      </Dialog>
    </>
  )

  /** The live preview; the design step alone offers the design selection on it (CLIP-221). */
  function preview(shown: ClipComposition, current?: string, offerDesign = false) {
    return (
      <ClipWizardPreview
        stages={state.stages}
        currentId={current}
        document={shown}
        design={state}
        onDesignChange={offerDesign ? (patch) => send({ type: 'design', patch }) : undefined}
      />
    )
  }
  /** A leaf answer's stages, in the owner's language, which 다음 hands over with the answer. */
  function seedsFor(child: TargetNode) {
    if (!child.roles) return undefined
    const path = [...state.path.slice(0, state.depth), child.key]
    const target = path
      .map((key) => t(`targets.${key as 'restaurant'}.name`, { ns: 'templateTargets' }))
      .join(' · ')
    const subject = t(`subjects.${subjectOf(path) as 'meal'}`, {
      ns: 'clipWizard',
    })
    const where = t(path[0] === 'product' ? 'whereProduct' : 'wherePlace', {
      ns: 'clipWizard',
    })
    const labels = Object.fromEntries(
      STAGE_ROLES.map((role) => [
        role,
        {
          name: t(`roles.${role}.name`, { ns: 'clipWizard', subject }),
          intent: t(`roles.${role}.intent`, {
            ns: 'clipWizard',
            target,
            subject,
            where,
          }),
        },
      ]),
    ) as Parameters<typeof clipStageSeeds>[0]
    return clipStageSeeds(
      labels,
      t(path[0] === 'product' ? 'fieldProduct' : 'fieldPlace', { ns: 'clipWizard' }),
    )
  }
  function frame() {
    switch (state.step) {
      case 'target': {
        const node = templateTargetAt(state.path.slice(0, state.depth))
        const picked = node?.children?.find((child) => child.key === state.path[state.depth])
        return {
          title:
            node?.key === 'root'
              ? t('target', { ns: 'clipWizard' })
              : t(`questions.${(node?.key ?? 'root') as 'root'}`, { ns: 'templateTargets' }),
          help: t('targetHelp', { ns: 'clipWizard' }),
          // On the first question the way back is the host flow's, when there is one.
          back:
            state.depth > 0
              ? back
              : host && {
                  label: t('back', { ns: 'clipWizard' }),
                  onClick: host.back,
                  disabled: host.backDisabled,
                },
          // A tap only chooses; 다음 moves on with the chosen answer, held until there is one.
          next: {
            label: t('next', { ns: 'clipWizard' }),
            forward: true,
            disabled: !picked,
            reason: picked ? undefined : t('pickFirst', { ns: 'clipWizard' }),
            onClick: () => {
              if (picked) send({ type: 'choose', key: picked.key, seeds: seedsFor(picked) })
            },
          },
          children: (
            <ul className="grid gap-2 sm:grid-cols-2">
              {node?.children?.map((child) => (
                <li key={child.key}>
                  <ChoiceButton
                    className="w-full"
                    title={t(`targets.${child.key as 'restaurant'}.name`, {
                      ns: 'templateTargets',
                    })}
                    description={t(`targets.${child.key as 'restaurant'}.help`, {
                      ns: 'templateTargets',
                    })}
                    selected={state.path[state.depth] === child.key}
                    onClick={() => send({ type: 'pick', key: child.key })}
                  />
                </li>
              ))}
            </ul>
          ),
        }
      }
      case 'stages':
        return {
          title: t('stages', { ns: 'clipWizard' }),
          help: t('stagesHelp', { ns: 'clipWizard' }),
          back,
          next,
          children: (
            <>
              <ul>
                {state.stages.map((stage) => (
                  <li key={stage.id} className="flex items-start gap-2">
                    <label className="flex min-h-11 flex-1 items-start gap-3 py-2">
                      <Checkbox
                        checked={stage.checked}
                        onChange={(event) =>
                          send({ type: 'toggle', id: stage.id, checked: event.target.checked })
                        }
                      />
                      <span>
                        <Typography variant="body" as="span" className="block">
                          {stage.name}
                        </Typography>
                        <Typography variant="meta" as="span" className="block">
                          {stage.intent}
                        </Typography>
                      </span>
                    </label>
                    {stage.role === 'custom' && (
                      <Button
                        variant="ghost"
                        size="compact"
                        onClick={() => send({ type: 'remove', id: stage.id })}
                      >
                        {t('remove', { ns: 'clipWizard', name: stage.name })}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              {state.attempted &&
                (selected.length === 0 || selected.length > CLIP_COMPOSITION_LIMITS.stages) && (
                  <FieldMessage>
                    {t('problems.selection', {
                      ns: 'clipWizard',
                      max: CLIP_COMPOSITION_LIMITS.stages,
                    })}
                  </FieldMessage>
                )}
              <CustomStage
                send={send}
                atLimit={selected.length >= CLIP_COMPOSITION_LIMITS.stages}
              />
            </>
          ),
        }
      case 'order':
        return {
          title: t('order', { ns: 'clipWizard' }),
          back,
          next,
          children: (
            <ol className="space-y-2">
              {selected.map((stage, index) => (
                <li key={stage.id} className="flex min-h-11 items-center justify-between gap-2">
                  <Typography variant="body">{stage.name}</Typography>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="compact"
                      disabled={index === 0}
                      aria-label={t('up', { ns: 'clipWizard', name: stage.name })}
                      onClick={() => send({ type: 'reorder', from: index, to: index - 1 })}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="compact"
                      disabled={index === selected.length - 1}
                      aria-label={t('down', { ns: 'clipWizard', name: stage.name })}
                      onClick={() => send({ type: 'reorder', from: index, to: index + 1 })}
                    >
                      ↓
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          ),
        }
      case 'headings':
        return {
          title: t('headings', { ns: 'clipWizard' }),
          help: t('headingHelp', { ns: 'clipWizard' }),
          back,
          // Suggestions asked for are waited for here, so the owner picks them on this screen.
          next: headings.pending
            ? {
                ...next,
                disabled: true,
                pending: true,
                reason: t('headingWaiting', { ns: 'clipWizard' }),
              }
            : next,
          children: (
            <div className="space-y-6">
              <HeadingSuggestions operation={headings} count={selected.length} />
              {selected.map((stage) => (
                <div key={stage.id}>
                  <FieldLabel htmlFor={`${id}-${stage.id}`}>
                    {t('headingField', { ns: 'clipWizard', name: stage.name })}
                  </FieldLabel>
                  <TextField
                    id={`${id}-${stage.id}`}
                    value={stage.heading}
                    onChange={(event) => edit(stage.id, { heading: event.target.value })}
                    className="mt-1"
                  />
                  <FieldCount
                    left={
                      CLIP_COMPOSITION_LIMITS.labelChars - Array.from(stage.heading.trim()).length
                    }
                  />
                  {state.attempted && (
                    <FieldMessage>
                      {error(
                        !stage.heading.trim()
                          ? 'headingMissing'
                          : Array.from(stage.heading.trim()).length >
                              CLIP_COMPOSITION_LIMITS.labelChars
                            ? 'headingLong'
                            : undefined,
                      )}
                    </FieldMessage>
                  )}
                  <HeadingChoices
                    name={stage.name}
                    suggestions={headings.suggestions(stage.id)}
                    onChoose={(heading) => edit(stage.id, { heading })}
                  />
                </div>
              ))}
            </div>
          ),
        }
      case 'stage': {
        const stage = selected[state.cursor]!
        return {
          title: t('stage', { ns: 'clipWizard', heading: stage.heading }),
          back,
          next,
          children: (
            <div className="space-y-6">
              <div>
                <FieldLabel htmlFor={`${id}-heading`}>
                  {t('stageName', { ns: 'clipWizard' })}
                </FieldLabel>
                <TextField
                  id={`${id}-heading`}
                  value={stage.heading}
                  onChange={(event) => edit(stage.id, { heading: event.target.value })}
                  className="mt-1"
                />
                <FieldCount
                  left={
                    CLIP_COMPOSITION_LIMITS.labelChars - Array.from(stage.heading.trim()).length
                  }
                />
                <HeadingChoices
                  name={stage.name}
                  suggestions={headings.suggestions(stage.id)}
                  onChoose={(heading) => edit(stage.id, { heading })}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${id}-intent`}>
                  {t('intent', { ns: 'clipWizard' })}
                </FieldLabel>
                <TextField
                  id={`${id}-intent`}
                  value={stage.intent}
                  onChange={(event) => edit(stage.id, { intent: event.target.value })}
                  className="mt-1"
                />
                <FieldCount
                  left={
                    CLIP_COMPOSITION_LIMITS.promptChars - Array.from(stage.intent.trim()).length
                  }
                />
                <Typography variant="meta">{t('intentHelp', { ns: 'clipWizard' })}</Typography>
              </div>
              <label className="flex min-h-11 items-center gap-3">
                <Checkbox
                  checked={stage.asks}
                  onChange={(event) => edit(stage.id, { asks: event.target.checked })}
                />
                <Typography variant="body" as="span">
                  {t('asks', { ns: 'clipWizard' })}
                </Typography>
              </label>
              {stage.asks && (
                <div>
                  <FieldLabel htmlFor={`${id}-field`}>
                    {t('fieldLabel', { ns: 'clipWizard' })}
                  </FieldLabel>
                  <TextField
                    id={`${id}-field`}
                    value={stage.fieldLabel}
                    onChange={(event) => edit(stage.id, { fieldLabel: event.target.value })}
                    className="mt-1"
                  />
                  <FieldCount
                    left={
                      CLIP_COMPOSITION_LIMITS.labelChars -
                      Array.from(stage.fieldLabel.trim()).length
                    }
                  />
                </div>
              )}
              {state.attempted && <FieldMessage>{error(stageProblem(stage))}</FieldMessage>}
            </div>
          ),
        }
      }
      case 'design':
        return {
          title: t('design', { ns: 'clipWizard' }),
          help: t('designHelp', { ns: 'clipWizard' }),
          back,
          next,
          children: document && preview(document, undefined, true),
        }
      case 'finish':
        return {
          title: t('finish', { ns: 'clipWizard' }),
          back: saving ? undefined : back,
          next: { label: t('save', { ns: 'clipWizard' }), pending: saving, onClick: save },
          children: (
            <div className="space-y-6">
              <div>
                <FieldLabel htmlFor={`${id}-name`}>{t('name', { ns: 'clipWizard' })}</FieldLabel>
                <TextField
                  id={`${id}-name`}
                  disabled={saving}
                  value={state.name}
                  onChange={(event) => send({ type: 'name', value: event.target.value })}
                  className="mt-1"
                />
                {state.attempted && <FieldMessage>{error(nameProblem(state.name))}</FieldMessage>}
                {savingSnapshot.context.failure && (
                  <FieldMessage>{formatAppFailure(savingSnapshot.context.failure)}</FieldMessage>
                )}
              </div>
              <ol>
                {selected.map((stage) => (
                  <li key={stage.id}>
                    <Typography variant="body">{stage.heading}</Typography>
                  </li>
                ))}
              </ol>
            </div>
          ),
        }
    }
  }
}
function CustomStage({
  send,
  atLimit,
}: {
  send: (event: ClipWizardEvent) => void
  atLimit: boolean
}) {
  const { t } = useTranslation('clipWizard')
  const id = useId()
  const [name, setName] = useState(''),
    [intent, setIntent] = useState('')
  return (
    <Disclosure title={t('add')} size="row" headingLevel={3} className="mt-4">
      <div className="space-y-3">
        <div>
          <FieldLabel htmlFor={`${id}-name`}>{t('addName')}</FieldLabel>
          <TextField
            id={`${id}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <FieldLabel htmlFor={`${id}-intent`}>{t('addIntent')}</FieldLabel>
          <TextField
            id={`${id}-intent`}
            value={intent}
            onChange={(event) => setIntent(event.target.value)}
            className="mt-1"
          />
        </div>
        {atLimit && (
          <FieldMessage>
            {t('problems.addLimit', { max: CLIP_COMPOSITION_LIMITS.stages })}
          </FieldMessage>
        )}
        <Button
          variant="secondary"
          disabled={atLimit || !name.trim()}
          onClick={() => {
            send({ type: 'add', name, intent })
            setName('')
            setIntent('')
          }}
        >
          {t('addConfirm')}
        </Button>
      </div>
    </Disclosure>
  )
}

/** The composition `body` makes, or nothing while it does not parse. */
function parsed(body: string): ClipComposition | undefined {
  try {
    return parseClipTemplate(body)
  } catch {
    return undefined
  }
}
