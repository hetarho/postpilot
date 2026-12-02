import { expect, it } from 'vitest'
import { projectCompositionDocument } from '@/entities/clip-project'
import { missingRequiredClipInputs } from './required-inputs'

const document = projectCompositionDocument(
  '<clip version="1"><field id="place" label="장소" required="true"/>' +
    '<field id="mood" label="분위기"/>' +
    '<group id="menu" label="메뉴" min="2" max="3"><field id="name" label="메뉴 이름" required="true"/></group>' +
    '<text id="hook" kind="fixed" role="hook" basis="output-start"/>' +
    '<text id="ending" kind="fixed" role="ending" basis="output-end"/></clip>',
)
const inputs = (
  values: Record<string, string>,
  items: Record<string, { id: string; values: Record<string, string> }[]> = {},
) => ({ compositionInputs: { values, items, associations: [] } })

it('names no field without a template', () => {
  expect(missingRequiredClipInputs(inputs({}), undefined)).toEqual([])
})

it('names each required field left blank, a group item not yet typed into included', () => {
  expect(missingRequiredClipInputs(inputs({}), document)).toEqual(['장소', '메뉴 이름'])
  expect(
    missingRequiredClipInputs(
      inputs({ place: ' ' }, { menu: [{ id: 'a', values: { name: '국수' } }] }),
      document,
    ),
  ).toEqual(['장소', '메뉴 이름'])
})

it('is released once every required answer holds text, optional ones staying free', () => {
  expect(
    missingRequiredClipInputs(
      inputs(
        { place: '제주' },
        {
          menu: [
            { id: 'a', values: { name: '국수' } },
            { id: 'b', values: { name: '밥' } },
          ],
        },
      ),
      document,
    ),
  ).toEqual([])
})
