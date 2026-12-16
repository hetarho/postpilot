import { Code, ConnectError } from '@connectrpc/connect'
import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'

import { AppErrorDetailSchema, FailureSchema } from './gen/postpilot/v1/error_pb'
import { appFailureFromConnect, appFailureFromProto, normalizeAppFailure } from './app-failure'

describe('application failure boundary', () => {
  it('keeps an approved clip ceiling refusal typed without accepting extra metadata', () => {
    const reason = 'CLIP_CREDIT_CEILING_EXCEEDED'
    const params = { required: '20', approved: '18' }
    expect(normalizeAppFailure({ reason, params })).toEqual({ reason, params })
    expect(normalizeAppFailure({ reason, params: { required: '20' } })).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })
    expect(normalizeAppFailure({ reason, params: { ...params, media: 'private' } })).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })
  })
  // T333's refusal names the area that failed once a template has a title area (TMPL-50). Without
  // `area` in the spec it would degrade to the generic reason and lose the line and the reason.
  it('keeps a template parse refusal typed with or without the area that failed', () => {
    const reason = 'TEMPLATE_PARSE_FAILED'
    const body = { line: '2', reason: 'unclosed_tag' }
    const title = { ...body, area: 'title_area' }
    expect(normalizeAppFailure({ reason, params: body })).toEqual({ reason, params: body })
    expect(normalizeAppFailure({ reason, params: title })).toEqual({ reason, params: title })
    expect(normalizeAppFailure({ reason, params: { area: 'title_area' } })).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })
  })
  it('keeps the clip invalid-input refusal typed for cut, segment and observation targets', () => {
    const reason = 'CLIP_INVALID_INPUT'
    const cases: Record<string, string>[] = [
      { cut_id: 'c1', check: 'x' },
      { segment_id: 's1', check: 'x' },
      { observation_id: 'o1', field: 'f', check: 'x' },
    ]
    for (const params of cases) {
      expect(normalizeAppFailure({ reason, params })).toEqual({ reason, params })
    }
    expect(normalizeAppFailure({ reason, params: { check: 'x', media: 'p' } })).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })
  })
  it('keeps the authoring unavailable refusal typed with or without a destination', () => {
    const reason = 'AUTHORING_FEATURE_UNAVAILABLE'
    expect(normalizeAppFailure({ reason, params: {} })).toEqual({ reason, params: {} })
    expect(normalizeAppFailure({ reason, params: { destination: 'd' } })).toEqual({
      reason,
      params: { destination: 'd' },
    })
    expect(normalizeAppFailure({ reason, params: { other: 'd' } })).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })
  })
  it('decodes one known Connect detail without consulting rawMessage', () => {
    const error = new ConnectError('private backend prose', Code.InvalidArgument, undefined, [
      {
        desc: AppErrorDetailSchema,
        value: {
          reason: 'VOICE_SAMPLE_TOO_SHORT',
          params: { actual: '20', min: '200' },
        },
      },
    ])

    expect(appFailureFromConnect(error)).toEqual({
      reason: 'VOICE_SAMPLE_TOO_SHORT',
      params: { actual: '20', min: '200' },
    })
  })

  const malformedDetails: Array<{
    reason: string
    params: Record<string, string>
  }> = [
    { reason: 'NOT_REGISTERED', params: {} },
    { reason: 'VOICE_SAMPLE_TOO_SHORT', params: { actual: '20' } },
    {
      reason: 'VOICE_SAMPLE_TOO_SHORT',
      params: { actual: '20', min: '200', leaked: 'secret' },
    },
  ]

  it.each(malformedDetails)('maps unknown or malformed detail to the generic reason', (detail) => {
    expect(normalizeAppFailure(detail)).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })
  })

  it('maps missing or duplicate Connect details to the generic reason', () => {
    expect(appFailureFromConnect(new ConnectError('raw only', Code.NotFound))).toEqual({
      reason: 'UNKNOWN_FAILURE',
      params: {},
    })

    const detail = {
      desc: AppErrorDetailSchema,
      value: { reason: 'POST_NOT_FOUND', params: {} },
    } as const
    expect(
      appFailureFromConnect(
        new ConnectError('ambiguous', Code.NotFound, undefined, [detail, detail]),
      ),
    ).toEqual({ reason: 'UNKNOWN_FAILURE', params: {} })
  })

  it('keeps optional technical detail as inert text on a durable failure', () => {
    const failure = create(FailureSchema, {
      reason: 'MODEL_UNAVAILABLE',
      params: {},
      technicalDetail: '<img src=x onerror=alert(1)>',
    })

    expect(appFailureFromProto(failure)).toEqual({
      reason: 'MODEL_UNAVAILABLE',
      params: {},
      technicalDetail: '<img src=x onerror=alert(1)>',
    })
  })
})
