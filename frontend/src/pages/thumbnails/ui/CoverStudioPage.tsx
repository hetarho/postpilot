import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ImageOff } from 'lucide-react'
import {
  COVER_RATIOS,
  CoverArt,
  FOLLOW_KEYS,
  useCoverFrames,
  type CoverPhoto,
  type CoverRatio,
} from '@/entities/cover'
import { usePost } from '@/entities/post'
import { useAvailableCredits } from '@/entities/plan'
import { StageModelRow } from '@/features/configure-model-pair'
import {
  CoverRunApproval,
  coverFromSavedDecor,
  startCoverRun,
  useCoverModels,
  useCoverPhotoUrl,
  useStudioDraft,
} from '@/features/make-cover'
import {
  Badge,
  Button,
  ChipToggle,
  FieldLabel,
  Notice,
  PageFrame,
  SegmentedControl,
  StepBar,
  TextField,
  Typography,
  cardStyles,
  typographyStyles,
} from '@/shared/ui'
import { FrameSheet } from './FrameSheet'
import { PhotoSheet } from './PhotoSheet'
import { PostSheet } from './PostSheet'

const ALL = ['color', 'ornament', 'layout'] as const

/** 4-1 썸네일 스튜디오 — a screen of its own, reached from 홈's 썸네일 or ⑤ 완성. The owner links a
 *  post (its title and photos come with it) or brings a photo, picks a reference design and what
 *  to follow from it, and starts the one paid action — 장식 만들기 — with the model, the number of
 *  images, the ceiling and the balance stated over it. The photo is never changed: the AI draws
 *  only around it, and the app sets the title. */
