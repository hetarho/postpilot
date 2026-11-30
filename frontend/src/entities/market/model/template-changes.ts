import type { StructureChange } from '@/entities/collage/@x/market'
import type { TemplateStructure } from './types'

/** What changed in a post template's structure: how many 자리, their names, questions, order and
 *  which ones repeat. A name of the whole template alone is not a change. */
export function templateChanges(
  before: TemplateStructure,
  after: TemplateStructure,
): StructureChange[] {
  const changes: StructureChange[] = []
  if (before.slots.length !== after.slots.length)
    changes.push({ kind: 'slots', from: before.slots.length, to: after.slots.length })
  const kept = after.slots.filter((slot) => before.slots.some((old) => old.id === slot.id))
  const old = (id: string) => before.slots.find((slot) => slot.id === id)!
  const names = kept.filter((slot) => old(slot.id).name.trim() !== slot.name.trim()).length
  if (names > 0) changes.push({ kind: 'names', count: names })
  const questions = kept.filter(
    (slot) => old(slot.id).question.trim() !== slot.question.trim(),
  ).length
  if (questions > 0) changes.push({ kind: 'questions', count: questions })
  const beforeOrder = before.slots
    .map((slot) => slot.id)
    .filter((id) => kept.some((slot) => slot.id === id))
  if (kept.map((slot) => slot.id).join() !== beforeOrder.join()) changes.push({ kind: 'order' })
  const repeat = kept.filter((slot) => old(slot.id).repeat !== slot.repeat).length
  if (repeat > 0) changes.push({ kind: 'repeat', count: repeat })
  return changes
}

export function copyTemplateStructure(structure: TemplateStructure): TemplateStructure {
  return { slots: structure.slots.map((slot) => ({ ...slot })) }
}
