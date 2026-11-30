import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { X } from 'lucide-react'
import {
  CollagePreview,
  coverPhotoUrls,
  coverSlots,
  moveCell,
  retargetCover,
  savePostCover,
  startCover,
  useCollageTemplates,
  usePostCover,
  type CollageTemplate,
  type PostCover,
} from '@/entities/collage'
import { usePost, type PostDraft } from '@/entities/post'
import { StageModelRow } from '@/features/configure-model-pair'
import { CoverDecorRun, DECOR_STAGE, useDecorBinding } from '@/features/make-cover-decor'
import {
  PhotoAttachments,
  useDeletePhoto,
  useReorderPhotos,
  useRotatePhoto,
  useUploadPhotos,
} from '@/features/upload-photos'
import {
  Button,
  ChipToggle,
  FieldLabel,
  LoadingState,
  Notice,
  SegmentedControl,
  Sheet,
  SortableList,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  Typography,
  WorkspaceHeader,
  buttonStyles,
  cardStyles,
  pageStyles,
} from '@/shared/ui'
import { observedScene } from '../model/photos'
import { postCoverSearchSchema } from '../model/search'

/** 5-2 표지 — opened from ③ 스토리라인's 표지에 보여 줄 장면 고르기, and skippable. The post's own
 *  photos go into a collage template's cells, one photo per cell with a line between them, so each
 *  still reads as its own photo: nothing is merged, retouched or colour-matched, a cell only crops.
 *  Under each cell, what ② already observed in its photo (no AI is called) and the template's
 *  question for that cell. The title is the app's to draw and the owner's to change; the
 *  template's rule stands beside it. A 구분 장식 is the one thing an AI may add, and only when
 *  pressed, priced before it starts. 이 구성으로 사용 keeps the cover and returns to the writing. */
export function PostCoverPage() {
  const { t } = useTranslation(['covers', 'common'])
  const { slug = '' } = useParams({ strict: false })
  const { post, isPending, failure } = usePost(slug)
  const header = (
    <WorkspaceHeader
      returnTo={{ href: `/posts/${encodeURIComponent(slug)}`, label: t('coverPage.back') }}
      contextTitle={t('coverPage.title')}
    />
  )
  if (isPending)
    return (
      <main className={pageStyles({ width: 'prose', className: 'pt-3 sm:pt-6' })}>
        {header}
        <LoadingState
          variant="form"
          label={t('state.loading', { ns: 'common' })}
          className="mt-6"
        />
      </main>
    )
  if (failure || !post)
    return (
      <main className={pageStyles({ width: 'prose', className: 'pt-3 sm:pt-6' })}>
        {header}
        <Notice tone="danger" role="alert" className="mt-6">
          {t('coverPage.postMissing')}
        </Notice>
      </main>
    )
  return <CoverComposer key={slug} post={post} header={header} />
}

function initialTemplate(templates: readonly CollageTemplate[], photos: number, wanted?: string) {
  return (
    templates.find((template) => template.id === wanted) ??
    templates.find((template) => template.cells.length === Math.min(3, photos)) ??
    templates[0]
  )
}

