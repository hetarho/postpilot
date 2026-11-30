import { describe, expect, it } from 'vitest'
import { canNudge, coverText, nudge, photoRect } from './geometry'
import type { CoverDraft } from './types'

const DRAFT: CoverDraft = {
  photo: 'IMG_1.jpg',
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  styleId: 'style',
  textMode: 'title',
  ownText: '',
}

describe('cover geometry', () => {
  it('covers the frame with the photo and slides it across the room left over', () => {
    // A 4:3 photo in a square frame: as tall as the frame, a third wider than it.
    const rect = photoRect('square', { width: 1200, height: 900 }, DRAFT)
    expect(rect.x).toBeCloseTo(-1 / 6)
    expect(rect.y).toBe(0)
    expect(rect.width).toBeCloseTo(4 / 3)
    expect(rect.height).toBeCloseTo(1)
    // Moved right as far as it goes, its left edge meets the frame's.
    const right = nudge(nudge(nudge(nudge(DRAFT, 'right'), 'right'), 'right'), 'right')
    expect(photoRect('square', { width: 1200, height: 900 }, right).x).toBeCloseTo(0)
    expect(canNudge(right, 'right')).toBe(false)
  })

  it('keeps the size between 1 and 2', () => {
    expect(canNudge(DRAFT, 'smaller')).toBe(false)
    const largest = nudge(nudge(nudge(nudge(DRAFT, 'bigger'), 'bigger'), 'bigger'), 'bigger')
    expect(largest.zoom).toBe(2)
    expect(canNudge(largest, 'bigger')).toBe(false)
  })

  it('writes the title, the owner’s own line, or nothing', () => {
    const style = { overlay: true }
    expect(coverText(DRAFT, style, ' 제목 ')).toBe('제목')
    expect(coverText({ ...DRAFT, textMode: 'own', ownText: '짧게' }, style, '제목')).toBe('짧게')
    expect(coverText({ ...DRAFT, textMode: 'none' }, style, '제목')).toBe('')
    expect(coverText(DRAFT, { overlay: false }, '제목')).toBe('')
  })
})
