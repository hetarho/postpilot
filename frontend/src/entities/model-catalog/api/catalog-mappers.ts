// Proto ↔ domain for the model catalog. The stage enum crosses here and nowhere else.
import type { Transport } from '@connectrpc/connect'
import { createConnectQueryKey } from '@connectrpc/connect-query'
import {
  type ProtoApplyCatalogDocumentResponse,
  type ProtoCatalogEntry,
  type ProtoListCatalogResponse,
  type ProtoPreviewCatalogDocumentResponse,
  type ProtoModelInfo,
  type ProtoModelRef,
  type ProtoSelection,
  ProviderService,
  postCreditsBasisName,
  SelectionSlot,
  Stage,
  type ProtoComparisonPair,
  type ProtoRecommendationSet,
} from '@/shared/api'
import type {
  AdminCatalogEntry,
  CatalogBrowse,
  CatalogDocumentPlan,
  CatalogModel,
  ComparisonPair,
  ModelRef,
  RecommendationSet,
  LabSelectionSlotName,
  ModelStageName,
  StageName,
  StageSelection,
} from '../model/types'
import { isModelPurpose, isReasoningEffort } from '../model/types'
import { isLevelName } from '../model/level'

const STAGE_TO_PROTO: Record<ModelStageName, Stage> = {
  observe: Stage.OBSERVE,
  write: Stage.WRITE,
  analyze: Stage.ANALYZE,
  thumbnail: Stage.THUMBNAIL,
}

export function stageToProto(stage: ModelStageName): Stage {
  return STAGE_TO_PROTO[stage]
}

/** The three stages of [I3]: sets and comparison pairs hold no 썸네일 slot. */
function textStageFromProto(stage: Stage): StageName | undefined {
  const name = stageFromProto(stage)
  return name === 'thumbnail' ? undefined : name
}

export function stageFromProto(stage: Stage): ModelStageName | undefined {
  for (const [name, wire] of Object.entries(STAGE_TO_PROTO) as [ModelStageName, Stage][]) {
    if (wire === stage) return name
  }
  return undefined
}

export function toModelRef(ref: ProtoModelRef | undefined): ModelRef {
  return { providerId: ref?.providerId ?? '', modelId: ref?.modelId ?? '' }
}

export function toCatalogModel(info: ProtoModelInfo): CatalogModel {
  return {
    ref: toModelRef(info.ref),
    label: info.label,
    vision: info.vision,
    videoInput: info.videoInput,
    signedVideoUrl: info.signedVideoUrl,
    inlineStaticVideo: info.inlineStaticVideo,
    structuredOutput: info.structuredOutput,
    // A stage this build does not know is skipped rather than invented, like everywhere
    // else the enum crosses.
    stages: info.stages.flatMap((stage) => {
      const name = stageFromProto(stage)
      return name ? [name] : []
    }),
    // Same posture as `stages`: a stage or a grade this build does not know is dropped
    // rather than guessed at, so a newer server cannot make the picker render a word the
    // copy has no entry for.
    levels: Object.fromEntries(
      info.levels.flatMap(({ stage, level }) => {
        const name = stageFromProto(stage)
        return name && isLevelName(level) ? [[name, level] as const] : []
      }),
    ),
    access:
      info.access.length === 0
        ? undefined
        : Object.fromEntries(
            info.access.flatMap(
              ({ stage, grade, requiredPlan, entitled, freePathAvailable, unavailableReason }) => {
                const name = stageFromProto(stage)
                return name && isLevelName(grade)
                  ? [
                      [
                        name,
                        { grade, requiredPlan, entitled, freePathAvailable, unavailableReason },
                      ] as const,
                    ]
                  : []
              },
            ),
          ),
    // A stage or a basis this build does not know is dropped: no figure beats a wrong one.
    postCredits:
      info.postCredits.length === 0
        ? undefined
        : Object.fromEntries(
            info.postCredits.flatMap(({ stage, credits, basis }) => {
              const name = stageFromProto(stage)
              const source = postCreditsBasisName(basis)
              return name && source ? [[name, { credits, basis: source }] as const] : []
            }),
          ),
    disabled: info.disabled,
    disabledReason: info.disabledReason,
    contextTokens: info.contextTokens,
    requiredCredits: info.requiredCredits,
    affordable: info.affordable,
    priceUnavailable: info.aiPriceUnavailable,
  }
}

