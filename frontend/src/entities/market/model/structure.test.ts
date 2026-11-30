import { describe, expect, it } from 'vitest'
import { adoptedBody, findFlags, sellerCredits, startingChoices, withoutFlags } from './structure'
import type { MarketPart, ReceivedTemplate } from './types'

const PARTS: MarketPart[] = [
  { kind: 'role', text: '고른 이유' },
  { kind: 'phrase', slot: 2, before: '첫인상' },
  { kind: 'role', text: '첫인상' },
  { kind: 'photo', count: 2 },
  { kind: 'phrase', slot: 5, before: '총평' },
  { kind: 'role', text: '총평' },
  { kind: 'ask', label: '숙박 기간', prompt: '언제 묵었나요?', required: true },
]
const encode = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')

describe('market structure', () => {
  it('builds the adopted body from the owner’s own words, dropping what they dropped', () => {
    const choices = startingChoices(PARTS)
    const copy = {
      parts: PARTS,
      ...choices,
      phrases: [
        { ...choices.phrases[0]!, mode: 'own', text: '문을 열자 <바다>' },
        { ...choices.phrases[1]!, mode: 'drop' },
      ],
      asks: [{ ...choices.asks[0]!, label: '머문 기간' }],
      photos: [{ ...choices.photos[0]!, count: 3 }],
    } as ReceivedTemplate
    expect(adoptedBody(copy, encode).split('\n')).toEqual([
      '<write>고른 이유</write>',
      '문을 열자 &lt;바다>',
      '<write>첫인상</write>',
      '<slot kind="photo" count="3"/>',
      '<write>총평</write>',
      '<ask label="머문 기간" required="true">언제 묵었나요?</ask>',
    ])
  })

  it('marks addresses, phone numbers and links by their shape alone', () => {
    const text = '애월읍 ○○로 12 독채예요. 문의 010-2345-6789, https://example.com/a 참고'
    const flags = findFlags(text)
    expect(flags.map((flag) => [flag.kind, flag.text])).toEqual([
      ['phone', '010-2345-6789'],
      ['link', 'https://example.com/a'],
      ['address', '애월읍 ○○로 12'],
    ])
    expect(withoutFlags(text, flags.slice(0, 1))).toBe(
      '애월읍 ○○로 12 독채예요. 문의 , https://example.com/a 참고',
    )
  })

  it('gives the seller 70% of a sale', () => {
    expect(sellerCredits(20)).toBe(14)
    expect(sellerCredits(10)).toBe(7)
  })
})