function CoverComposer({ post, header }: { post: PostDraft; header: ReactNode }) {
  const { t } = useTranslation(['covers', 'common'])
  const navigate = useNavigate()
  const search = postCoverSearchSchema(useSearch({ strict: false }) as Record<string, unknown>)
  const templates = useCollageTemplates()
  const saved = usePostCover(post.slug)
  const filenames = post.images.map((image) => image.filename)
  const [draft, setDraft] = useState<PostCover | undefined>(() => {
    const wanted = search.template ?? saved?.templateId
    const template = initialTemplate(templates, filenames.length, wanted)
    if (!template) return undefined
    if (saved && saved.templateId === template.id) return saved
    if (saved) return retargetCover(saved, template.id, template, filenames)
    return startCover(post.slug, template.id, template, filenames, post.title)
  })
  const [choosing, setChoosing] = useState<string>()
  const decor = useDecorBinding()
  const ids = { title: useId(), bar: useId() }
  const back = `/posts/${encodeURIComponent(post.slug)}`
  const template = templates.find((each) => each.id === draft?.templateId)
  if (!draft || !template)
    return (
      <main className={pageStyles({ width: 'prose', className: 'pt-3 sm:pt-6' })}>
        {header}
        <Notice tone="info" role="status" className="mt-6">
          <span className="flex flex-col items-start gap-3">
            {t('coverPage.noTemplates')}
            <Link to="/thumbnails/new" className={buttonStyles({ variant: 'secondary' })}>
              {t('thumbnails.create')}
            </Link>
          </span>
        </Notice>
      </main>
    )
  const slots = coverSlots(draft, template)
  const photos = coverPhotoUrls(draft, template, post.images)
  const ordered = { ...template, cells: slots.map((slot) => slot.cell) }
  const missing = slots.some((slot) => !slot.photo)
  const titleLength = [...draft.title.trim()].length
  const decorSeed = draft.decorsMade.at(-1)
  const choosingSlot = slots.find((slot) => slot.cell.id === choosing)
  const update = (change: Partial<PostCover>) => setDraft({ ...draft, ...change })
  const placePhoto = (cellId: string, filename: string) => {
    const previous = draft.photos[cellId]
    const holder = Object.keys(draft.photos).find(
      (id) => id !== cellId && draft.photos[id] === filename,
    )
    const next = { ...draft.photos, [cellId]: filename }
    // A photo is in one cell at most: the cell that had it takes this cell's previous photo.
    if (holder) {
      if (previous) next[holder] = previous
      else delete next[holder]
    }
    update({ photos: next })
  }
  return (
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col pt-3 pb-0 sm:pt-6 sm:pb-0',
      })}
    >
      {header}
      <Typography variant="largeTitle" as="h1" className="mt-4">
        {t('coverPage.heading')}
      </Typography>
      <Typography variant="body" as="p" className="text-content-secondary mt-1">
        {t('coverPage.lead')}
      </Typography>

      <div className="mx-auto mt-6 w-full max-w-sm">
        <CollagePreview
          structure={ordered}
          photos={photos}
          title={draft.title}
          titlePlaceholder={t('collage.titleSlot')}
          decor={draft.decor}
          label={t('collage.coverAria', { title: draft.title || t('collage.titleSlot') })}
        />
      </div>

      <section aria-labelledby="cover-templates" className="mt-8 flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Typography variant="label" as="h2" id="cover-templates">
            {t('coverPage.template')}
          </Typography>
          <Link
            to="/thumbnails/$templateId"
            params={{ templateId: template.id }}
            className={buttonStyles({ variant: 'ghost', size: 'compact' })}
          >
            {t('coverPage.editTemplate')}
          </Link>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {templates.map((each) => (
            <ChipToggle
              key={each.id}
              pressed={each.id === template.id}
              onClick={() => setDraft(retargetCover(draft, each.id, each, filenames))}
            >
              {t('coverPage.templateChip', {
                name: each.name,
                layout: t(`collage.layouts.${each.layout}`),
              })}
            </ChipToggle>
          ))}
        </div>
        {template.titleRule && (
          <Typography variant="meta" as="p">
            {t('coverPage.templateRule', { rule: template.titleRule })}
          </Typography>
        )}
      </section>

      <section aria-labelledby="cover-cells" className="mt-8 flex flex-col gap-1">
        <Typography variant="label" as="h2" id="cover-cells">
          {t('coverPage.cells')}
        </Typography>
        <SortableList
          items={slots.map((slot, index) => ({
            id: slot.cell.id,
            content: (
              <CellRow
                number={index + 1}
                name={slot.cell.name}
                question={slot.cell.question}
                photo={slot.photo}
                url={photos[index]}
                scene={observedScene(post, slot.photo)}
                onChange={() => setChoosing(slot.cell.id)}
              />
            ),
          }))}
          onReorder={(from, to) =>
            update({
              order: moveCell(
                slots.map((slot) => slot.cell.id),
                from,
                to,
              ),
            })
          }
          labels={{
            drag: t('coverPage.move.drag'),
            up: t('coverPage.move.up'),
            down: t('coverPage.move.down'),
          }}
        />
      </section>

      <div className="mt-8 flex flex-col gap-2">
        <FieldLabel htmlFor={ids.title}>{t('coverPage.titleField')}</FieldLabel>
        <TextField
          id={ids.title}
          value={draft.title}
          maxLength={30}
          onChange={(event) => update({ title: event.target.value })}
        />
        <Typography variant="meta" as="p">
          {template.titleRule
            ? t('coverPage.myRule', { rule: template.titleRule, length: titleLength })
            : t('coverPage.length', { length: titleLength })}
        </Typography>
        <Typography variant="meta" as="p">
          {draft.title.trim() === post.title.trim()
            ? t('coverPage.followsTitle')
            : t('coverPage.ownTitle')}
        </Typography>
      </div>

      <section aria-labelledby="cover-decor" className="mt-8 flex flex-col gap-3">
        <Typography variant="label" as="h2" id="cover-decor">
          {t('coverPage.decor')}
        </Typography>
        <SegmentedControl
          value={draft.decor.kind}
          options={[
            { value: 'none', label: t('coverPage.decorNone') },
            {
              value: 'paper',
              label: t('coverPage.decorPaper'),
              disabled: decorSeed === undefined,
            },
          ]}
          onChange={(kind) =>
            update({
              decor:
                kind === 'paper' && decorSeed !== undefined
                  ? { kind: 'paper', seed: decorSeed }
                  : { kind: 'none' },
            })
          }
          ariaLabel={t('coverPage.decor')}
        />
        {decorSeed === undefined && (
          <Typography variant="meta" as="p">
            {t('coverPage.decorHint')}
          </Typography>
        )}
        {template.decorNote && (
          <Typography variant="meta" as="p">
            {t('coverPage.decorNote', { note: template.decorNote })}
          </Typography>
        )}
        <div className={cardStyles({ padding: 'none', className: 'overflow-hidden shadow-sm' })}>
          <StageModelRow stage={DECOR_STAGE} binding={decor.binding} />
        </div>
        <CoverDecorRun
          model={decor.current}
          structure={ordered}
          photos={photos}
          title={draft.title}
          decor={draft.decor}
          balanceOverride={search.balance}
          onUse={(made) =>
            update({
              decor: made,
              decorsMade:
                made.kind === 'paper' ? [...draft.decorsMade, made.seed] : draft.decorsMade,
            })
          }
        />
      </section>

      <StepBar ariaLabel={t('coverPage.barAria')}>
        {missing && <StepBarReason id={ids.bar}>{t('coverPage.missingPhoto')}</StepBarReason>}
        <StepBarActions>
          <Button variant="secondary" size="hero" onClick={() => void navigate({ href: back })}>
            {t('coverPage.skip')}
          </Button>
          <StepBarCta
            disabled={missing}
            aria-describedby={missing ? ids.bar : undefined}
            onClick={() => {
              savePostCover({
                ...draft,
                title: draft.title.trim(),
                postTitleAtChoice: post.title,
                followsPostTitle: draft.title.trim() === post.title.trim(),
              })
              void navigate({ href: back })
            }}
          >
            {t('coverPage.use')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>

      <PhotoChoiceSheet
        post={post}
        open={!!choosingSlot}
        cellName={choosingSlot?.cell.name ?? ''}
        question={choosingSlot?.cell.question ?? ''}
        selected={choosingSlot?.photo}
        onSelect={(filename) => {
          if (choosingSlot) placePhoto(choosingSlot.cell.id, filename)
          setChoosing(undefined)
        }}
        onClose={() => setChoosing(undefined)}
      />
    </main>
  )
}

