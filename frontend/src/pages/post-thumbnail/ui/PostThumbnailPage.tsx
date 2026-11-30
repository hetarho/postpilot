import { useId, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus, RotateCcw, X } from 'lucide-react'
import { usePost, type PostDraft } from '@/entities/post'
import {
  CENTRED,
  NO_FRAME_ID,
  PLACEMENT_STEP,
  SCALE_MAX,
  SCALE_STEP,
  ThumbnailCanvas,
  frameGeometry,
  frameStore,
  layoutText,
  panRoom,
  readFileAsDataUrl,
  useFrameLook,
  useImageConditions,
  usePostThumbnail,
  useStartingFrameId,
  useThumbnailFrames,
  type PhotoPlacement,
  type PostThumbnail,
} from '@/entities/thumbnail-frame'
import { PhotoAttachments, type PhotoAttachmentsUpload } from '@/features/upload-photos'
import {
  Button,
  Checkbox,
  ChipToggle,
  FieldLabel,
  LoadingState,
  Notice,
  PageFrame,
  ReturnIcon,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Textarea,
  Typography,
  buttonStyles,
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

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Guide: 대표 이미지 (1-2) — a focused screen opened from ⑤ 완성. The post's frame is already on
 *  (the one its template starts on, else the last one used), so the owner picks one of the post's
 *  own photos from the editor's photo strip, moves and sizes it inside the frame with buttons,
 *  trims the confirmed title, and — on a 체험단 post — writes down and ticks what the advertiser
 *  asked of the image and lays a received logo on it. Nothing here changes the photo and nothing
 *  calls an AI. 이 글에 사용 puts it on ⑤. */
export function PostThumbnailPage() {
  const { t } = useTranslation(['thumbnails', 'common'])
  const { slug = '' } = useParams({ strict: false }) as { slug?: string }
  const { post, isPending, failure, refetch } = usePost(slug)
  if (isPending)
    return (
      <PageFrame width="board" className="py-4 sm:py-8">
        <LoadingState variant="form" label={t('state.loading', { ns: 'common' })} />
      </PageFrame>
    )
  if (!post || failure)
    return (
      <PageFrame width="board" className="py-4 sm:py-8">
        <Notice tone="danger" role="alert">
          <span className="min-w-0">{t('post.loadFailed')}</span>
          <Button variant="ghost" onClick={refetch}>
            {t('action.retry', { ns: 'common' })}
          </Button>
        </Notice>
      </PageFrame>
    )
  return <ThumbnailEditor post={post} />
}

function ThumbnailEditor({ post }: { post: PostDraft }) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const navigate = useNavigate()
  const saved = usePostThumbnail(post.slug)
  const startingFrame = useStartingFrameId(post.template.id || undefined)
  const { frames } = useThumbnailFrames()
  const conditions = useImageConditions(post.slug)
  const title = post.content?.title || post.title
  const [frameId, setFrameId] = useState(saved?.frameId ?? startingFrame ?? NO_FRAME_ID)
  const [photoId, setPhotoId] = useState(saved?.photoId ?? post.images[0]?.id ?? '')
  const [placement, setPlacement] = useState<PhotoPlacement>(saved?.placement ?? CENTRED)
  const [text, setText] = useState(saved?.text ?? title)
  const [logo, setLogo] = useState(saved?.logo)
  const [writing, setWriting] = useState(false)
  const [condition, setCondition] = useState('')
  const logoInput = useRef<HTMLInputElement>(null)
  const look = useFrameLook(frameId)
  const photo = post.images.find((image) => image.id === photoId)
  const photoSize = photo ? { width: photo.width, height: photo.height } : undefined
  const geometry = frameGeometry(look.layout, { decorated: !!look.decoration, bare: look.bare })
  const room = panRoom(geometry.photo, placement, photoSize)
  const overflow = geometry.text ? layoutText(text, look.layout, geometry.text).overflow : false
  const reasonId = `${id}-reason`
  const reason = photo ? undefined : t('post.needPhoto')

  const move = (axis: 'offsetX' | 'offsetY', step: number) =>
    setPlacement((current) => ({
      ...current,
      [axis]: clamp(current[axis] + step, -1, 1),
    }))
  const zoom = (step: number) =>
    setPlacement((current) => ({
      ...current,
      scale: clamp(Math.round((current.scale + step) * 10) / 10, 1, SCALE_MAX),
    }))
  const use = () => {
    if (!photo) return
    const thumbnail: PostThumbnail = {
      slug: post.slug,
      frameId,
      photoId: photo.id,
      placement,
      text,
      titleAtMake: title,
      logo,
      updatedAt: new Date().toISOString(),
    }
    frameStore.savePostThumbnail(thumbnail)
    void navigate({ to: '/posts/$slug', params: { slug: post.slug } })
  }
  const addCondition = () => {
    const value = condition.trim()
    if (!value) return
    frameStore.setConditions(post.slug, [
      ...conditions,
      { id: `condition-${Date.now().toString(36)}`, text: value, checked: false },
    ])
    setCondition('')
    setWriting(false)
  }

  return (
    <PageFrame
      width="board"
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
      <div className="grid max-w-5xl grid-cols-[minmax(0,1fr)] gap-8 pb-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-[calc(var(--spacing-chrome,4rem)+1rem)] lg:self-start">
          <div className="mx-auto w-full max-w-xs lg:max-w-none">
            <ThumbnailCanvas
              layout={look.layout}
              decoration={look.decoration}
              bare={look.bare}
              photoUrl={photo?.viewUrl}
              photoSize={photoSize}
              placement={placement}
              text={text}
              logo={logo}
              label={t('post.preview')}
              className="shadow-md"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-7">
          <Field label={t('post.frame')} id={`${id}-frame`}>
            <div
              role="group"
              aria-labelledby={`${id}-frame`}
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
            >
              {frames.map((frame) => (
                <ChipToggle
                  key={frame.id}
                  pressed={frameId === frame.id}
                  onClick={() => setFrameId(frame.id)}
                >
                  {frame.name}
                </ChipToggle>
              ))}
              <ChipToggle pressed={frameId === NO_FRAME_ID} onClick={() => setFrameId(NO_FRAME_ID)}>
                {t('frame.noFrame')}
              </ChipToggle>
            </div>
          </Field>

          <Field label={t('post.photo')} id={`${id}-photo`} help={t('post.photoHelp')}>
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
                selection={{
                  selectedId: photoId,
                  onSelect: (image) => {
                    setPhotoId(image.id)
                    setPlacement(CENTRED)
                  },
                }}
              />
            )}
          </Field>

          <div className="flex flex-col gap-3">
            <ControlRow label={t('post.move')}>
              <IconButton
                label={t('post.moveUp')}
                disabled={!room.y || placement.offsetY <= -1}
                onClick={() => move('offsetY', -PLACEMENT_STEP)}
              >
                <ArrowUp />
              </IconButton>
              <IconButton
                label={t('post.moveDown')}
                disabled={!room.y || placement.offsetY >= 1}
                onClick={() => move('offsetY', PLACEMENT_STEP)}
              >
                <ArrowDown />
              </IconButton>
              <IconButton
                label={t('post.moveLeft')}
                disabled={!room.x || placement.offsetX <= -1}
                onClick={() => move('offsetX', -PLACEMENT_STEP)}
              >
                <ArrowLeft />
              </IconButton>
              <IconButton
                label={t('post.moveRight')}
                disabled={!room.x || placement.offsetX >= 1}
                onClick={() => move('offsetX', PLACEMENT_STEP)}
              >
                <ArrowRight />
              </IconButton>
            </ControlRow>
            <ControlRow label={t('post.zoom')}>
              <IconButton
                label={t('post.zoomOut')}
                disabled={placement.scale <= 1}
                onClick={() => zoom(-SCALE_STEP)}
              >
                <Minus />
              </IconButton>
              <IconButton
                label={t('post.zoomIn')}
                disabled={placement.scale >= SCALE_MAX}
                onClick={() => zoom(SCALE_STEP)}
              >
                <Plus />
              </IconButton>
              <IconButton
                label={t('post.reset')}
                disabled={
                  placement.scale === 1 && placement.offsetX === 0 && placement.offsetY === 0
                }
                onClick={() => setPlacement(CENTRED)}
              >
                <RotateCcw />
              </IconButton>
            </ControlRow>
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor={`${id}-text`}>{t('post.text')}</FieldLabel>
            {geometry.text ? (
              <>
                <Textarea
                  id={`${id}-text`}
                  value={text}
                  rows={2}
                  onChange={(event) => setText(event.target.value)}
                />
                <Typography variant="meta" as="p">
                  {overflow
                    ? t('post.overflow', { count: look.layout.maxLines })
                    : t('post.fromTitle')}
                </Typography>
              </>
            ) : (
              <Typography variant="meta" as="p" id={`${id}-text`}>
                {t('post.noTextPlace')}
              </Typography>
            )}
          </div>

          {post.campaign && (
            <section aria-labelledby={`${id}-conditions`} className="flex flex-col gap-2">
              <Typography variant="fieldTitle" as="h2" id={`${id}-conditions`}>
                {t('post.conditions')}
              </Typography>
              <Typography variant="meta" as="p">
                {t('post.conditionsHelp')}
              </Typography>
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
                              frameStore.setConditions(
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
                          frameStore.setConditions(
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
              <div className="flex flex-wrap items-center gap-2">
                {!writing && (
                  <Button variant="secondary" onClick={() => setWriting(true)}>
                    <Plus aria-hidden="true" className="size-4" />
                    {t('post.addCondition')}
                  </Button>
                )}
                <Button variant="secondary" onClick={() => logoInput.current?.click()}>
                  {logo ? t('post.logoChange') : t('post.logo')}
                </Button>
                {logo && (
                  <Button variant="ghost" onClick={() => setLogo(undefined)}>
                    {t('post.logoRemove')}
                  </Button>
                )}
                <Typography variant="meta" as="span">
                  {t('post.logoHelp')}
                </Typography>
                <input
                  ref={logoInput}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (file) void readFileAsDataUrl(file).then(setLogo)
                  }}
                />
              </div>
              <Typography variant="meta" as="p" role="status" className="min-h-4">
                {logo ? t('post.logoAdded') : ''}
              </Typography>
            </section>
          )}

          <Typography variant="body" className="text-content-secondary">
            {t('post.promise')}
          </Typography>
        </div>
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

function Field({
  label,
  id,
  help,
  children,
}: {
  label: string
  id: string
  help?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <Typography variant="fieldTitle" as="h2" id={id}>
          {label}
        </Typography>
        {help && (
          <Typography variant="meta" as="p" className="mt-0.5">
            {help}
          </Typography>
        )}
      </div>
      {children}
    </div>
  )
}

/** One row of placement buttons — four at most — under its name. */
function ControlRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className={typographyStyles({ variant: 'label' })}>{label}</span>
      <div role="group" aria-label={label} className="flex items-center gap-2">
        {children}
      </div>
    </div>
  )
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="[&_svg]:size-5"
    >
      {children}
    </Button>
  )
}
