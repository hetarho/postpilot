import { useCallback, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { X } from 'lucide-react'
import type { PostImage } from '@/entities/image'
import {
  TEXT_CHOICES,
  THUMBNAIL_CUSTOM_WORDS_MAX_CHARS,
  THUMBNAIL_NAME_MAX_CHARS,
  THUMBNAIL_REQUEST_MAX_CHARS,
  ThumbnailExampleView,
  useAddThumbnailExample,
  useRemoveThumbnailExample,
  useSaveThumbnailTemplate,
  useThumbnailPhotoHandshake,
  useThumbnailPhotos,
  useThumbnailTemplateRead,
  type TextChoice,
  type ThumbnailPhoto,
  type ThumbnailResult,
  type ThumbnailTemplate,
} from '@/entities/thumbnail-template'
import { StageModelRow, useThumbnailModelSource } from '@/features/configure-model-pair'
import { ThumbnailRun } from '@/features/make-thumbnail'
import { PhotoAttachments, useKeyedPhotoUploads } from '@/features/upload-photos'
import {
  AppFailureMessage,
  Button,
  FieldLabel,
  LoadingState,
  Notice,
  PageFrame,
  SegmentedControl,
  TextField,
  Textarea,
  Typography,
  WizardFrame,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'

/** One of the owner's photos, as the photo strip every surface picks from takes it. */
const asImage = (photo: ThumbnailPhoto): PostImage => ({
  id: photo.key,
  filename: photo.filename,
  width: photo.width,
  height: photo.height,
  bytes: 0,
  viewUrl: photo.url,
})

const STEPS = ['photo', 'request', 'frame'] as const
type Step = (typeof STEPS)[number]

/** Guide: making or editing a thumbnail template — a guided flow of three screens, opened from
 *  썸네일's 새 템플릿 or a template's 편집. ① 견본 사진: one of the owner's photos from the
 *  photo strip, or a new one added there. ② AI 요청: the look the owner describes in their own
 *  words — there is no ready-made request to pick — with the text choice and the words to try.
 *  ③ 틀: 견본 만들기 through the shared run of the image AI, the result before → after, then a
 *  name and 저장. */
export function ThumbnailTemplateEditorPage() {
  const { t } = useTranslation('thumbnails')
  const { templateId } = useParams({ strict: false }) as { templateId?: string }
  const { template, isPending } = useThumbnailTemplateRead(templateId)
  if (isPending)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <LoadingState variant="form" label={t('state.loading', { ns: 'common' })} />
      </PageFrame>
    )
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
  const [step, setStep] = useState<Step>('photo')
  const [name, setName] = useState(template?.name ?? '')
  const [request, setRequest] = useState(template?.request ?? '')
  const [text, setText] = useState<TextChoice>(template?.text ?? 'title')
  // A kept example the owner took out leaves with the next 저장, like every other edit here.
  const [removed, setRemoved] = useState<readonly string[]>([])
  // The result of the 견본 만들기 on the chosen photo, kept as an example only by 저장.
  const [made, setMade] = useState<ThumbnailResult>()
  const [pickedKey, setPhotoKey] = useState('')
  const [sample, setSample] = useState(template?.customWords ?? '')
  const { photos } = useThumbnailPhotos()
  const images = useMemo(() => photos.map(asImage), [photos])
  // The kept sample photo is the strip's first, already-chosen tile until the owner picks another.
  const photoKey = photos.some((each) => each.key === pickedKey)
    ? pickedKey
    : (photos[0]?.key ?? '')
  const photo = photos.find((each) => each.key === photoKey)
  // A photo added here is the owner's own, tied to no post, and is the one chosen.
  const onConfirmed = useCallback((image: PostImage) => setPhotoKey(image.id), [])
  const upload = useKeyedPhotoUploads({
    batchKey: 'thumbnail-photos',
    handshake: useThumbnailPhotoHandshake(),
    // The one kept photo is replaced, never counted against a ceiling or a filename.
    taken: [],
    held: 0,
    onConfirmed,
  })
  const saveTemplate = useSaveThumbnailTemplate()
  const addExample = useAddThumbnailExample()
  const removeExample = useRemoveThumbnailExample()
  const [saveFailed, setSaveFailed] = useState(false)
  const words = text === 'none' ? '' : sample.trim()
  const current = made?.photo === photoKey ? made : undefined
  const others = (template?.examples ?? []).filter(
    (example) => !example.id || !removed.includes(example.id),
  )
  const cover = template?.examples[0]
  const reuseFrame = template?.request === request.trim() && cover && others.includes(cover)
  const shownName = name.trim() || t('editor.newTitle')

  const requestBlocked = !request.trim()
    ? t('editor.needRequest')
    : text !== 'none' && !words
      ? t('editor.needSampleText')
      : undefined
  const nameReason = name.trim() ? undefined : t('editor.needName')

  const save = async () => {
    if (nameReason) return
    setSaveFailed(false)
    try {
      const saved = await saveTemplate.save(template?.id, {
        name: name.trim(),
        request: request.trim(),
        text,
        customWords: text === 'none' ? '' : sample.trim(),
      })
      if (current) await addExample.add(current.runId, saved.id)
      for (const id of removed) await removeExample.remove(saved.id, id)
      void navigate({ to: '/thumbnails/$templateId', params: { templateId: saved.id } })
    } catch {
      // The template may already be saved by now: say the rest did not finish, keep the form.
      setSaveFailed(true)
    }
  }

  const progress = {
    steps: STEPS.map((value) => ({ value, label: t(`editor.steps.${value}`) })),
    current: step,
    label: t('editor.progress'),
  }
  const back = (to: Step) => ({ label: t('editor.back'), onClick: () => setStep(to) })

  const frame =
    step === 'photo'
      ? {
          title: t('editor.photoTitle'),
          help: t('editor.photoHelp'),
          next: {
            label: t('editor.next'),
            forward: true,
            disabled: !photo,
            reason: photo ? undefined : t('editor.needPhoto'),
            onClick: () => setStep('request'),
          },
          body: (
            <PhotoAttachments
              images={images}
              upload={upload}
              photosOnly
              single
              onDelete={() => undefined}
              selection={{ selectedId: photoKey, onSelect: (image) => setPhotoKey(image.id) }}
            />
          ),
        }
      : step === 'request'
        ? {
            title: t('editor.requestTitle'),
            help: t('editor.requestHelp'),
            back: back('photo'),
            next: {
              label: t('editor.next'),
              forward: true,
              disabled: !!requestBlocked,
              reason: requestBlocked,
              onClick: () => setStep('frame'),
            },
            body: (
              <div className="flex flex-col gap-7">
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor={`${id}-request`}>{t('editor.request')}</FieldLabel>
                  <Textarea
                    id={`${id}-request`}
                    value={request}
                    rows={5}
                    maxLength={THUMBNAIL_REQUEST_MAX_CHARS}
                    placeholder={t('editor.requestPlaceholder')}
                    onChange={(event) => {
                      setRequest(event.target.value)
                      setMade(undefined)
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <span id={`${id}-text`} className={typographyStyles({ variant: 'label' })}>
                    {t('editor.text')}
                  </span>
                  <SegmentedControl
                    size="compact"
                    value={text}
                    onChange={(value) => {
                      setText(value)
                      setMade(undefined)
                    }}
                    ariaLabel={t('editor.text')}
                    options={TEXT_CHOICES.map((value) => ({
                      value,
                      label: t(`template.text.${value}`),
                    }))}
                  />
                </div>
                {text !== 'none' && (
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor={`${id}-sample`}>{t('editor.sampleText')}</FieldLabel>
                    <TextField
                      id={`${id}-sample`}
                      value={sample}
                      maxLength={THUMBNAIL_CUSTOM_WORDS_MAX_CHARS}
                      placeholder={t('editor.sampleTextPlaceholder')}
                      onChange={(event) => {
                        setSample(event.target.value)
                        setMade(undefined)
                      }}
                    />
                  </div>
                )}
              </div>
            ),
          }
        : {
            title: current ? t('editor.frameDoneTitle') : t('editor.frameTitle'),
            help: t('editor.frameHelp'),
            back: back('request'),
            next: {
              label: t('editor.save'),
              disabled: !!nameReason || saveTemplate.isPending,
              reason: nameReason,
              onClick: () => void save(),
            },
            body: (
              <div className="flex flex-col gap-7">
                <ThumbnailRun
                  request={request}
                  templateId={reuseFrame ? template.id : undefined}
                  runPhoto={photo && { kind: 'sample', photoId: photo.key }}
                  photo={photo && { key: photo.key, url: photo.url }}
                  choice={text}
                  text={words}
                  makeLabel={t('editor.make')}
                  resultAlt={t('editor.result', { name: shownName })}
                  result={current && { image: current.image }}
                  beforeAfter={{ name: shownName }}
                  primary={false}
                  modelRow={<StageModelRow source={modelSource} />}
                  onResult={setMade}
                />
                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor={`${id}-name`}>{t('editor.name')}</FieldLabel>
                  <TextField
                    id={`${id}-name`}
                    value={name}
                    maxLength={THUMBNAIL_NAME_MAX_CHARS}
                    placeholder={t('editor.namePlaceholder')}
                    onChange={(event) => setName(event.target.value)}
                  />
                </div>
                {(saveTemplate.failure || saveFailed) && (
                  <Notice tone="danger" role="alert">
                    {saveTemplate.failure ? (
                      <AppFailureMessage failure={saveTemplate.failure} />
                    ) : (
                      <span className="min-w-0">{t('editor.saveFailed')}</span>
                    )}
                  </Notice>
                )}
                {others.length > 0 && (
                  <section aria-labelledby={`${id}-others`} className="flex flex-col gap-4">
                    <Typography variant="fieldTitle" as="h3" id={`${id}-others`}>
                      {t('editor.otherExamples')}
                    </Typography>
                    <ul className="flex flex-col gap-4">
                      {others.map((example) => (
                        <li key={example.id ?? example.photo} className="flex items-center gap-2">
                          <ThumbnailExampleView
                            example={example}
                            name={shownName}
                            className="min-w-0 flex-1"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('editor.removeExample')}
                            onClick={() => {
                              if (example.id) setRemoved((ids) => [...ids, example.id!])
                            }}
                          >
                            <X aria-hidden="true" className="size-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            ),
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
      <WizardFrame
        screen={step}
        progress={progress}
        title={frame.title}
        help={frame.help}
        back={'back' in frame ? frame.back : undefined}
        next={frame.next}
      >
        {frame.body}
      </WizardFrame>
    </PageFrame>
  )
}
