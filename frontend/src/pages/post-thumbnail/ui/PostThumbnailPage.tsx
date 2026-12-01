import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Download, Plus, X } from 'lucide-react'
import { usePost, type PostDraft } from '@/entities/post'
import {
  TEXT_CHOICES,
  ThumbnailTile,
  overlayText,
  photoKeyOf,
  pickExample,
  postThumbnailStore,
  useImageConditions,
  usePostThumbnail,
  useStartingTemplateId,
  useThumbnailTemplates,
  type TextChoice,
} from '@/entities/thumbnail-template'
import { StageModelRow, useThumbnailModelSource } from '@/features/configure-model-pair'
import { ThumbnailRun } from '@/features/make-thumbnail'
import { PhotoAttachments, type PhotoAttachmentsUpload } from '@/features/upload-photos'
import {
  Button,
  Checkbox,
  LoadingState,
  Notice,
  PageFrame,
  RadioTile,
  ReturnIcon,
  SegmentedControl,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Textarea,
  Typography,
  buttonStyles,
  radioTiles,
  returnControlStyles,
  typographyStyles,
} from '@/shared/ui'

/** The photo slot here only chooses: nothing is uploaded from this screen. */
const NO_UPLOAD: PhotoAttachmentsUpload = {
  items: [],
  completed: 0,
  addFiles: () => undefined,
  retry: () => undefined,
  dismiss: () => undefined,
}

/** Guide: 대표 이미지 (1-2) — a focused screen opened from ⑤ 완성. The owner picks one of the
 *  post's own photos from the editor's photo strip and one of their thumbnail templates, each
 *  shown as its square example; chooses the words — the post's title (pre-filled, editable), their
 *  own, or none; and, on a 체험단 post, writes down what the advertiser asked of the image, which
 *  is added to the AI's request. 만들기 goes through the shared credit approval to the image AI,
 *  and its square result can be made again, downloaded, or put on the post with 이 글에 사용. */
export function PostThumbnailPage() {
  const { t } = useTranslation(['thumbnails', 'common'])
  const { slug = '' } = useParams({ strict: false }) as { slug?: string }
  const { post, isPending, failure, refetch } = usePost(slug)
  if (isPending)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <LoadingState variant="form" label={t('state.loading', { ns: 'common' })} />
      </PageFrame>
    )
  if (!post || failure)
    return (
      <PageFrame width="prose" className="py-4 sm:py-8">
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{t('post.loadFailed')}</span>
          <Button variant="ghost" onClick={refetch}>
            {t('action.retry', { ns: 'common' })}
          </Button>
        </Notice>
      </PageFrame>
    )
  return <ThumbnailMaker post={post} />
}

