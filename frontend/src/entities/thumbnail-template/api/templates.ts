import { useMemo } from 'react'
import { useMutation, useQuery, useTransport } from '@connectrpc/connect-query'
import { useQueryClient } from '@tanstack/react-query'
import { ThumbnailService, appFailureFromConnect } from '@/shared/api'
import type { TextChoice, ThumbnailTemplate } from '../model/types'
import { invalidateThumbnailTemplates } from './cache'
import { toThumbnailTemplate, wordsOf } from './mappers'

/** The owner's thumbnail templates, newest first. */
export function useThumbnailTemplates(enabled = true): {
  templates: readonly ThumbnailTemplate[]
  isPending: boolean
  isError: boolean
  isFetching: boolean
  refetch: () => void
} {
  const { data, isPending, isError, isFetching, refetch } = useQuery(
    ThumbnailService.method.listThumbnailTemplates,
    {},
    { enabled },
  )
  const templates = useMemo(
    () =>
      (data?.templates ?? [])
        .map(toThumbnailTemplate)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [data],
  )
  return {
    templates,
    isPending,
    isError,
    isFetching,
    refetch: () => {
      void refetch()
    },
  }
}

/** One template as the server holds it. A missing or foreign id is its own answer, never an empty
 *  template: `isError` tells the screen to say so. */
export function useThumbnailTemplateRead(id: string | undefined): {
  template: ThumbnailTemplate | undefined
  isPending: boolean
  isError: boolean
} {
  const { data, isPending, isError } = useQuery(
    ThumbnailService.method.getThumbnailTemplate,
    { id: id ?? '' },
    { enabled: !!id },
  )
  const template = useMemo(
    () => (data?.template ? toThumbnailTemplate(data.template) : undefined),
    [data],
  )
  return { template, isPending: !!id && isPending, isError }
}

/** One template, or nothing while it is read or when the server does not have it. */
export function useThumbnailTemplate(id: string | undefined): ThumbnailTemplate | undefined {
  return useThumbnailTemplateRead(id).template
}

/** The template a new 대표 이미지 opens on: the newest one. */
export function useStartingTemplateId(): string | undefined {
  return useThumbnailTemplates().templates[0]?.id
}

export interface ThumbnailTemplateInput {
  name: string
  request: string
  text: TextChoice
  customWords: string
}

/** Create, update, delete and remove-an-example reach the service and stale the directory; the
 *  answer carries the template as the server now holds it. */
export function useSaveThumbnailTemplate() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const onSuccess = () => invalidateThumbnailTemplates(queryClient, transport)
  const create = useMutation(ThumbnailService.method.createThumbnailTemplate, { onSuccess })
  const update = useMutation(ThumbnailService.method.updateThumbnailTemplate, { onSuccess })
  const failure = create.error ?? update.error
  return {
    isPending: create.isPending || update.isPending,
    failure: failure ? appFailureFromConnect(failure) : undefined,
    /** A new template when `id` is absent, else the named one's fields. */
    save: async (id: string | undefined, input: ThumbnailTemplateInput) => {
      const fields = {
        name: input.name,
        request: input.request,
        words: wordsOf(input.text),
        customWords: input.customWords,
      }
      const { template } = id
        ? await update.mutateAsync({ id, ...fields })
        : await create.mutateAsync(fields)
      if (!template) throw new Error('The thumbnail service returned no template')
      return toThumbnailTemplate(template)
    },
  }
}

export function useDeleteThumbnailTemplate() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(ThumbnailService.method.deleteThumbnailTemplate, {
    onSuccess: () => invalidateThumbnailTemplates(queryClient, transport),
  })
  return {
    isPending: mutation.isPending,
    failure: mutation.error ? appFailureFromConnect(mutation.error) : undefined,
    remove: (id: string) => mutation.mutateAsync({ id }),
  }
}

export function useRemoveThumbnailExample() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(ThumbnailService.method.removeThumbnailExample, {
    onSuccess: () => invalidateThumbnailTemplates(queryClient, transport),
  })
  return {
    remove: (templateId: string, exampleId: string) =>
      mutation.mutateAsync({ templateId, exampleId }),
  }
}

/** Keeps a finished run as one of the template's examples (THUMB-5). */
export function useAddThumbnailExample() {
  const transport = useTransport()
  const queryClient = useQueryClient()
  const mutation = useMutation(ThumbnailService.method.addThumbnailExample, {
    onSuccess: () => invalidateThumbnailTemplates(queryClient, transport),
  })
  return {
    add: (runId: string, templateId: string) => mutation.mutateAsync({ runId, templateId }),
  }
}
