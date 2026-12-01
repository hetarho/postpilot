import { overlayText } from './request'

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