export function CoverStudioPage() {
  const search = useSearch({ strict: false }) as { post?: string; frame?: string }
  const { t } = useTranslation(['covers', 'common'])
  const navigate = useNavigate()
  const { draft, change } = useStudioDraft()
  const frames = useCoverFrames()
  const models = useCoverModels()
  const balance = useAvailableCredits()
  const [sheet, setSheet] = useState<'post' | 'photo' | 'frame' | null>(null)
  const avoidId = useId()
  const titleId = useId()

  // An address that names a post or a frame starts the studio on them.
  useEffect(() => {
    const patch: Parameters<typeof change>[0] = {}
    if (search.post && search.post !== draft.postSlug)
      Object.assign(patch, { postSlug: search.post, photo: undefined, titleEdited: false })
    if (search.frame && search.frame !== draft.frameId) patch.frameId = search.frame
    if (Object.keys(patch).length) change(patch)
    // Only a new address re-applies; the draft's own edits stand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.post, search.frame])

  const { post } = usePost(draft.postSlug ?? '', { enabled: !!draft.postSlug })
  const frame = frames.find((each) => each.id === draft.frameId) ?? frames[0]
  const photo: CoverPhoto | undefined =
    draft.photo ??
    (post?.images[0] && draft.postSlug
      ? { kind: 'post', postSlug: draft.postSlug, filename: post.images[0].filename }
      : undefined)
  const photoHref = useCoverPhotoUrl(photo)
  const title = draft.titleEdited ? draft.title : (post?.title ?? draft.title)
  const selectedPhotoId =
    photo?.kind === 'post'
      ? post?.images.find((image) => image.filename === photo.filename)?.id
      : photo?.kind === 'local'
        ? photo.url
        : undefined

  const runInput = frame &&
    photo && {
      frameId: frame.id,
      postSlug: draft.postSlug,
      photo,
      title,
      ratio: draft.ratio,
      follow: draft.follow,
      avoid: draft.avoid,
    }
  const openResult = (run: string) =>
    void navigate({ to: '/thumbnails/studio/result', search: { run } })

  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pb-0"
      title={
        <Typography variant="title" as="h1" className="text-right">
          {t('studio.title')}
        </Typography>
      }
    >
      <div className="flex flex-col gap-6 pb-6">
        {/* 연결할 글 */}
        <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
          <span className={typographyStyles({ variant: 'label' })}>{t('studio.post')}</span>
          <span
            className={typographyStyles({
              variant: 'fieldTitle',
              className: 'min-w-0 flex-1 truncate',
            })}
          >
            {draft.postSlug ? (post?.title ?? '…') : t('studio.noPost')}
          </span>
          <Button variant="secondary" size="compact" onClick={() => setSheet('post')}>
            {t('studio.change')}
          </Button>
        </div>

        {/* 내 사진 · 참고 디자인 */}
        <div className="grid grid-cols-2 gap-3">
          <div
            className={cardStyles({ padding: 'none', className: 'flex flex-col overflow-hidden' })}
          >
            <div className="bg-surface-recessed flex aspect-square items-center justify-center overflow-hidden">
              {photoHref ? (
                <img src={photoHref} alt={t('studio.photo')} className="size-full object-cover" />
              ) : (
                <ImageOff aria-hidden="true" className="text-content-tertiary size-8" />
              )}
            </div>
            <div className="flex flex-col items-stretch gap-2 p-3">
              <span className="min-w-0">
                <span className={typographyStyles({ variant: 'label', className: 'block' })}>
                  {t('studio.photo')}
                </span>
                <span
                  className={typographyStyles({ variant: 'meta', className: 'block truncate' })}
                >
                  {photo ? photo.filename : t('studio.photoNone')}
                </span>
              </span>
              <Button variant="secondary" size="compact" onClick={() => setSheet('photo')}>
                {t('studio.change')}
              </Button>
            </div>
          </div>
          <div
            className={cardStyles({ padding: 'none', className: 'flex flex-col overflow-hidden' })}
          >
            {frame ? (
              <CoverArt
                look={frame.look}
                variant={frame.references[0]?.variant ?? 0}
                ratio="1:1"
                follow={ALL}
                label={t('frame.referenceLabel', { name: frame.name, index: 1 })}
                className="rounded-none shadow-none"
              />
            ) : (
              <div className="bg-surface-recessed aspect-square" />
            )}
            <div className="flex flex-col items-stretch gap-2 p-3">
              <span className="min-w-0">
                <span className={typographyStyles({ variant: 'label', className: 'block' })}>
                  {t('studio.reference')}
                </span>
                <span
                  className={typographyStyles({ variant: 'meta', className: 'block truncate' })}
                >
                  {frame?.name ?? '—'}
                </span>
              </span>
              <Button variant="secondary" size="compact" onClick={() => setSheet('frame')}>
                {t('studio.change')}
              </Button>
            </div>
          </div>
        </div>

        {/* 따라 할 것 · 피할 것 */}
        <fieldset className="grid gap-2">
          <legend className={typographyStyles({ variant: 'label', className: 'mb-2' })}>
            {t('studio.follow')}
          </legend>
          <div className="flex flex-wrap gap-2">
            {FOLLOW_KEYS.map((key) => (
              <ChipToggle
                key={key}
                pressed={draft.follow.includes(key)}
                onClick={() =>
                  change({
                    follow: draft.follow.includes(key)
                      ? draft.follow.filter((each) => each !== key)
                      : [...draft.follow, key],
                  })
                }
              >
                {t(`follow.${key}`)}
              </ChipToggle>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-2">
          <FieldLabel htmlFor={avoidId}>{t('studio.avoid')}</FieldLabel>
          <TextField
            id={avoidId}
            value={draft.avoid}
            placeholder={t('studio.avoidPlaceholder')}
            onChange={(event) => change({ avoid: event.target.value })}
          />
        </div>

        {/* 비율 · 제목 */}
        <div className="grid gap-2">
          <span className={typographyStyles({ variant: 'label' })}>{t('studio.ratio')}</span>
          <SegmentedControl
            value={draft.ratio}
            onChange={(ratio: CoverRatio) => change({ ratio })}
            options={COVER_RATIOS.map((ratio) => ({ value: ratio, label: t(`ratio.${ratio}`) }))}
            ariaLabel={t('studio.ratio')}
          />
        </div>
        <div className="grid gap-2">
          <FieldLabel htmlFor={titleId}>{t('studio.titleField')}</FieldLabel>
          <TextField
            id={titleId}
            value={title}
            onChange={(event) => change({ title: event.target.value, titleEdited: true })}
          />
          <Typography variant="meta" as="p">
            {t('studio.titleHelp')}
          </Typography>
        </div>

        {/* What the run touches, and what is not built yet. */}
        <div className="grid gap-2">
          <Typography variant="body" as="p">
            {t('studio.keep')}
          </Typography>
          <div
            aria-disabled="true"
            className="border-divider text-content-tertiary flex flex-wrap items-center gap-x-2 rounded-lg border border-dashed px-3 py-2 opacity-70"
          >
            <span className={typographyStyles({ variant: 'meta' })}>{t('studio.tbd')}</span>
            <Badge tone="neutral">TBD · {t('studio.tbdNote')}</Badge>
          </div>
        </div>

        {/* 모델 · 장수 */}
        <div className={cardStyles({ padding: 'none', className: 'overflow-hidden shadow-sm' })}>
          <StageModelRow stage="observe" source={models} />
          <div className="border-divider flex min-h-16 items-center gap-3 border-t px-4 py-3">
            <span className={typographyStyles({ variant: 'label', className: 'flex-1' })}>
              {t('studio.count')}
            </span>
            <SegmentedControl
              size="compact"
              value={String(draft.count)}
              onChange={(value) => change({ count: value === '1' ? 1 : 2 })}
              options={[1, 2].map((count) => ({
                value: String(count),
                label: t('studio.countOption', { count }),
              }))}
              ariaLabel={t('studio.count')}
            />
          </div>
        </div>

        {frame?.savedDecor && runInput && (
          <Notice tone="info">
            <span className="grid gap-2">
              <span>{t('studio.savedDecor')}</span>
              <Button
                variant="secondary"
                className="w-fit"
                onClick={() => openResult(coverFromSavedDecor(runInput))}
              >
                {t('studio.useSaved')}
              </Button>
            </span>
          </Notice>
        )}
      </div>

      <StepBar ariaLabel={t('studio.title')} className="mt-auto">
        <CoverRunApproval
          modelId={models.modelId}
          count={draft.count}
          balance={balance}
          heldReason={!photo ? t('studio.needPhoto') : undefined}
          onApprove={() => {
            if (runInput)
              openResult(
                startCoverRun({ ...runInput, count: draft.count, modelId: models.modelId }),
              )
          }}
        />
      </StepBar>

      <PostSheet
        open={sheet === 'post'}
        selectedSlug={draft.postSlug}
        onPick={(slug) => change({ postSlug: slug, photo: undefined, titleEdited: false })}
        onClose={() => setSheet(null)}
      />
      <PhotoSheet
        open={sheet === 'photo'}
        post={draft.postSlug && post ? { title: post.title, images: post.images } : undefined}
        selected={selectedPhotoId}
        onPick={(image) =>
          change({
            photo: draft.postSlug
              ? { kind: 'post', postSlug: draft.postSlug, filename: image.filename }
              : {
                  kind: 'local',
                  url: image.viewUrl,
                  filename: image.filename,
                  width: image.width,
                  height: image.height,
                },
          })
        }
        onClose={() => setSheet(null)}
      />
      <FrameSheet
        open={sheet === 'frame'}
        frames={frames}
        selectedId={frame?.id}
        onPick={(picked) => change({ frameId: picked.id })}
        onClose={() => setSheet(null)}
      />
    </PageFrame>
  )
}
