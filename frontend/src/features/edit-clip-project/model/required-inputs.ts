import type { ClipProjectDraft, projectCompositionDocument } from '@/entities/clip-project'

type Document = NonNullable<ReturnType<typeof projectCompositionDocument>>

/** The labels of the selected template's required answers still empty (CLIP-225), in template
 *  order and each once. It is the rule `validClipProject` applies to a field's answer — a blank
 *  one is empty — read over the items the owner sees: a group holding a required field shows its
 *  effective minimum of items (CLIP-119), so an item not yet typed into counts as empty too. */
export function missingRequiredClipInputs(
  draft: Pick<ClipProjectDraft, 'compositionInputs'>,
  document: Document | undefined,
): string[] {
  if (!document) return []
  const inputs = draft.compositionInputs
  const empty = (values: Record<string, string> | undefined, id: string) => !values?.[id]?.trim()
  const missing = new Set<string>()
  for (const field of document.fields) {
    if (!field.required) continue
    if (field.group === '') {
      if (empty(inputs?.values, field.id)) missing.add(field.label)
      continue
    }
    const items = inputs?.items[field.group] ?? []
    const shown = Math.max(items.length, document.minima[field.group] ?? 0)
    for (let n = 0; n < shown; n++) {
      if (empty(items[n]?.values, field.id)) missing.add(field.label)
    }
  }
  return [...missing]
}
