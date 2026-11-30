import { adoptedBody, updateReceived, type ReceivedTemplate } from '@/entities/market'
import { encode, useCreateTemplate } from '@/entities/template'

/** Saves the finished copy as one of the owner's own templates — the same create every template
 *  goes through — and marks the copy as made. */
export function useSaveAdopted(ownerId: string) {
  const create = useCreateTemplate(ownerId)
  return {
    pending: create.isPending,
    failed: create.isError,
    save: async (copy: ReceivedTemplate) => {
      const template = await create.create({
        name: copy.finalName.trim(),
        description: copy.description.trim(),
        body: adoptedBody(copy, encode),
        titleArea: '',
      })
      const templateId = template.template?.id ?? ''
      updateReceived(ownerId, copy.id, { templateId })
      return templateId
    },
  }
}