export function toAdminCatalogEntry(entry: ProtoCatalogEntry): AdminCatalogEntry {
  return {
    modelId: entry.modelId,
    providerSlug: entry.providerSlug,
    label: entry.label,
    description: entry.description,
    vision: entry.vision,
    videoInput: entry.videoInput,
    structuredOutput: entry.structuredOutput,
    contextTokens: entry.contextTokens,
    inputUsdPerMillion: entry.inputUsdPerMillion,
    outputUsdPerMillion: entry.outputUsdPerMillion,
    curated: entry.curated,
    // Same posture as the reasoning fallback below: a purpose slug a newer server sends
    // that this build has no tab for is dropped rather than rendered blank.
    purposes: entry.purposes.filter(isModelPurpose),
    imageOutput: entry.imageOutput,
    videoOutput: entry.videoOutput,
    listed: entry.listed,
    // A server newer than this build could name an effort this one has no control for.
    // Falling back to "no override" is the honest render: it is what the stage policy does.
    reasoningEffort: isReasoningEffort(entry.reasoningEffort) ? entry.reasoningEffort : '',
    // Same posture again: a grade a newer server names that this build has no copy for
    // renders as unset rather than as a raw slug.
    level: isLevelName(entry.level) ? entry.level : '',
    reasoning: {
      reasons: entry.reasons,
      // Same defensive posture as the fallback above: a value a newer server publishes that
      // this build has no control for is dropped rather than offered as an unrenderable
      // option. Order is preserved — it is the source's descending effort order.
      efforts: entry.reasoningEfforts.filter(isReasoningEffort),
      defaultEffort: isReasoningEffort(entry.reasoningDefaultEffort)
        ? entry.reasoningDefaultEffort
        : '',
      mandatory: entry.reasoningMandatory,
      nativeEffort: entry.reasoningNativeEffort,
      maxTokens: entry.reasoningMaxTokens,
      drifted: entry.reasoningDrifted,
      known: entry.reasoningKnown,
    },
    reasoningSpend: entry.reasoningSpend
      ? {
          calls: entry.reasoningSpend.calls,
          reasoningTokens: entry.reasoningSpend.reasoningTokens,
          completionTokens: entry.reasoningSpend.completionTokens,
          reasoningTruncations: entry.reasoningSpend.reasoningTruncations,
        }
      : undefined,
    sourceCreatedAt: entry.sourceCreatedAt,
  }
}

export function toCatalogBrowse(response: ProtoListCatalogResponse): CatalogBrowse {
  return {
    entries: response.entries.map(toAdminCatalogEntry),
    fetchedAt: response.fetchedAt,
    fromCache: response.fromCache,
    fetchError: response.fetchError,
    estimatorCombos: response.estimatorCombos.map((combo) => ({
      combo: combo.combo,
      observeModelId: combo.observeModelId,
      writeModelId: combo.writeModelId,
    })),
  }
}

/** Undefined for a stage this build does not know — skipped rather than shown blank. */
export function toStageSelection(selection: ProtoSelection): StageSelection | undefined {
  const stage = stageFromProto(selection.stage)
  if (!stage) return undefined
  return {
    stage,
    ref: toModelRef(selection.ref),
    missing: selection.missing,
    slot: slotFromProto(selection.slot),
    requiredPlan: selection.requiredPlan,
    unavailableReason: selection.unavailableReason,
  }
}

