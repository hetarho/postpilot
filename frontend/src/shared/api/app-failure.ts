import { Code, ConnectError } from '@connectrpc/connect'

import type { AppErrorDetail, Failure as ProtoFailure } from './gen/postpilot/v1/error_pb'
import { AppErrorDetailSchema, FailureReason } from './gen/postpilot/v1/error_pb'

type FailureParamSpec = Readonly<{
  required?: readonly string[]
  optional?: readonly string[]
}>

/** Every refusal the API can name, from the proto enum both sides compile against (T278).
 *
 *  The enum is the contract; this file and the two locale catalogues are typed by it, so a
 *  reason nobody gave params or copy to is a `tsc` error rather than the generic unknown
 *  message reaching a user (ARCH-3). */
export type AppFailureReason = keyof typeof FailureReason

// What params each reason is allowed to carry. Keyed by the enum, so adding a reason to the
// proto makes this object incomplete until it is given a spec.
export const appFailureSpecs = {
  AUTHORING_CANDIDATE_COUNT_INVALID: {},
  AUTHORING_DRAFT_INVALID: {},
  AUTHORING_FEATURE_UNAVAILABLE: { optional: ['destination'] },
  AUTHORING_REFERENCE_UNAVAILABLE: { optional: ['refusal'] },
  VOICE_SAMPLE_REVISION_CONFLICT: {},
  VOICE_SAMPLE_UPDATE_INVALID: {},
  VOICE_ACCEPTED_SOURCE_WITHDRAWN: {},
  WRITING_TEST_NOT_FOUND: {},
  WRITING_TEST_COUNT_INVALID: {},
  WRITING_TEST_FACTOR_INVALID: {},
  WRITING_TEST_ENTRANT_INVALID: {},
  WRITING_TEST_ENTRANTS_DUPLICATE: {},
  WRITING_TEST_REVISION_CONFLICT: {},
  WRITING_TEST_MATCH_INVALID: {},
  WRITING_TEST_DECISION_CONFLICT: {},
  WRITING_TEST_STATE_INVALID: {},
  WRITING_TEST_PUBLICATION_CONFLICT: {},
  WRITING_TEST_OUTPUT_INCOMPATIBLE: {},
  WRITING_TEST_QUOTE_REQUIRED: {},
  WRITING_TEST_RUNNING: {},
  WRITING_TEST_MATERIAL_INVALID: {},
  WRITING_TEST_OPERATION_INVALID: {},
  WRITING_TEST_LEGACY_READ_ONLY: {},
  VOICE_CHECK_RETIRED: {},

  AUTHORING_SESSION_NOT_FOUND: {},
  AUTHORING_REVISION_CONFLICT: {},
  AUTHORING_RUNNING: { optional: ['active_job_id'] },
  AUTHORING_OUTPUT_INVALID: {},
  AUTHORING_NOT_READY: {},
  AUTHORING_MESSAGE_INVALID: {},
  AUTHORING_HISTORY_FULL: {},
  AUTHORING_SAVE_CONFLICT: {},
  AUTHORING_KIND_INVALID: {},
  AUTHORING_MODEL_REQUIRED: {},
  WRITING_VOICE_CANDIDATE_NOT_FOUND: {},
  WRITING_VOICE_CANDIDATES_NOT_READY: {},
  WRITING_VOICE_CANDIDATES_RUNNING: { required: ['active_job_id'] },
  WRITING_VOICE_CANDIDATE_OUTPUT_INVALID: {},
  WRITING_VOICE_CANDIDATE_MODEL_REQUIRED: {},
  UNKNOWN_FAILURE: {},
  AUTH_REQUIRED: {},
  INVALID_CREDENTIALS: {},
  TOO_MANY_ATTEMPTS: { required: ['retry_at'] },
  GOOGLE_SIGNIN_DISABLED: {},
  GOOGLE_EMAIL_UNVERIFIED: {},
  GOOGLE_ACCOUNT_MISMATCH: {},
  GOOGLE_SIGNIN_FAILED: {},
  INVALID_EMAIL: {},
  PASSWORD_TOO_SHORT: { required: ['min'] },
  PASSWORD_TOO_LONG: { required: ['max'] },
  VERIFICATION_LINK_INVALID: {},
  RESET_LINK_INVALID: {},
  EMAIL_ALREADY_VERIFIED: {},
  PASSWORD_NOT_SET: {},
  CURRENT_PASSWORD_WRONG: {},
  EMAIL_VERIFICATION_REQUIRED: {},
  CUSTOMER_KEY_MISMATCH: {},
  SUBSCRIPTION_NEEDS_METHOD: {},
  BILLING_UNAVAILABLE: {},
  BILLING_PAYMENT_PENDING: {},
  BILLING_STALE_QUOTE: {},
  BILLING_PACK_INVALID: {},
  BILLING_MASTER_ACCOUNT: {},
  TIER_NOT_SUBSCRIBABLE: {},
  BILLING_SELECTION_INVALID: {},
  SUBSCRIPTION_EXISTS: {},
  SUBSCRIPTION_REQUIRED: {},
  NO_CHANGE: {},
  NO_SCHEDULED_CHANGE: {},
  CHANGE_UNSUPPORTED: {},
  PAYMENT_METHOD_REQUIRED: {},
  CHARGE_FAILED: {},
  REFUND_FAILED: {},
  POST_NOT_FOUND: {},
  POST_FORBIDDEN: {},
  POST_BUSY: { optional: ['active_job_id'] },
  POST_CONTENT_STALE: {},
  POST_CONTENT_INVALID: {},
  POST_NOT_FINALIZED: {},
  POST_MACHINE_BASELINE_REQUIRED: {},
  POST_TARGET_LANGUAGE_REQUIRED: {},
  POST_TARGET_LANGUAGE_UNSUPPORTED: {},
  POST_FILENAME_TAKEN: { optional: ['filename'] },
  UPLOAD_INVALID: {},
  UPLOAD_NOT_FOUND: {},
  UPLOAD_OBJECT_MISSING: {},
  VOICE_REQUIRED: {},
  VOICE_NOT_FOUND: {},
  VOICE_DELETED: {},
  VOICE_NOT_MADE: {},
  VOICE_NOT_READY: {},
  VOICE_PROMPT_NOT_FOUND: {},
  VOICE_PROMPT_ANSWERED: {},
  VOICE_ANSWER_REQUIRED: {},
  VOICE_PHOTO_REQUIRED: {},
  VOICE_NO_PREVIOUS_ANALYSIS: {},
  VOICE_CHECK_PROMPT_UNANSWERED: {},
  VOICE_CHECK_PHOTO_UNSUPPORTED: {},
  VOICE_CHECK_NOT_FOUND: {},
  VOICE_NAME_REQUIRED: {},
  VOICE_NAME_TOO_LONG: { required: ['actual', 'max'] },
  VOICE_NAME_TAKEN: {},
  VOICE_BUSY: {},
  VOICE_SAMPLE_TOO_SHORT: { required: ['actual', 'min'] },
  VOICE_SAMPLE_NOT_FOUND: {},
  VOICE_ANALYZE_MODEL_REQUIRED: {},
  VOICE_INVALID_LIFECYCLE: {},
  CLIP_RATIO_UNSUPPORTED: {},
  CLIP_INVALID_INPUT: {
    optional: ['cut_id', 'segment_id', 'observation_id', 'field', 'check'],
  },
  CLIP_COPY_TOO_LONG: {},
  CLIP_INSUFFICIENT_FOOTAGE: {},
  CLIP_LAYOUT_SAFE_AREA: {},
  CLIP_LAYOUT_SIZE: {},
  CLIP_LAYOUT_OVERLAP: {},
  CLIP_LAYOUT_MOTION: {},
  CLIP_LAYOUT_ANCHOR_STEP: {},
  CLIP_LAYOUT_FREQUENCY: {},
  CLIP_LAYOUT_DISCLOSURE: {},
  CLIP_LAYOUT_KIND: {},
  CLIP_LAYOUT_CONTRAST: {},
  CLIP_DISCLOSURE_REQUIRED: {},
  CLIP_TARGET_DURATION_REQUIRED: {},
  CLIP_PREVIEW_BUSY: {},
  CLIP_PREVIEW_TOO_LARGE: {},
  CLIP_PREVIEW_UNAVAILABLE: {},
  CLIP_PREVIEW_TIMEOUT: {},
  CLIP_SOURCE_UNAVAILABLE: {},
  CLIP_SOURCE_EXPIRED: {},
  CLIP_SOURCE_MISSING: {},
  CLIP_BUSY: {},
  CLIP_PLAN_CONFLICT: {},
  CLIP_SPOKEN_CONFLICT: { required: ['reason'] },
  CLIP_COMPOSITION_INVALID: {
    required: ['element_id', 'line', 'reason'],
    optional: ['label', 'min', 'max', 'actual'],
  },
  CLIP_COMPOSITION_UNAVAILABLE: {},
  CLIP_INVALID_MEDIA: {},
  CLIP_INPUT_TOO_LARGE: {},
  CLIP_ANALYSIS_TOO_LARGE: {},
  CLIP_WORKSPACE_LIMIT: {},
  CLIP_SERVER_EXPORT_PLAN_REQUIRED: {},
  CLIP_SERVER_RENDER_OVERLOADED: {},
  CLIP_SERVER_RENDER_ACCOUNT_BUSY: {},
  CLIP_SERVER_EXPORT_EXHAUSTED: {
    required: ['allowance', 'used', 'reserved', 'remaining'],
    optional: ['renews_at'],
  },
  CLIP_MODEL_INPUT_UNSUPPORTED: {},
  CLIP_PROCESSING_FAILED: {},
  CLIP_MEDIA_UNAVAILABLE: {},
  CLIP_MEDIA_WAIT_EXPIRED: {},
  CLIP_MEDIA_RETRY_EXHAUSTED: {},
  CLIP_MEDIA_TIMEOUT: {},
  CLIP_QUOTE_REQUIRED: {},
  CLIP_CANCELLATION_POLICY_REQUIRED: {},
  CLIP_FINALIZED: {},
  CLIP_FINALIZATION_CONFLICT: {},
  CLIP_FINALIZATION_INVALID: {},
  CLIP_QUOTE_EXPIRED: {},
  CLIP_QUOTE_CHANGED: {},
  CLIP_CREDIT_CEILING_EXCEEDED: { required: ['required', 'approved'] },
  CLIP_MODEL_PRICING_UNAVAILABLE: {},
  AI_FX_RATE_UNAVAILABLE: {},
  CLIP_MODEL_VIDEO_INPUT_ABSENT: { required: ['model'] },
  CLIP_MODEL_INLINE_ENDPOINT_UNAVAILABLE: { required: ['model'] },
  CLIP_MODEL_REQUIRED_PARAMETERS_UNSUPPORTED: { required: ['model'] },
  CLIP_MODEL_PRICE_CEILING_UNAVAILABLE: { required: ['model'] },
  CLIP_NOT_FOUND: {},
  CLIP_TEMPLATE_NAME_TAKEN: {},
  TEMPLATE_NOT_FOUND: {},
  TEMPLATE_NAME_REQUIRED: {},
  TEMPLATE_BODY_REQUIRED: {},
  TEMPLATE_NAME_TAKEN: {},
  TEMPLATE_LIMIT_REACHED: {},
  TEMPLATE_FIELD_TOO_LONG: { required: ['actual', 'max'], optional: ['field'] },
  // Both numbers have a ceiling (100–10,000 characters and the tag range, TMPL-6), so `max` is
  // always there.
  TEMPLATE_NUMBER_OUT_OF_RANGE: { required: ['actual', 'min', 'max'], optional: ['field'] },
  // `area` names the part that failed (TMPL-20); a refusal without it reads as the body's.
  TEMPLATE_PARSE_FAILED: { required: ['line', 'reason'], optional: ['area'] },
  TEMPLATE_REQUIRED_ANSWER_MISSING: { required: ['label'] },
  TEMPLATE_REQUEST_EMPTY: {},
  TEMPLATE_HEADING_INPUT_INVALID: {},
  TEMPLATE_REQUEST_RUNNING: {},
  TEMPLATE_SAMPLE_UNAVAILABLE: {},
  TEMPLATE_REQUEST_ANSWER_INVALID: {},
  TEMPLATE_REQUEST_NOT_READY: {},
  PURPOSE_NOT_FOUND: {},
  GUIDELINE_NOT_FOUND: {},
  GUIDELINE_TEXT_REQUIRED: {},
  GUIDELINE_TEXT_TOO_LONG: { required: ['actual', 'max'] },
  GUIDELINE_TITLE_TOO_LONG: { required: ['actual', 'max'] },
  CLIP_RENDER_NOT_SAMPLED: {},
  GUIDELINE_TEXT_TAKEN: {},
  GUIDELINE_SCOPE_INVALID: {},
  GUIDELINE_TEMPLATE_NOT_FOUND: {},
  GUIDELINE_FIELD_NOT_FOUND: {},
  GUIDELINE_LIMIT_REACHED: { required: ['max'] },
  GUIDELINE_CANDIDATE_NOT_FOUND: {},
  GUIDELINE_DEFAULT_NOT_FOUND: {},
  // 기억 (MEM r1). The cap and the two ceilings name their numbers, because the copy the
  // user reads has to say them and the client owns no copy of the bound.
  THUMBNAIL_TEMPLATE_NOT_FOUND: {},
  THUMBNAIL_TEMPLATE_NAME_REQUIRED: {},
  THUMBNAIL_TEMPLATE_NAME_TAKEN: {},
  THUMBNAIL_REQUEST_REQUIRED: {},
  THUMBNAIL_WORDS_INVALID: {},
  THUMBNAIL_FIELD_TOO_LONG: { required: ['actual', 'max'], optional: ['field'] },
  MARKET_LISTING_NOT_FOUND: {},
  MARKET_SOURCE_NOT_FOUND: {},
  MARKET_SHARE_INVALID: { optional: ['field'] },
  MEMORY_NOT_FOUND: {},
  MEMORY_TEXT_REQUIRED: {},
  MEMORY_TEXT_TOO_LONG: { required: ['actual', 'max'] },
  MEMORY_TEXT_TAKEN: {},
  MEMORY_KIND_INVALID: {},
  MEMORY_TAG_REQUIRED: {},
  MEMORY_TAGS_TOO_MANY: { required: ['actual', 'max'] },
  MEMORY_LIMIT_REACHED: { required: ['max'] },
  MEMORY_EXTRACTION_NOT_READY: {},
  MEMORY_ANALYZE_MODEL_REQUIRED: {},
  MODEL_STAGE_REQUIRED: {},
  MODEL_STAGE_INVALID: {},
  MODEL_NOT_REGISTERED: { optional: ['slot', 'model'] },
  MODEL_PURPOSE_INVALID: {},
  MODEL_PURPOSE_INELIGIBLE: {},
  MODEL_FREE_INELIGIBLE: {},
  MODEL_PURPOSE_NOT_REGISTERED: {},
  // The operator's estimator-combo assignment (QUOTA-39): a combo that is not one of the
  // four, or a request missing the combo or one of its two models.
  COMBO_UNKNOWN: {},
  COMBO_INCOMPLETE: {},
  MODEL_DISABLED: { optional: ['slot', 'model'] },
  MODEL_UNSUITABLE: { optional: ['slot', 'model', 'stage', 'grade', 'required_plan'] },
  MODEL_PLAN_REQUIRED: { optional: ['slot', 'model', 'stage', 'grade', 'required_plan'] },
  MODEL_UNCLASSIFIED: { optional: ['slot', 'model', 'stage', 'grade', 'required_plan'] },
  MODEL_FREE_PATH_UNAVAILABLE: { optional: ['slot', 'model', 'stage', 'grade', 'required_plan'] },
  MODEL_CANDIDATES_DUPLICATE: { optional: ['slot', 'model'] },
  MODEL_LAB_CANDIDATES_INVALID: {},
  MODEL_COMPARISON_PAIR_INCOMPLETE: {},
  MODEL_RECOMMENDATION_NOT_FOUND: {},
  // A recommendation set names nine refs, so its refusal names every one that blocks it —
  // grouped by cause, because "retired" and "unusable here" are different problems.
  MODEL_SET_UNAVAILABLE: {
    required: ['models'],
    optional: [
      'unregistered',
      'disabled',
      'unsuitable',
      'plan_locked',
      'unclassified',
      'free_path',
    ],
  },
  // An operator's draft set is refused whole (MODEL-70): `fields` lists the offending field
  // keys and each key carries its own cause, so the editor marks every field at once.
  MODEL_SET_INVALID: {
    optional: [
      'fields',
      'label',
      'observe_active',
      'observe_candidate_a',
      'observe_candidate_b',
      'analyze_active',
      'write_active',
      'write_candidate_a',
      'write_candidate_b',
    ],
  },
  MODEL_SET_LIMIT: { required: ['limit'] },
  MODEL_NOT_FOUND: {},
  MODEL_ID_REQUIRED: {},
  MODEL_REASONING_INVALID: {},
  GENERATION_WRITE_MODEL_REQUIRED: {},
  GENERATION_OBSERVE_MODEL_REQUIRED: {},
  // The chosen observe model cannot watch a clip. The ref is allowlisted because the fix is to
  // pick another model and the message names the one that cannot (VIDEO-11).
  MODEL_VIDEO_UNSUPPORTED: { optional: ['model'] },
  POST_VIDEO_LIMIT: {},
  POST_PHOTO_LIMIT: {},
  // A data-field answer the client should have bounded itself: the write screen counts both
  // halves down, so these only appear when something bypassed it (TMPL-43).
  POST_TEMPLATE_ANSWER_TOO_LONG: { required: ['max'], optional: ['field', 'actual'] },
  POST_TEMPLATE_ANSWER_INVALID: {},
  // 발행됨 and 분야 (POST r11, QUAL r3). None carries a param: each copy is fixed text.
  POST_PUBLISHED_LOCKED: {},
  POST_PUBLISHED_URL_INVALID: {},
  POST_FIELD_NOT_FOUND: {},
  POST_QUALITY_RULE_INVALID: {},
  // The list's paging and narrowing (POST r15): a request the browser never builds.
  POST_LIST_REQUEST_INVALID: {},
  VOUCHER_INVALID: {},
  VOUCHER_NOT_FOUND: {},
  VOUCHER_REDEEMED: {},
  VOUCHER_EXPIRED: {},
  VOUCHER_REVOKED: {},
  UPLOAD_VIDEO_UNSUPPORTED: {},
  UPLOAD_VIDEO_INVALID: {},
  GENERATION_TARGET_LENGTH_INVALID: {},
  POST_TAG_COUNT_INVALID: {},
  POST_TARGET_LENGTH_INVALID: { required: ['min', 'max'] },
  POST_STORYLINE_MISSING: {},
  POST_STORYLINE_FILE_UNKNOWN: { required: ['file'] },
  POST_STORYLINE_INVALID: { optional: ['max'] },
  CLIP_UPLOAD_TEXT_LIMIT: { required: ['max', 'tags'] },
  CLIP_UPLOAD_TEXT_CONFIRMATION_REQUIRED: {},
  CLIP_PUBLISHED_URL_INVALID: {},
  CLIP_STORYLINE_MISSING: {},
  CLIP_STORYLINE_INVALID: {},
  POST_PHOTO_MISSING: { required: ['count'] },
  POST_IMAGE_ROTATION_INVALID: {},
  POST_PHOTO_ORDER_STALE: {},
  ADVERTISER_GUIDE_TOO_LONG: { required: ['max'], optional: ['field', 'actual'] },
  ADVERTISER_GUIDE_ITEM_INVALID: { optional: ['field'] },
  GENERATION_ALREADY_RUNNING: { optional: ['active_job_id'] },
  GENERATION_VOICE_MISMATCH: {},
  REVISION_INSTRUCTION_REQUIRED: {},
  REVISION_INSTRUCTION_TOO_LONG: { required: ['max'] },
  REVISION_CONTENT_REQUIRED: {},
  CONTENT_LANGUAGE_REQUIRED: {},
  EXPERIMENT_NOT_FOUND: {},
  EXPERIMENT_FORBIDDEN: {},
  EXPERIMENT_STAGE_INVALID: {},
  EXPERIMENT_MODELS_REQUIRED: {},
  EXPERIMENT_CANDIDATES_DUPLICATE: {},
  EXPERIMENT_TARGET_LENGTH_INVALID: {},
  EXPERIMENT_STATE_INVALID: {},
  EXPERIMENT_CANDIDATE_NOT_FOUND: {},
  EXPERIMENT_SNAPSHOT_UNAVAILABLE: {},
  EXPERIMENT_RETRY_MODEL_UNAVAILABLE: {},
  EXPERIMENT_VOICE_UNAVAILABLE: {},
  EXPERIMENT_ALREADY_RUNNING: { optional: ['active_job_id', 'experiment_id'] },
  EXPERIMENT_POST_FINALIZED: {},
  EXPERIMENT_BADGES_INVALID: {},
  JOB_NOT_FOUND: {},
  JOB_FORBIDDEN: {},
  JOB_INTERRUPTED: {},
  JOB_PANICKED: {},
  JOB_HANDLER_MISSING: {},
  PROVIDER_DISABLED: {},
  // The model's catalog label and why it cannot serve (gone | provider_policy), where known.
  MODEL_UNAVAILABLE: { optional: ['model', 'cause'] },
  MODEL_RATE_LIMITED: {},
  MODEL_UNSUPPORTED: {},
  MODEL_OUTPUT_INVALID: {},
  MODEL_OUTPUT_TRUNCATED: {},
  NETWORK_UNAVAILABLE: {},
  // Plan enforcement (QUOTA-18, QUOTA-25). The two budget axes carry micro-USD integers and the count
  // axis carries a plain count; both are rendered through the catalogs' formatters, so the
  // server never has to guess the reader's currency or timezone.
  INSUFFICIENT_CREDITS: { required: ['required', 'balance', 'renews_at'] },
  PLAN_REQUIRED: {},
  MASTER_ONLY: {},
  LAST_MASTER: {},
  MASTER_SELF_PLAN: {},
  USER_NOT_FOUND: {},
  USER_ID_REQUIRED: {},
} as const satisfies Readonly<Record<AppFailureReason, FailureParamSpec>>

