import { expect, it } from 'vitest'
import { BLANK_TEXT } from '@/entities/market-item'
import { fillBlanks } from '@/features/import-market-item'
import {
  MASK,
  OPEN_TOPIC,
  findPrivateShapes,
  keptText,
  publicStructure,
  topicsOf,
} from './public-copy'

const original = {
  titleArea: '하루결 <write>동네와 대표 메뉴</write>',
  body: [
    '성수역에서 걸어가는 길',
    '<slot kind="photo"/>',
    '<write>성수로 12 찾아가는 길</write>',
    '<write>메뉴 소개</write>',
    '<ask label="예약 문의">02-000-0000으로 예약했나요?</ask>',
    '',
    '오늘도 좋은 하루 보내세요',
  ].join('\n'),
}

// The public copy keeps the places in order and drops every line of the owner's fixed text: in
// the body each becomes a blank place, in the title area it simply goes.
it('empties fixed text into blank places and keeps the places', () => {
  const copy = publicStructure(original, new Set(), [])
  expect(copy.fixed).toBe(3)
  expect(copy.titleArea).toBe('<write>동네와 대표 메뉴</write>')
  expect(copy.body.split('\n')).toEqual([
    BLANK_TEXT,
    '<slot kind="photo"/>',
    '<write>성수로 12 찾아가는 길</write>',
    '<write>메뉴 소개</write>',
    '<ask label="예약 문의">02-000-0000으로 예약했나요?</ask>',
    '',
    BLANK_TEXT,
  ])
  expect(topicsOf(copy.titleArea, copy.body)).toEqual([
    '동네와 대표 메뉴',
    '성수로 12 찾아가는 길',
    '메뉴 소개',
  ])
})

// Shape only, no AI: what is kept is searched for address, phone and link shapes, and each one
// the owner removes is masked wherever it stands; a removed topic keeps its place, not its words.
it('flags address and phone shapes in what is kept, and masks the ones removed', () => {
  const unmasked = publicStructure(original, new Set(), [])
  const findings = findPrivateShapes(keptText(unmasked, '카페 구조 www.harugyeol.com'))
  expect(findings.map((finding) => [finding.kind, finding.text])).toEqual([
    ['link', 'www.harugyeol.com'],
    ['address', '성수로 12'],
    ['phone', '02-000-0000'],
  ])
  const copy = publicStructure(original, new Set(['메뉴 소개']), findings)
  expect(copy.body).toContain(`<write>${MASK} 찾아가는 길</write>`)
  expect(copy.body).toContain(`<write>${OPEN_TOPIC}</write>`)
  expect(copy.body).toContain(`${MASK}으로 예약했나요?`)
  expect(copy.body).not.toContain('02-000-0000')
})

// A copy taken from 마켓 leaves a blank place out unless its new owner writes their own words.
it('fills blank places in order and leaves out the empty ones', () => {
  const body = [BLANK_TEXT, '<slot kind="photo"/>', BLANK_TEXT].join('\n')
  expect(fillBlanks(body, ['어서 오세요', ''])).toBe('어서 오세요\n<slot kind="photo"/>')
  expect(fillBlanks(body, [])).toBe('<slot kind="photo"/>')
})
