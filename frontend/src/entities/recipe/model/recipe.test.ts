import { describe, expect, it } from 'vitest'
import { templateMemo } from './memo'
import { privacyMarks } from './privacy'

describe('a shared 만드는 법 carries the way of making, never the owner’s own words', () => {
  it('turns a template body into its 구성 메모 with every fixed phrase left blank', () => {
    expect(
      templateMemo(
        [
          '<write>방문한 이유와 첫인상</write>',
          '<slot kind="photo" count="2"/>',
          '<ask label="주문한 메뉴" required="true">무엇을 얼마에 주문했나요?</ask>',
          '<repeat each="photo">',
          '<slot kind="photo"/>',
          '</repeat>',
          '',
          '오늘도 좋은 하루 보내세요',
          '성수동 카페 사장님 감사해요',
        ].join('\n'),
      ),
    ).toEqual([
      { kind: 'write', text: '방문한 이유와 첫인상' },
      { kind: 'photo', count: 2 },
      { kind: 'ask', text: '주문한 메뉴' },
      { kind: 'repeat' },
      { kind: 'photo', count: 1 },
      { kind: 'fixed' },
    ])
  })

  it('marks only text shaped like an address, a phone number or a link', () => {
    expect(privacyMarks('여백이 많고 선은 가늘게')).toEqual([])
    expect(
      privacyMarks('연무장길 12 근처', '문의 010-1234-5678', 'https://example.com/menu').map(
        (mark) => mark.kind,
      ),
    ).toEqual(['address', 'phone', 'link'])
  })
})
