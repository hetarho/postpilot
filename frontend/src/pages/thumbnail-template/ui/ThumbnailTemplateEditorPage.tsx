import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { PostImage } from '@/entities/image'
import {
  TEXT_CHOICES,
  THUMBNAIL_PHOTOS,
  ThumbnailExampleView,
  newTemplateId,
  thumbnailPhoto,
  thumbnailStore,
  useThumbnailTemplate,
  type TextChoice,
  type ThumbnailExample,
  type ThumbnailTemplate,
} from '@/entities/thumbnail-template'
import { StageModelRow, useThumbnailModelSource } from '@/features/configure-model-pair'
import { ThumbnailRun } from '@/features/make-thumbnail'
import { PhotoAttachments, type PhotoAttachmentsUpload } from '@/features/upload-photos'
import {
  Button,
  FieldLabel,
  Notice,
  PageFrame,
  SegmentedControl,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Textarea,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'

/** The owner's photos, as the photo strip every surface picks from takes them. */
const PHOTO_IMAGES: readonly PostImage[] = THUMBNAIL_PHOTOS.map((photo) => ({
  id: photo.key,
  filename: photo.filename,
  width: photo.width,
  height: photo.height,
  bytes: 0,
  viewUrl: photo.url,
}))

/** The photo slot here only chooses: nothing is uploaded from this screen. */
const NO_UPLOAD: PhotoAttachmentsUpload = {
  items: [],
  completed: 0,
  addFiles: () => undefined,
  retry: () => undefined,
  dismiss: () => undefined,
}

/** Guide: making or editing a thumbnail template — a focused screen, opened from 썸네일's 새
 *  템플릿 or a template's 편집. Its name, what the image AI is asked to draw in the owner's own
 *  words, and the text choice a 대표 이미지 starts on; then 견본 만들기 — one of the owner's
 *  photos from the photo strip, the words to try, and the shared run of the image AI — whose
 *  result joins the examples, before → after. 저장 at the foot. */
export function ThumbnailTemplateEditorPage() {
  const { t } = useTranslation('thumbnails')
  const { templateId } = useParams({ strict: false }) as { templateId?: string }
  const template = useThumbnailTemplate(templateId)
  if (templateId && !template)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{t('detail.missing')}</span>
          <Link to="/thumbnails" search={{}} className={buttonStyles({ variant: 'ghost' })}>
            {t('detail.backToList')}
          </Link>
        </Notice>
      </PageFrame>
    )
  return <Editor key={template?.id ?? 'new'} template={template} />
}

function Editor({ template }: { template?: ThumbnailTemplate }) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const navigate = useNavigate()
  const modelSource = useThumbnailModelSource()
  const [name, setName] = useState(template?.name ?? '')
  const [request, setRequest] = useState(template?.request ?? '')
  const [text, setText] = useState<TextChoice>(template?.text ?? 'title')
  const [examples, setExamples] = useState<ThumbnailExample[]>(template?.examples ?? [])
  const [photoKey, setPhotoKey] = useState(THUMBNAIL_PHOTOS[0]?.key ?? '')
  const [sample, setSample] = useState(
    template?.examples.find((example) => example.text)?.text ?? '',
  )
  const photo = thumbnailPhoto(photoKey)
  const words = text === 'none' ? '' : sample.trim()
  const blocked = !photo
    ? t('editor.needPhoto')
    : !request.trim()
      ? t('editor.needRequest')
      : text !== 'none' && !words
        ? t('editor.needSampleText')
        : undefined
  const reasonId = `${id}-reason`
  const reason = name.trim() ? undefined : t('editor.needName')

  const save = () => {
    if (reason) return
    const saved: ThumbnailTemplate = {
      id: template?.id ?? newTemplateId(),
      name: name.trim(),
      request: request.trim(),
      text,
      examples,
      origin: template?.origin ?? 'own',
      updatedAt: new Date().toISOString(),
    }
    thumbnailStore.saveTemplate(saved)
    void navigate({ to: '/thumbnails/$templateId', params: { templateId: saved.id } })
  }

  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pt-4 pb-0 sm:pt-8"
      title={
        <Typography variant="title" as="h1" className="truncate">
          {template?.name ?? t('editor.newTitle')}
        </Typography>
      }
    >
      <div className="flex flex-col gap-7 pb-8">
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${id}-name`}>{t('editor.name')}</FieldLabel>
          <TextField
            id={`${id}-name`}
            value={name}
            placeholder={t('editor.namePlaceholder')}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${id}-request`}>{t('editor.request')}</FieldLabel>
          <Textarea
            id={`${id}-request`}
            value={request}
            rows={4}
            placeholder={t('editor.requestPlaceholder')}
            onChange={(event) => setRequest(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span id={`${id}-text`} className={typographyStyles({ variant: 'label' })}>
            {t('editor.text')}
          </span>
          <SegmentedControl
            size="compact"
            value={text}
            onChange={setText}
            ariaLabel={t('editor.text')}
            options={TEXT_CHOICES.map((value) => ({
              value,
              label: t(`template.text.${value}`),
            }))}
          />
        </div>

        <section aria-labelledby={`${id}-examples`} className="flex flex-col gap-4">
          <Typography variant="fieldTitle" as="h2" id={`${id}-examples`}>
            {t('editor.examples')}
          </Typography>
          <div className="flex flex-col gap-2">
            <span className={typographyStyles({ variant: 'label' })}>{t('editor.photos')}</span>
            <PhotoAttachments
              images={PHOTO_IMAGES}
              upload={NO_UPLOAD}
              photosOnly
              readOnly
              onDelete={() => undefined}
              selection={{ selectedId: photoKey, onSelect: (image) => setPhotoKey(image.id) }}
            />
          </div>
          {text !== 'none' && (
            <div className="flex flex-col gap-1.5">
              <FieldLabel htmlFor={`${id}-sample`}>{t('editor.sampleText')}</FieldLabel>
              <TextField
                id={`${id}-sample`}
                value={sample}
                placeholder={t('editor.sampleTextPlaceholder')}
                onChange={(event) => setSample(event.target.value)}
              />
            </div>
          )}
          <ThumbnailRun
            request={request}
            examples={examples}
            photo={photo && { key: photo.key, url: photo.url }}
            text={words}
            makeLabel={t('editor.make')}
            resultAlt={t('editor.result', { name: name.trim() || t('editor.newTitle') })}
            blocked={blocked}
            primary={false}
            modelRow={<StageModelRow source={modelSource} />}
            onResult={(run) =>
              setExamples((current) => [
                {
                  photo: run.photo,
                  before: photo?.url ?? '',
                  after: run.image,
                  ...(run.text ? { text: run.text } : {}),
                },
                ...current.filter((example) => example.photo !== run.photo),
              ])
            }
          />
          {examples.length > 0 && (
            <ul className="flex flex-col gap-4">
              {examples.map((example) => (
                <li key={example.photo} className="flex items-center gap-2">
                  <ThumbnailExampleView
                    example={example}
                    name={name.trim() || t('editor.newTitle')}
                    className="min-w-0 flex-1"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('editor.removeExample')}
                    onClick={() =>
                      setExamples((current) =>
                        current.filter((each) => each.photo !== example.photo),
                      )
                    }
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <StepBar className="mt-auto">
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={save}
          >
            {t('editor.save')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </PageFrame>
  )
}
