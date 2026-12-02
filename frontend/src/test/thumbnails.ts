// Shared fake ThumbnailService for tests: the owner's templates and sample photos, and the runs
// the image AI makes. It models what the screens depend on — every template, photo and example
// comes from the service, a run's result exists only once its job is done, and an example is the
// result of a run kept on a template.
import { Code, createRouterTransport } from '@connectrpc/connect'
import { create } from '@bufbuild/protobuf'
import {
  AddThumbnailExampleResponseSchema,
  ClearPostThumbnailResponseSchema,
  ConfirmThumbnailPhotoUploadResponseSchema,
  CreateThumbnailPhotoUploadResponseSchema,
  CreateThumbnailTemplateResponseSchema,
  DeleteThumbnailTemplateResponseSchema,
  EstimateThumbnailRunResponseSchema,
  GetPostThumbnailResponseSchema,
  GetThumbnailRunResponseSchema,
  GetThumbnailTemplateResponseSchema,
  ListThumbnailPhotosResponseSchema,
  DeleteThumbnailPhotoResponseSchema,
  ListThumbnailTemplatesResponseSchema,
  RemoveThumbnailExampleResponseSchema,
  SetPostThumbnailResponseSchema,
  StartThumbnailRunResponseSchema,
  ThumbnailService,
  ThumbnailWords,
  UpdateThumbnailTemplateResponseSchema,
  type PostThumbnail,
  type ThumbnailPhoto,
  type ThumbnailTemplate,
} from '@/shared/api'
import { connectAppError } from './app-error'

type ConnectRouter = Parameters<Parameters<typeof createRouterTransport>[0]>[0]

export interface FakeThumbnailStart {
  photo: { case: string | undefined; value: string | undefined }
  source: { case: string | undefined; value: string | undefined }
  words: ThumbnailWords
  customWords: string
  postSlug: string
  /** 수정하기: the run whose square is changed, and the owner's change. */
  reviseRunId: string
  revision: string
}

export interface FakeThumbnailsOptions {
  templates?: Array<Pick<ThumbnailTemplate, 'id' | 'name' | 'request'> & Partial<ThumbnailTemplate>>
  photos?: ThumbnailPhoto[]
  /** What EstimateThumbnailRun answers. */
  estimate?: { available?: boolean; free?: boolean; credits?: number; model?: string }
  /** The id every StartThumbnailRun answers with, so a test can seed the matching job. */
  runId?: string
  starts?: FakeThumbnailStart[]
  /** Posts that already have a confirmed 대표 이미지, by slug. */
  postThumbnails?: Record<string, Partial<PostThumbnail>>
  /** Every SetPostThumbnail request, as (slug, run) pairs. */
  confirms?: Array<{ postSlug: string; runId: string }>
  /** Every RPC name in the order it arrived. */
  calls?: string[]
}

