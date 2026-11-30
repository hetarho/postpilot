import { expect, it } from 'vitest'
import { personalMarks } from './personal-marks'

/** The app marks only what is shaped like an address, a phone number or a link; a shop's name
 *  or a personal word is the owner's to find by reading. */
it('marks address, phone and link shapes and nothing else', () => {
  expect(personalMarks('돌담과 입구가 보이나요? 한림읍 협재리 1424-3 입구')).toEqual([
    { kind: 'address', text: '협재리 1424-3' },
  ])
  expect(personalMarks('예약은 064-799-1234, 참고 https://blog.naver.com/haru/223401')).toEqual([
    { kind: 'link', text: 'https://blog.naver.com/haru/223401' },
    { kind: 'phone', text: '064-799-1234' },
  ])
  expect(personalMarks('하루결 커피 사장님이 추천한 자리')).toEqual([])
})