function CellRow({
  number,
  name,
  question,
  photo,
  url,
  scene,
  onChange,
}: {
  number: number
  name: string
  question: string
  photo: string | undefined
  url: string | undefined
  scene: string | undefined
  onChange: () => void
}) {
  const { t } = useTranslation('covers')
  return (
    <div className="flex gap-3">
      <span className="bg-surface-recessed size-16 shrink-0 overflow-hidden rounded-md">
        {url && <img src={url} alt={photo ?? ''} className="size-full object-cover" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <Typography variant="meta" as="span">
            {t('collage.cellLabel', { number })}
          </Typography>
          <Typography variant="label" as="span" className="text-content-primary">
            {name}
          </Typography>
          <Button
            variant="ghost"
            size="compact"
            aria-label={t('coverPage.changePhotoAria', { name })}
            onClick={onChange}
          >
            {photo ? t('coverPage.changePhoto') : t('coverPage.pickPhoto')}
          </Button>
        </div>
        <Typography variant="body" as="p">
          {photo
            ? scene
              ? t('coverPage.observed', { scene })
              : t('coverPage.notObserved')
            : t('coverPage.noPhoto')}
        </Typography>
        {question && (
          <Typography variant="meta" as="p">
            {question}
          </Typography>
        )}
      </div>
    </div>
  )
}

/** The post's own photo slot — the editor's (`PhotoAttachments`) — in its pick mode: a press of a
 *  photo puts it in the cell, with the cell's question over the strip. */
function PhotoChoiceSheet({
  post,
  open,
  cellName,
  question,
  selected,
  onSelect,
  onClose,
}: {
  post: PostDraft
  open: boolean
  cellName: string
  question: string
  selected?: string
  onSelect: (filename: string) => void
  onClose: () => void
}) {
  const { t } = useTranslation(['covers', 'common'])
  const slug = post.slug
  const upload = useUploadPhotos({
    slug,
    taken: [
      ...post.images.map((image) => image.filename),
      ...post.videos.map((video) => video.filename),
    ],
    held: { photos: post.images.length, videos: post.videos.length },
    ensureSlug: async () => slug,
  })
  const { deletePhoto, deletingId, failedId, failure: deleteFailure } = useDeletePhoto(slug)
  const { rotatePhoto, rotatingId, failure: rotateFailure } = useRotatePhoto(slug)
  const { movePhoto, failure: moveFailure } = useReorderPhotos(slug, post.images)
  return (
    <Sheet
      open={open}
      label={t('coverPage.pickTitle', { name: cellName })}
      onClose={onClose}
      header={
        <div className="mb-2 flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Typography variant="title" as="h2">
              {t('coverPage.pickTitle', { name: cellName })}
            </Typography>
            {question && (
              <Typography variant="body" as="p" className="text-content-secondary">
                {question}
              </Typography>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('action.close', { ns: 'common' })}
            onClick={onClose}
          >
            <X aria-hidden="true" className="size-5" />
          </Button>
        </div>
      }
    >
      <PhotoAttachments
        images={post.images}
        upload={upload}
        photosOnly
        failures={[upload.createFailure, rotateFailure, moveFailure]}
        onDelete={deletePhoto}
        onRotate={rotatePhoto}
        rotatingId={rotatingId}
        deletingId={deletingId}
        deleteFailedId={failedId}
        deleteFailure={deleteFailure}
        onMove={movePhoto}
        selection={{ selected, onSelect: (image) => onSelect(image.filename) }}
      />
      <Typography variant="meta" as="p" className="mt-3">
        {t('coverPage.pickHelp')}
      </Typography>
    </Sheet>
  )
}