function slotFromProto(slot: SelectionSlot): LabSelectionSlotName {
  if (slot === SelectionSlot.CANDIDATE_A) return 'candidateA'
  if (slot === SelectionSlot.CANDIDATE_B) return 'candidateB'
  if (slot === SelectionSlot.CANDIDATE_C) return 'candidateC'
  if (slot === SelectionSlot.CANDIDATE_D) return 'candidateD'
  if (slot === SelectionSlot.CANDIDATE_E) return 'candidateE'
  if (slot === SelectionSlot.ACTIVE || slot === SelectionSlot.UNSPECIFIED) return 'active'
  throw new Error(`unknown selection slot: ${slot}`)
}

export function toComparisonPair(value: ProtoComparisonPair): ComparisonPair | undefined {
  const stage = textStageFromProto(value.stage)
  if (!stage) return undefined
  return {
    stage,
    candidateA: value.candidateA ? toStageSelection(value.candidateA) : undefined,
    candidateB: value.candidateB ? toStageSelection(value.candidateB) : undefined,
    extraCandidates: value.extraCandidates.flatMap(
      (candidate) => toStageSelection(candidate) ?? [],
    ),
  }
}

export function toRecommendationSet(value: ProtoRecommendationSet): RecommendationSet {
  return {
    id: value.id,
    label: value.label,
    selections: value.selections.flatMap((selection) => {
      const stage = textStageFromProto(selection.stage)
      return stage
        ? [
            {
              stage,
              active: toModelRef(selection.active),
              candidateA: selection.candidateA ? toModelRef(selection.candidateA) : undefined,
              candidateB: selection.candidateB ? toModelRef(selection.candidateB) : undefined,
            },
          ]
        : []
    }),
  }
}

export function listModelsQueryKey(transport: Transport) {
  return createConnectQueryKey({
    schema: ProviderService.method.listModels,
    input: {},
    transport,
    cardinality: 'finite',
  })
}

export function getSelectionsQueryKey(transport: Transport) {
  return createConnectQueryKey({
    schema: ProviderService.method.getSelections,
    input: {},
    transport,
    cardinality: 'finite',
  })
}

export function getComparisonPairsQueryKey(transport: Transport) {
  return createConnectQueryKey({
    schema: ProviderService.method.getComparisonPairs,
    input: {},
    transport,
    cardinality: 'finite',
  })
}

export function listRecommendationSetsQueryKey(transport: Transport) {
  return createConnectQueryKey({
    schema: ProviderService.method.listRecommendationSets,
    input: {},
    transport,
    cardinality: 'finite',
  })
}

/** Preview and apply answer with the same shape; `applied` is the only thing apply adds, and a
 *  preview is never applied. A purpose slug this build does not know is dropped rather than
 *  rendered blank, the same rule the stage enum follows above. */
export function toCatalogDocumentPlan(
  response: ProtoPreviewCatalogDocumentResponse | ProtoApplyCatalogDocumentResponse,
): CatalogDocumentPlan {
  return {
    purposes: response.purposes.flatMap((purpose) =>
      isModelPurpose(purpose.purpose)
        ? [
            {
              purpose: purpose.purpose,
              register: purpose.register,
              deregister: purpose.deregister,
              unchanged: purpose.unchanged,
              relevel: purpose.relevel.map((change) => ({
                modelId: change.modelId,
                // Either side may legitimately be '' (unset), and a grade this build does
                // not know is shown as unset rather than as a raw slug.
                from: isLevelName(change.from) ? change.from : '',
                to: isLevelName(change.to) ? change.to : '',
              })),
            },
          ]
        : [],
    ),
    issues: response.issues.map((issue) => ({
      line: issue.line,
      text: issue.text,
      cause: issue.cause,
    })),
    fetchError: response.fetchError,
    applied: 'applied' in response ? response.applied : false,
    recommendations: response.recommendations?.present
      ? {
          added: response.recommendations.added,
          removed: response.recommendations.removed,
          changed: response.recommendations.changed,
          unchanged: response.recommendations.unchanged,
          reordered: response.recommendations.reordered,
        }
      : undefined,
  }
}
