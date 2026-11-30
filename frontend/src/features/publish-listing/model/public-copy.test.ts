import { describe, expect, it } from 'vitest'
import { blankFixedPhrases, fixedPhraseCount, publicMarks, publicTexts } from './public-copy'

const BODY = [
  '<write>방문한 이유</write>',
  '<slot kind="photo"/>',
  '<ask label="주문한 메뉴" required="true">무엇을 주문했나요?</ask>',
  '',
  '오늘도 좋은 하루 보내세요',
].join('\n')

// 공개 전 점검: the app marks shapes only — a phone number, an address, a link — and leaves every
// fixed phrase of a template blank; nothing else is decided for the owner.
describe('the public copy of a listing', () => {
  it('counts and blanks the fixed phrases and keeps the structure', () => {
    expect(fixedPhraseCount(BODY)).toBe(1)
    const blank = blankFixedPhrases(BODY)
    expect(blank).not.toContain('오늘도 좋은 하루 보내세요')
    expect(blank).toContain('<ask label="주문한 메뉴" required="true">무엇을 주문했나요?</ask>')
  })

  it('marks a phone number, an address and a link, and removes only those chosen', () => {
    const texts = {
      memo: '가게 문의 02-000-0000은 사진 아래 작게. 위치 연무장길 12-3',
      intro: '블로그 blog.naver.com/haru 에서도 봐요',
      description: '',
      body: BODY,
    }
    const marks = publicMarks(texts)
    expect(marks.map((mark) => [mark.kind, mark.text])).toEqual([
      ['phone', '02-000-0000'],
      ['address', '연무장길 12-3'],
      ['link', 'blog.naver.com/haru'],
    ])
    const copy = publicTexts(
      texts,
      marks.filter((mark) => mark.kind === 'phone'),
    )
    expect(copy.memo).not.toContain('02-000-0000')
    expect(copy.memo).toContain('연무장길 12-3')
    expect(copy.intro).toContain('blog.naver.com/haru')
    expect(copy.body).not.toContain('오늘도 좋은 하루 보내세요')
  })
})
