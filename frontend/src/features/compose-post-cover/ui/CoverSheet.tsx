import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus } from 'lucide-react'
import {
  COVER_TEXT_MODES,
  CoverImage,
  canNudge,
  coverActions,
  coverText,
  nudge,
  requestCoverReopen,
  type CoverPhoto,
  type CoverTextMode,
  type PostCover,
  type ThumbnailStyle,
} from '@/entities/thumbnail'
import {
  Badge,
  Button,
  Checkbox,
  ChipToggle,
  FieldLabel,
  SegmentedControl,
  Sheet,
  StepBarReason,
  TextField,
  Typography,
  buttonStyles,
  typographyStyles,
} from '@/shared/ui'
import type { CoverPhotoChoice } from '../model/photo-choice'

type Move = Parameters<typeof nudge>[1]

/** Guide: the 대표 이미지 sheet — one picture and the few things that make it: which of the post's
 *  photos, where it sits and how large, the words' style, whether the words follow the title, and
 *  (for a 체험단 post) the advertiser's conditions the owner wrote and ticked. The photo is never
 *  changed; the place where an AI touch-up will go stands greyed with its TBD mark. 확정 makes the
 *  picture the one ⑤ 완성 hands over. */
export function CoverSheet({
  open,
  onClose,
  cover,
  title,
  photos,
  styles,
  sponsored,
  renderPhotos,
}: {
  open: boolean
  onClose: () => void
  cover: PostCover
  /** The post's title as it stands now. */
  title: string
  photos: readonly CoverPhoto[]
  /** The owner's usable styles. */
  styles: readonly ThumbnailStyle[]
  sponsored: boolean
  renderPhotos: (choice: CoverPhotoChoice) => ReactNode
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const headingId = useId()
  const reasonId = useId()
  const actions = coverActions(ownerId, cover)
  const { draft } = cover
  const style = styles.find((each) => each.id === draft.styleId) ?? styles[0]
  const photo = photos.find((each) => each.filename === draft.photo) ?? photos[0]
  const text = coverText(draft, style, title)
  const [adding, setAdding] = useState(false)
  const [condition, setCondition] = useState('')
  const unchecked = sponsored && cover.conditions.some((each) => !each.checked)
  const reason = !photo ? t('cover.needsPhoto') : unchecked ? t('cover.needsConditions') : ''
  const setDraft = (change: Partial<typeof draft>) => actions.setDraft({ ...draft, ...change })
  const move = (direction: Move) => actions.setDraft(nudge(draft, direction))
  const moveButton = (direction: Exclude<Move, 'bigger' | 'smaller'>, icon: ReactNode) => (
    <Button
      variant="secondary"
      size="icon"
      aria-label={t(`cover.move.${direction}`)}
      title={t(`cover.move.${direction}`)}
      disabled={!photo || !canNudge(draft, direction)}
      onClick={() => move(direction)}
    >
      {icon}
    </Button>
  )
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={onClose}
      size="wide"
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('cover.title')}
        </Typography>
      }
      bodyClassName="px-5 pb-4 sm:px-6"
      footer={
        <div className="flex flex-col gap-2 px-5 pt-2 pb-5 sm:px-6">
          {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
          <Button
            variant="cta"
            size="hero"
            className="w-full"
            disabled={!!reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={() => {
              actions.confirm()
              onClose()
            }}
          >
            {t('cover.confirm')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6 pt-3">
        {style && (
          <CoverImage
            photo={photo}
            draft={draft}
            style={style}
            text={text}
            label={text ? t('cover.previewLabel', { text }) : t('cover.previewNoText')}
            className="mx-auto max-w-60 shadow-sm"
          />
        )}

        <section aria-label={t('cover.photos')} className="flex flex-col gap-2">
          <Typography variant="label" as="h3">
            {t('cover.photos')}
          </Typography>
          {renderPhotos({
            selected: photo?.filename ?? '',
            onSelect: (filename) => setDraft({ photo: filename, offsetX: 0, offsetY: 0, zoom: 1 }),
            label: (file, index) => t('cover.photoPick', { number: index + 1, file }),
          })}
          {/* Four moves on one row and the two sizes on the next: never more than four controls
              to a row. */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <span className={typographyStyles({ variant: 'label', className: 'w-10' })}>
                {t('cover.position')}
              </span>
              {moveButton('up', <ArrowUp aria-hidden="true" className="size-5" />)}
              {moveButton('down', <ArrowDown aria-hidden="true" className="size-5" />)}
              {moveButton('left', <ArrowLeft aria-hidden="true" className="size-5" />)}
              {moveButton('right', <ArrowRight aria-hidden="true" className="size-5" />)}
            </div>
            <div className="flex items-center gap-2">
              <span className={typographyStyles({ variant: 'label', className: 'w-10' })}>
                {t('cover.size')}
              </span>
              <Button
                variant="secondary"
                size="icon"
                aria-label={t('cover.smaller')}
                title={t('cover.smaller')}
                disabled={!photo || !canNudge(draft, 'smaller')}
                onClick={() => move('smaller')}
              >
                <Minus aria-hidden="true" className="size-5" />
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label={t('cover.bigger')}
                title={t('cover.bigger')}
                disabled={!photo || !canNudge(draft, 'bigger')}
                onClick={() => move('bigger')}
              >
                <Plus aria-hidden="true" className="size-5" />
              </Button>
            </div>
          </div>
        </section>

        <section aria-label={t('cover.styles')} className="flex flex-col gap-2">
          <Typography variant="label" as="h3">
            {t('cover.styles')}
          </Typography>
          <div className="flex flex-wrap gap-2">
            {styles.map((each) => (
              <ChipToggle
                key={each.id}
                pressed={each.id === style?.id}
                onClick={() => setDraft({ styleId: each.id })}
              >
                {each.name}
              </ChipToggle>
            ))}
            <Link
              to="/thumbnails/new"
              search={{ post: cover.slug }}
              onClick={() => requestCoverReopen(cover.slug)}
              className={buttonStyles({ variant: 'ghost', size: 'compact' })}
            >
              <Plus aria-hidden="true" className="size-4" />
              {t('cover.newStyle')}
            </Link>
          </div>
        </section>

        <section aria-label={t('cover.textMode')} className="flex flex-col gap-2">
          <Typography variant="label" as="h3">
            {t('cover.textMode')}
          </Typography>
          <SegmentedControl<CoverTextMode>
            value={draft.textMode}
            options={COVER_TEXT_MODES.map((mode) => ({
              value: mode,
              label: t(`thumbnail.textMode.${mode}`),
            }))}
            onChange={(mode) =>
              setDraft({
                textMode: mode,
                ownText: mode === 'own' && !draft.ownText ? title : draft.ownText,
              })
            }
            ariaLabel={t('cover.textMode')}
          />
          {draft.textMode === 'own' && (
            <>
              <FieldLabel htmlFor={`${headingId}-own`} className="sr-only">
                {t('cover.ownText')}
              </FieldLabel>
              <TextField
                id={`${headingId}-own`}
                value={draft.ownText}
                maxLength={40}
                placeholder={t('cover.ownPlaceholder')}
                onChange={(event) => setDraft({ ownText: event.target.value })}
              />
            </>
          )}
          {style && !style.overlay && (
            <Typography variant="meta" as="p">
              {t('cover.noOverlay')}
            </Typography>
          )}
        </section>

        {sponsored && (
          <section aria-label={t('cover.conditions')} className="flex flex-col gap-2">
            <Typography variant="label" as="h3">
              {t('cover.conditions')}
            </Typography>
            <Typography variant="meta" as="p">
              {t('cover.conditionsHelp')}
            </Typography>
            <ul className="flex flex-col gap-1">
              {cover.conditions.map((each) => (
                <li key={each.id}>
                  <label className="flex min-h-11 items-center gap-3">
                    <Checkbox
                      checked={each.checked}
                      onChange={(event) =>
                        actions.setConditions(
                          cover.conditions.map((other) =>
                            other.id === each.id
                              ? { ...other, checked: event.target.checked }
                              : other,
                          ),
                        )
                      }
                    />
                    <span className={typographyStyles({ variant: 'body' })}>{each.text}</span>
                  </label>
                </li>
              ))}
            </ul>
            {adding ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!condition.trim()) return
                  actions.addCondition(condition)
                  setCondition('')
                  setAdding(false)
                }}
              >
                <TextField
                  autoFocus
                  aria-label={t('cover.addCondition')}
                  value={condition}
                  maxLength={60}
                  placeholder={t('cover.conditionPlaceholder')}
                  onChange={(event) => setCondition(event.target.value)}
                />
                <Button type="submit" variant="secondary" disabled={!condition.trim()}>
                  {t('cover.addConditionSave')}
                </Button>
              </form>
            ) : (
              <Button variant="ghost" className="self-start" onClick={() => setAdding(true)}>
                <Plus aria-hidden="true" className="size-4" />
                {t('cover.addCondition')}
              </Button>
            )}
          </section>
        )}

        <section className="flex flex-col gap-2">
          <Typography variant="body" as="p">
            {t('cover.unchangedPhoto')}
          </Typography>
          {/* The touch-up's place, greyed: it is not in v1, and it says so rather than hiding. */}
          <div
            aria-disabled="true"
            className="border-divider flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed px-4 py-3 opacity-60"
          >
            <span className={typographyStyles({ variant: 'label' })}>{t('cover.retouchTbd')}</span>
            <Badge tone="neutral">{t('cover.tbd')}</Badge>
            <Typography variant="meta" as="span" className="w-full">
              {t('cover.retouchTbdHelp')}
            </Typography>
            <Link
              to="/thumbnails/retouch"
              search={{ post: cover.slug }}
              className={typographyStyles({
                variant: 'meta',
                className: 'text-link-fg underline underline-offset-2',
              })}
            >
              {t('cover.retouchPreview')}
            </Link>
          </div>
        </section>
      </div>
    </Sheet>
  )
}
