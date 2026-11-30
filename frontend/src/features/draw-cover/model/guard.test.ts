import { expect, it } from 'vitest'
import { realThingRequested } from './guard'

it('refuses a request naming a real thing on the word typed first, and lets shapes through', () => {
  expect(realThingRequested('종이 질감 위에 가는 선 몇 개')).toBeUndefined()
  expect(realThingRequested('세럼 병 하나')).toBe('세럼')
  expect(realThingRequested('웃는 사람 얼굴')).toBe('사람')
})
