import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Download } from 'lucide-react'
import { isEmptyGuide } from '@/entities/advertiser-guide'
import { usePost, type PostDraft } from '@/entities/post'
import {
  TEXT_CHOICES,
  ThumbnailTile,
  overlayText,
  photoKeyOf,
  pickExample,
  useSetPostThumbnail,
  useStartingTemplateId,
  useThumbnailTemplates,
  type TextChoice,
  type ThumbnailResult,
} from '@/entities/thumbnail-template'
import { StageModelRow, useThumbnailModelSource } from '@/features/configure-model-pair'
import { downloadImage } from '@/features/export-thumbnail'
import { ThumbnailRun } from '@/features/make-thumbnail'
import { PhotoAttachments, type PhotoAttachmentsUpload } from '@/features/upload-photos'
import {
  Button,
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
  Textarea,
  Typography,
  buttonStyles,
  radioTiles,
  returnControlStyles,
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
 *  own, or none; and, on a 체험단 post, reads the advertiser's request the server adds to the AI's
 *  request. 만들기 goes through the shared credit approval to the image AI, and its square result
 *  can be made again, downloaded, or confirmed as the post's with 이 글에 사용, which returns to ⑤. */
export function PostThumbnailPage() {
  const { t } = useTranslation(['thumbnails', 'common'])
  const { slug = '' } = useParams({ strict: false }) as { slug?: string }
  const { post, isPending, failure, refetch } = usePost(slug)
  // The screen opens on the owner's newest template, so it waits for the directory too.
  const directory = useThumbnailTemplates()
  if (isPending || directory.isPending)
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
  const startingTemplate = useStartingTemplateId()
  const { templates } = useThumbnailTemplates()
  const setThumbnail = useSetPostThumbnail(post.slug)
  const modelSource = useThumbnailModelSource()
  const title = post.content?.title || post.title
  const [templateId, setTemplateId] = useState(startingTemplate ?? '')
  const template = templates.find((each) => each.id === templateId)
  const [photoId, setPhotoId] = useState(post.images[0]?.id ?? '')
  const [choice, setChoice] = useState<TextChoice>(template?.text ?? 'title')
  const [titleText, setTitleText] = useState(title)
  const [customText, setCustomText] = useState(template?.customWords ?? '')
  const [result, setResult] = useState<ThumbnailResult>()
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
    if (!result) return
    void setThumbnail
      .confirm(result.runId)
      .then(() => navigate({ to: '/posts/$slug', params: { slug: post.slug } }))
      .catch(() => undefined)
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

        {post.campaign && !isEmptyGuide(post.advertiserGuide) && (
          <section aria-labelledby={`${id}-conditions`} className="flex flex-col gap-2">
            <Typography variant="fieldTitle" as="h2" id={`${id}-conditions`}>
              {t('post.conditions')}
            </Typography>
            <Typography variant="label" as="p">
              {t('post.conditionsHint')}
            </Typography>
            {post.advertiserGuide.text.trim() && (
              <Typography variant="body" as="p" className="break-words whitespace-pre-line">
                {post.advertiserGuide.text}
              </Typography>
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
          onResult={setResult}
          makeLabel={t('post.make')}
          resultAlt={t('post.resultAlt', { title })}
          blocked={blocked}
          modelRow={<StageModelRow source={modelSource} />}
        >
          {result && (
            <Button
              variant="secondary"
              className="self-start"
              onClick={() =>
                void downloadImage(result.image, t('finish.fileName', { slug: post.slug }))
              }
            >
              <Download aria-hidden="true" className="size-4" />
              {t('post.download')}
            </Button>
          )}
        </ThumbnailRun>
      </div>
      <StepBar className="mt-auto">
        {setThumbnail.failure && (
          <Notice tone="danger" role="alert">
            {t('post.useFailed')}
          </Notice>
        )}
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            pending={setThumbnail.isPending}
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