function ThumbnailMaker({ post }: { post: PostDraft }) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const navigate = useNavigate()
  const saved = usePostThumbnail(post.slug)
  const startingTemplate = useStartingTemplateId()
  const { templates } = useThumbnailTemplates()
  const conditions = useImageConditions(post.slug)
  const modelSource = useThumbnailModelSource()
  const title = post.content?.title || post.title
  const [templateId, setTemplateId] = useState(saved?.templateId ?? startingTemplate ?? '')
  const template = templates.find((each) => each.id === templateId)
  const [photoId, setPhotoId] = useState(saved?.photoId ?? post.images[0]?.id ?? '')
  const [choice, setChoice] = useState<TextChoice>(saved?.textChoice ?? template?.text ?? 'title')
  const [titleText, setTitleText] = useState(saved?.textChoice === 'title' ? saved.text : title)
  const [customText, setCustomText] = useState(saved?.textChoice === 'custom' ? saved.text : '')
  const [result, setResult] = useState(
    saved && { image: saved.image, modelLabel: saved.modelLabel },
  )
  const [writing, setWriting] = useState(false)
  const [condition, setCondition] = useState('')
  const photo = post.images.find((each) => each.id === photoId)
  const photoKey = photo ? photoKeyOf(photo.viewUrl) : ''
  const words = overlayText(choice, { title: titleText, custom: customText })
  const blocked = !photo
    ? t('post.needPhoto')
    : !template
      ? t('post.needTemplate')
      : choice !== 'none' && !words
        ? t('post.needText')
        : undefined
  const reasonId = `${id}-reason`
  const reason = result ? undefined : t('post.needResult')
  const tiles = radioTiles(
    templates.length,
    templates.findIndex((each) => each.id === templateId),
    (index) => {
      const next = templates[index]
      if (!next) return
      setTemplateId(next.id)
      setChoice(next.text)
    },
  )

  const use = () => {
    if (!result || !photo || !template) return
    postThumbnailStore.savePostThumbnail({
      slug: post.slug,
      templateId: template.id,
      photoId: photo.id,
      textChoice: choice,
      text: words,
      image: result.image,
      modelLabel: result.modelLabel,
      updatedAt: new Date().toISOString(),
    })
    void navigate({ to: '/posts/$slug', params: { slug: post.slug } })
  }
  const addCondition = () => {
    const value = condition.trim()
    if (!value) return
    postThumbnailStore.setConditions(post.slug, [
      ...conditions,
      { id: `condition-${Date.now().toString(36)}`, text: value, checked: false },
    ])
    setCondition('')
    setWriting(false)
  }

  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pt-4 pb-0 sm:pt-8"
      title={
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/posts/$slug"
            params={{ slug: post.slug }}
            aria-label={t('post.back')}
            title={t('post.back')}
            className={returnControlStyles()}
          >
            <ReturnIcon />
          </Link>
          <Typography variant="title" as="h1" className="truncate">
            {t('post.title')}
          </Typography>
        </div>
      }
    >
      <div className="flex min-w-0 flex-col gap-8 pb-8">
        <Field label={t('post.photo')} id={`${id}-photo`}>
          {post.images.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <Typography variant="label" as="p">
                {t('post.noPhoto')}
              </Typography>
              <Link
                to="/posts/$slug"
                params={{ slug: post.slug }}
                className={buttonStyles({ variant: 'secondary' })}
              >
                {t('post.goAddPhoto')}
              </Link>
            </div>
          ) : (
            <PhotoAttachments
              images={post.images}
              upload={NO_UPLOAD}
              photosOnly
              readOnly
              onDelete={() => undefined}
              selection={{ selectedId: photoId, onSelect: (each) => setPhotoId(each.id) }}
            />
          )}
        </Field>

        <Field label={t('post.template')} id={`${id}-template`}>
          {templates.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <Typography variant="label" as="p">
                {t('post.noTemplate')}
              </Typography>
              <Link to="/thumbnails/new" className={buttonStyles({ variant: 'secondary' })}>
                {t('post.makeTemplate')}
              </Link>
            </div>
          ) : (
            <div
              {...tiles.group}
              aria-labelledby={`${id}-template`}
              className="grid max-w-md grid-cols-3 gap-2"
            >
              {templates.map((each, index) => (
                <RadioTile key={each.id} {...tiles.tile(index, 'min-w-0')}>
                  <ThumbnailTile
                    image={pickExample(each.examples, photoKey)?.after}
                    name={each.name}
                  />
                </RadioTile>
              ))}
            </div>
          )}
        </Field>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Typography variant="fieldTitle" as="h2" id={`${id}-text`}>
              {t('post.text')}
            </Typography>
            <SegmentedControl
              size="compact"
              value={choice}
              onChange={setChoice}
              ariaLabel={t('post.text')}
              options={TEXT_CHOICES.map((value) => ({
                value,
                label: t(`template.text.${value}`),
              }))}
            />
          </div>
          {choice === 'title' && (
            <Textarea
              aria-labelledby={`${id}-text`}
              value={titleText}
              rows={2}
              onChange={(event) => setTitleText(event.target.value)}
            />
          )}
          {choice === 'custom' && (
            <Textarea
              aria-labelledby={`${id}-text`}
              value={customText}
              rows={2}
              placeholder={t('post.customPlaceholder')}
              onChange={(event) => setCustomText(event.target.value)}
            />
          )}
        </div>

        {post.campaign && (
          <section aria-labelledby={`${id}-conditions`} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Typography variant="fieldTitle" as="h2" id={`${id}-conditions`}>
                {t('post.conditions')}
              </Typography>
              {!writing && (
                <Button variant="ghost" onClick={() => setWriting(true)}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t('post.addCondition')}
                </Button>
              )}
            </div>
            {conditions.length > 0 && (
              <ul>
                {conditions.map((item) => (
                  <li key={item.id} className="flex items-start gap-2">
                    <label
                      className={typographyStyles({
                        variant: 'body',
                        className: 'flex min-h-11 flex-1 items-start gap-3 py-2',
                      })}
                    >
                      <span className="mt-1">
                        <Checkbox
                          checked={item.checked}
                          onChange={(event) =>
                            postThumbnailStore.setConditions(
                              post.slug,
                              conditions.map((each) =>
                                each.id === item.id
                                  ? { ...each, checked: event.target.checked }
                                  : each,
                              ),
                            )
                          }
                        />
                      </span>
                      <span className="min-w-0 break-words">{item.text}</span>
                    </label>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('post.removeCondition', { text: item.text })}
                      onClick={() =>
                        postThumbnailStore.setConditions(
                          post.slug,
                          conditions.filter((each) => each.id !== item.id),
                        )
                      }
                    >
                      <X aria-hidden="true" className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {writing && (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  addCondition()
                }}
              >
                <TextField
                  autoFocus
                  aria-label={t('post.addCondition')}
                  value={condition}
                  placeholder={t('post.conditionPlaceholder')}
                  onChange={(event) => setCondition(event.target.value)}
                  className="min-w-0 flex-1 basis-48"
                />
                <Button type="submit" variant="secondary" disabled={!condition.trim()}>
                  {t('post.conditionAdd')}
                </Button>
                <Button variant="ghost" onClick={() => setWriting(false)}>
                  {t('post.conditionCancel')}
                </Button>
              </form>
            )}
          </section>
        )}

        <ThumbnailRun
          request={template?.request ?? ''}
          templateId={template?.id}
          runPhoto={photo && { kind: 'post', imageId: photo.id, postSlug: post.slug }}
          photo={photo && { key: photoKey, url: photo.viewUrl }}
          choice={choice}
          text={words}
          result={result}
          onResult={(run) => setResult({ image: run.image, modelLabel: run.modelLabel })}
          makeLabel={t('post.make')}
          resultAlt={t('post.resultAlt', { title })}
          blocked={blocked}
          modelRow={<StageModelRow source={modelSource} />}
        >
          {result && (
            <a
              href={result.image}
              download={t('finish.fileName', { slug: post.slug })}
              className={buttonStyles({ variant: 'secondary', className: 'self-start' })}
            >
              <Download aria-hidden="true" className="size-4" />
              {t('post.download')}
            </a>
          )}
        </ThumbnailRun>
      </div>
      <StepBar className="mt-auto">
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={use}
          >
            {t('post.use')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </PageFrame>
  )
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Typography variant="fieldTitle" as="h2" id={id}>
        {label}
      </Typography>
      {children}
    </div>
  )
}