export function registerThumbnailService(
  router: ConnectRouter,
  options: FakeThumbnailsOptions = {},
) {
  const { rpc } = router
  const calls = options.calls
  let templates: ThumbnailTemplate[] = (options.templates ?? []).map(
    (template) =>
      ({
        $typeName: 'postpilot.v1.ThumbnailTemplate',
        words: ThumbnailWords.TITLE,
        customWords: '',
        examples: [],
        updatedAt: '2026-12-01T00:00:00Z',
        ...template,
      }) as ThumbnailTemplate,
  )
  const photos: ThumbnailPhoto[] = [...(options.photos ?? [])]
  let counter = 0
  const found = (id: string) => {
    const template = templates.find((each) => each.id === id)
    if (!template) throw connectAppError('THUMBNAIL_TEMPLATE_NOT_FOUND', Code.NotFound)
    return template
  }
  const photoOf = (id: string) => photos.find((each) => each.id === id)
  const sources = new Map<string, string>()
  const postThumbnails = new Map<string, PostThumbnail>(
    Object.entries(options.postThumbnails ?? {}).map(([slug, each]) => [
      slug,
      {
        $typeName: 'postpilot.v1.PostThumbnail',
        postSlug: slug,
        viewUrl: `https://storage.test/posts/${slug}/thumbnail.png`,
        edgePx: 1024,
        words: '',
        templateId: '',
        templateName: '',
        confirmedAt: '2026-12-01T00:00:00Z',
        ...each,
      } as PostThumbnail,
    ]),
  )

  rpc(ThumbnailService.method.listThumbnailTemplates, () => {
    calls?.push('ListThumbnailTemplates')
    return create(ListThumbnailTemplatesResponseSchema, { templates })
  })
  rpc(ThumbnailService.method.getThumbnailTemplate, (request) => {
    calls?.push('GetThumbnailTemplate')
    return create(GetThumbnailTemplateResponseSchema, { template: found(request.id) })
  })
  rpc(ThumbnailService.method.createThumbnailTemplate, (request) => {
    calls?.push('CreateThumbnailTemplate')
    counter += 1
    const template = {
      $typeName: 'postpilot.v1.ThumbnailTemplate',
      id: `template-${counter}`,
      name: request.name,
      request: request.request,
      words: request.words,
      customWords: request.customWords,
      examples: [],
      updatedAt: `2026-12-01T00:00:0${counter}Z`,
    } as ThumbnailTemplate
    templates = [template, ...templates]
    return create(CreateThumbnailTemplateResponseSchema, { template })
  })
  rpc(ThumbnailService.method.updateThumbnailTemplate, (request) => {
    calls?.push('UpdateThumbnailTemplate')
    const template = found(request.id)
    templates = templates.map((each) =>
      each.id === request.id
        ? {
            ...template,
            name: request.name ?? template.name,
            request: request.request ?? template.request,
            words: request.words ?? template.words,
            customWords: request.customWords ?? template.customWords,
          }
        : each,
    )
    return create(UpdateThumbnailTemplateResponseSchema, { template: found(request.id) })
  })
  rpc(ThumbnailService.method.deleteThumbnailTemplate, (request) => {
    calls?.push('DeleteThumbnailTemplate')
    found(request.id)
    templates = templates.filter((each) => each.id !== request.id)
    return create(DeleteThumbnailTemplateResponseSchema, {})
  })
  rpc(ThumbnailService.method.removeThumbnailExample, (request) => {
    calls?.push('RemoveThumbnailExample')
    const template = found(request.templateId)
    templates = templates.map((each) =>
      each.id === template.id
        ? { ...each, examples: each.examples.filter((example) => example.id !== request.exampleId) }
        : each,
    )
    return create(RemoveThumbnailExampleResponseSchema, { template: found(template.id) })
  })

  rpc(ThumbnailService.method.createThumbnailPhotoUpload, (request) => {
    calls?.push('CreateThumbnailPhotoUpload')
    counter += 1
    return create(CreateThumbnailPhotoUploadResponseSchema, {
      uploadId: `upload-${counter}`,
      putUrl: `https://storage.test/put/${request.filename}`,
      contentType: 'image/jpeg',
      expiresAt: '2026-12-01T01:00:00Z',
    })
  })
  rpc(ThumbnailService.method.confirmThumbnailPhotoUpload, (request) => {
    calls?.push('ConfirmThumbnailPhotoUpload')
    const photo = {
      $typeName: 'postpilot.v1.ThumbnailPhoto',
      id: `photo-${request.uploadId}`,
      filename: `${request.uploadId}.jpg`,
      width: request.width,
      height: request.height,
      viewUrl: `https://storage.test/view/${request.uploadId}`,
      viewExpiresAt: '2026-12-01T01:00:00Z',
    } as ThumbnailPhoto
    photos.unshift(photo)
    return create(ConfirmThumbnailPhotoUploadResponseSchema, { photo })
  })
  rpc(ThumbnailService.method.listThumbnailPhotos, () => {
    calls?.push('ListThumbnailPhotos')
    return create(ListThumbnailPhotosResponseSchema, { photos })
  })
  rpc(ThumbnailService.method.deleteThumbnailPhoto, (request) => {
    calls?.push('DeleteThumbnailPhoto')
    const at = photos.findIndex((each) => each.id === request.photoId)
    if (at < 0) throw connectAppError('UPLOAD_NOT_FOUND', Code.NotFound)
    photos.splice(at, 1)
    return create(DeleteThumbnailPhotoResponseSchema, {})
  })

  rpc(ThumbnailService.method.estimateThumbnailRun, () => {
    calls?.push('EstimateThumbnailRun')
    return create(EstimateThumbnailRunResponseSchema, {
      available: options.estimate?.available ?? true,
      free: options.estimate?.free ?? false,
      credits: options.estimate?.credits ?? 8,
      model: options.estimate?.model ?? 'Nano Banana',
    })
  })
  rpc(ThumbnailService.method.startThumbnailRun, (request) => {
    calls?.push('StartThumbnailRun')
    options.starts?.push({
      photo: { case: request.photo.case, value: request.photo.value },
      source: { case: request.source.case, value: request.source.value },
      words: request.words,
      customWords: request.customWords,
      postSlug: request.postSlug,
      reviseRunId: request.reviseRunId,
      revision: request.revision,
    })
    const runId = options.runId ?? 'run-1'
    sources.set(runId, request.photo.value ?? '')
    return create(StartThumbnailRunResponseSchema, { runId })
  })
  rpc(ThumbnailService.method.getThumbnailRun, (request) => {
    calls?.push('GetThumbnailRun')
    return create(GetThumbnailRunResponseSchema, {
      runId: request.runId,
      resultUrl: `https://storage.test/runs/${request.runId}.png`,
      edgePx: 1024,
      settlement: { maxCredits: 8, usedCredits: 3, returnedCredits: 5 },
    })
  })
  rpc(ThumbnailService.method.addThumbnailExample, (request) => {
    calls?.push('AddThumbnailExample')
    const template = found(request.templateId)
    const before = photoOf(sources.get(request.runId) ?? '')?.viewUrl ?? ''
    templates = templates.map((each) =>
      each.id === template.id
        ? {
            ...each,
            examples: [
              ...each.examples,
              {
                $typeName: 'postpilot.v1.ThumbnailExample',
                id: `example-${request.runId}`,
                beforeUrl: before,
                afterUrl: `https://storage.test/runs/${request.runId}.png`,
                words: '',
              },
            ],
          }
        : each,
    )
    return create(AddThumbnailExampleResponseSchema, { template: found(template.id) })
  })

  rpc(ThumbnailService.method.setPostThumbnail, (request) => {
    calls?.push('SetPostThumbnail')
    options.confirms?.push({ postSlug: request.postSlug, runId: request.runId })
    const thumbnail = {
      $typeName: 'postpilot.v1.PostThumbnail',
      postSlug: request.postSlug,
      viewUrl: `https://storage.test/runs/${request.runId}.png`,
      edgePx: 1024,
      words: '',
      templateId: '',
      templateName: '',
      confirmedAt: '2026-12-01T00:10:00Z',
    } as PostThumbnail
    postThumbnails.set(request.postSlug, thumbnail)
    return create(SetPostThumbnailResponseSchema, { thumbnail })
  })
  rpc(ThumbnailService.method.getPostThumbnail, (request) => {
    calls?.push('GetPostThumbnail')
    return create(GetPostThumbnailResponseSchema, {
      thumbnail: postThumbnails.get(request.postSlug),
    })
  })
  rpc(ThumbnailService.method.clearPostThumbnail, (request) => {
    calls?.push('ClearPostThumbnail')
    postThumbnails.delete(request.postSlug)
    return create(ClearPostThumbnailResponseSchema, {})
  })
}
