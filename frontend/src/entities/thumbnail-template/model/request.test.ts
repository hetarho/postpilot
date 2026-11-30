import { overlayText, thumbnailPrompt } from './request'

describe('overlayText — the text choice', () => {
  const words = { title: '  성수동 라테 한 잔 ', custom: '바스크 치즈케이크' }

  it('writes the (edited) title, the owner’s own words, or nothing', () => {
    expect(overlayText('title', words)).toBe('성수동 라테 한 잔')
    expect(overlayText('custom', words)).toBe('바스크 치즈케이크')
    expect(overlayText('none', words)).toBe('')
  })

  it('never counts spaces as words', () => {
    expect(overlayText('custom', { title: '제목', custom: '   ' })).toBe('')
  })
})

describe('thumbnailPrompt — what the image AI receives beside the photo', () => {
  it('adds the words to write and the advertiser’s conditions to the template’s request', () => {
    expect(
      thumbnailPrompt({
        request: '아래쪽에 흰 손글씨로 제목을 써 주세요. ',
        text: '성수동 라테 한 잔',
        conditions: ['음료가 크게 보이게', ' ', '로고는 넣지 않기'],
      }),
    ).toBe(
      [
        '아래쪽에 흰 손글씨로 제목을 써 주세요.',
        '글자: “성수동 라테 한 잔”',
        '광고주 조건: 음료가 크게 보이게 / 로고는 넣지 않기',
      ].join('\n'),
    )
  })

  it('asks for no words when the choice is 글자 없음', () => {
    expect(thumbnailPrompt({ request: '필름 색감만 더해 주세요.', text: '' })).toBe(
      '필름 색감만 더해 주세요.\n글자는 넣지 마세요.',
    )
  })
})
