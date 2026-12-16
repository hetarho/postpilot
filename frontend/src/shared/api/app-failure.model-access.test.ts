import { describe, expect, it } from 'vitest'

import { normalizeAppFailure } from './app-failure'

interface Case {
  reason: string
  params: Record<string, string>
}

const unsuitable: Record<string, string> = {
  model: 'm-1',
  stage: 'write',
  grade: '',
  required_plan: '',
}
const cases: Case[] = [
  { reason: 'MODEL_UNSUITABLE', params: unsuitable },
  { reason: 'MODEL_UNCLASSIFIED', params: unsuitable },
  {
    reason: 'MODEL_FREE_PATH_UNAVAILABLE',
    params: { model: 'm-1', stage: 'write', grade: 'free', required_plan: '' },
  },
]

describe('model-access refusal params', () => {
  for (const { reason, params } of cases) {
    it(`${reason} keeps the params the server sends`, () => {
      expect(normalizeAppFailure({ reason, params })).toEqual({ reason, params })
    })
    it(`${reason} keeps the params with a slot`, () => {
      const withSlot = { ...params, slot: 'writer' }
      expect(normalizeAppFailure({ reason, params: withSlot })).toEqual({
        reason,
        params: withSlot,
      })
    })
    it(`${reason} still refuses an unlisted key`, () => {
      expect(normalizeAppFailure({ reason, params: { ...params, media: 'private' } })).toEqual({
        reason: 'UNKNOWN_FAILURE',
        params: {},
      })
    })
  }
})