export interface AppFailure {
  readonly reason: AppFailureReason
  readonly params: Readonly<Record<string, string>>
  readonly technicalDetail?: string
}

const unknownFailure: AppFailure = {
  reason: 'UNKNOWN_FAILURE',
  params: {},
}

function isKnownReason(reason: string): reason is AppFailureReason {
  return Object.hasOwn(appFailureSpecs, reason)
}

function validateParams(
  reason: AppFailureReason,
  params: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> | undefined {
  const spec: FailureParamSpec = appFailureSpecs[reason]
  const required = new Set(spec.required ?? [])
  const allowed = new Set([...(spec.required ?? []), ...(spec.optional ?? [])])

  for (const key of required) {
    if (!Object.hasOwn(params, key) || typeof params[key] !== 'string') return undefined
  }
  for (const [key, value] of Object.entries(params)) {
    if (!allowed.has(key) || typeof value !== 'string') return undefined
  }
  return Object.freeze({ ...params })
}

export function normalizeAppFailure(
  value: Pick<AppErrorDetail, 'reason' | 'params'> & { technicalDetail?: string },
): AppFailure {
  if (!isKnownReason(value.reason)) {
    return value.technicalDetail
      ? { ...unknownFailure, technicalDetail: value.technicalDetail }
      : unknownFailure
  }
  const params = validateParams(value.reason, value.params)
  if (!params) {
    return value.technicalDetail
      ? { ...unknownFailure, technicalDetail: value.technicalDetail }
      : unknownFailure
  }
  return {
    reason: value.reason,
    params,
    ...(value.technicalDetail ? { technicalDetail: value.technicalDetail } : {}),
  }
}

export function appFailureFromConnect(error: unknown): AppFailure {
  const details = ConnectError.from(error).findDetails(AppErrorDetailSchema)
  if (details.length !== 1) return unknownFailure
  return normalizeAppFailure(details[0])
}

export function appFailureFromProto(failure?: ProtoFailure): AppFailure {
  if (!failure) return unknownFailure
  return normalizeAppFailure({
    reason: failure.reason,
    params: failure.params,
    technicalDetail: failure.technicalDetail || undefined,
  })
}

/** Whether the same request is worth sending again. A refusal the server will repeat for the
 *  same body (invalid, conflict, not found, refused) is not; a connection or capacity failure
 *  is. Callers with a queue ask this rather than reading Connect codes themselves (ARCH-17). */
export function retriableTransportFailure(error: unknown): boolean {
  const code = ConnectError.from(error).code
  return (
    code === Code.Unavailable ||
    code === Code.DeadlineExceeded ||
    code === Code.Unknown ||
    code === Code.Internal ||
    code === Code.ResourceExhausted ||
    code === Code.Aborted
  )
}
