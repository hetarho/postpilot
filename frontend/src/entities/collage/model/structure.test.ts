import { describe, expect, it } from 'vitest'
import { coverTitle, structureChanges, withLayout } from './structure'
import type { CollageStructure, PostCover } from './types'

const three: CollageStructure = {
  layout: 'three',
  ratio: 'square',
  cells: [
    { id: 'a', name: '전경', question: '공간 전체가 보이나요?' },
    { id: 'b', name: '대표 메뉴', question: '메뉴가 가까이 보이나요?' },
    { id: 'c', name: '분위기', question: '' },
  ],
  divider: { width: 'medium', color: 'paper' },
  title: { place: 'top', font: 'gothic', color: 'ink' },
  titleRule: '',
  decorNote: '',
}

describe('a market copy is saved only for a change of structure', () => {
  it('finds no change in an untouched copy, so a renamed copy alone is not saved', () => {
    expect(
      structureChanges(three, { ...three, cells: three.cells.map((cell) => ({ ...cell })) }),
    ).toEqual([])
  })

  it('names fewer cells, renamed cells, a new order and a moved title', () => {
    const two = withLayout(three, 'two')
    const changed: CollageStructure = {
      ...two,
      cells: [
        { ...two.cells[1], name: '음료' },
        { ...two.cells[0], name: '공간' },
      ],
      title: { ...two.title, place: 'bottom' },
    }
    expect(structureChanges(three, changed)).toEqual([
      { kind: 'cells', from: 3, to: 2 },
      { kind: 'names', count: 2 },
      { kind: 'order' },
      { kind: 'titlePlace', to: 'bottom' },
    ])
  })
})

describe('a cover title that was the 가제 follows it, without AI', () => {
  const cover = {
    title: '성수동 라테',
    postTitleAtChoice: '성수동 라테',
    followsPostTitle: true,
  } as PostCover

  it('takes the new 가제 and says it did', () => {
    expect(coverTitle(cover, '성수동 라테 한 잔')).toEqual({
      title: '성수동 라테 한 잔',
      followed: true,
    })
  })

  it('keeps a title of the cover’s own', () => {
    expect(
      coverTitle({ ...cover, title: '라테 한 잔', followsPostTitle: false }, '새 가제'),
    ).toEqual({
      title: '라테 한 잔',
      followed: false,
    })
  })
})
