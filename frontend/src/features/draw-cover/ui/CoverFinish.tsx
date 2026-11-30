import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus } from 'lucide-react'
import {
  COVER_FONTS,
  COVER_TEXT_NUDGE_STEPS,
  COVER_TEXT_SIZE_STEPS,
  CoverPreview,
  clampStep,
  coverTitleChanged,
  updatePostCover,
  usePostCover,
  type CoverText,
} from '@/entities/cover'
import { CreditApproval, CreditSettlement } from '@/entities/plan'
import { Button, FieldLabel, Notice, SegmentedControl, TextField, Typography } from '@/shared/ui'
import { useCoverBalance } from '../model/useCoverBalance'
import { finishCeiling, useCoverRun } from '../model/useCoverRun'
import { SaveCoverActions } from './SaveCoverActions'

/** 3-3 표지 마무리: the finished drawing with the app's letters and the 'AI로 만든 그림' mark, and
 *  the letters' every control — the words, the face, the size and the position, each moved by a
 *  button rather than by dragging alone. Opened again from ⑤ 완성, it says when the post's title
 *  is no longer what the letters say and puts it there in one press. A vertical copy is one more
 *  approved drawing; the first photo of the post itself stays a real photo. */
export function CoverFinish({
  slug,
  title,
  fromFinish,
  onContinue,
  onDrafts,
}: {
  slug: string
  /** The post's title now: its 가제 on ①, its final title on ⑤. */
  title: string
  /** Opened from ⑤ 완성, where the title may have moved on since the cover was made. */
  fromFinish: boolean
  onContinue: () => void
  onDrafts: () => void
}) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(slug)
  const balance = useCoverBalance()
  const run = useCoverRun(slug)
  const lettersId = useId()
  if (!cover)
    return (
      <div className="flex flex-col items-start gap-3">
        <Typography variant="body" as="p">
          {t('draw.finish.empty')}
        </Typography>
        <Button variant="secondary" onClick={onDrafts}>
          {t('draw.finish.toDrafts')}
        </Button>
      </div>
    )
  const setText = (patch: Partial<CoverText>) =>
    updatePostCover(slug, (current) => ({ ...current, text: { ...current.text, ...patch } }))
  const nudge = (axis: 'x' | 'y', step: number) =>
    setText({ [axis]: clampStep(cover.text[axis] + step, COVER_TEXT_NUDGE_STEPS) })
  const changed = fromFinish && coverTitleChanged(cover, title)
  const verticalCeiling = finishCeiling(run.modelId)
  return (
    <div className="flex flex-col gap-6">
      <CoverPreview art={cover.art} text={cover.text} badgeSpot={cover.badgeSpot} />

      {changed && (
        <Notice tone="warning" role="status">
          <span>{t('draw.finish.titleChanged')}</span>
          <Button variant="ghost" size="compact" onClick={() => setText({ value: title })}>
            {t('draw.finish.useTitle')}
          </Button>
        </Notice>
      )}

      <section className="flex flex-col gap-1">
        <FieldLabel htmlFor={lettersId}>{t('draw.finish.letters')}</FieldLabel>
        <TextField
          id={lettersId}
          value={cover.text.value}
          onChange={(event) => setText({ value: event.target.value })}
        />
      </section>

      <section className="flex flex-col gap-2">
        <Typography variant="label" as="h2">
          {t('draw.finish.font')}
        </Typography>
        <SegmentedControl
          value={cover.text.font}
          options={COVER_FONTS.map((value) => ({ value, label: t(`cover.font.${value}`) }))}
          onChange={(font) => setText({ font })}
          ariaLabel={t('draw.finish.font')}
        />
      </section>

      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <section className="flex flex-col gap-2">
          <Typography variant="label" as="h2">
            {t('draw.finish.size')}
          </Typography>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="icon"
              aria-label={t('draw.finish.smaller')}
              disabled={cover.text.size <= -COVER_TEXT_SIZE_STEPS}
              onClick={() =>
                setText({ size: clampStep(cover.text.size - 1, COVER_TEXT_SIZE_STEPS) })
              }
            >
              <Minus aria-hidden="true" className="size-4" />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label={t('draw.finish.larger')}
              disabled={cover.text.size >= COVER_TEXT_SIZE_STEPS}
              onClick={() =>
                setText({ size: clampStep(cover.text.size + 1, COVER_TEXT_SIZE_STEPS) })
              }
            >
              <Plus aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </section>
        <section className="flex flex-col gap-2">
          <Typography variant="label" as="h2">
            {t('draw.finish.position')}
          </Typography>
          <div className="flex gap-2">
            {(
              [
                ['up', ArrowUp, 'y', -1],
                ['down', ArrowDown, 'y', 1],
                ['left', ArrowLeft, 'x', -1],
                ['right', ArrowRight, 'x', 1],
              ] as const
            ).map(([key, Icon, axis, step]) => (
              <Button
                key={key}
                variant="secondary"
                size="icon"
                aria-label={t(`draw.finish.${key}`)}
                disabled={Math.abs(cover.text[axis] + step) > COVER_TEXT_NUDGE_STEPS}
                onClick={() => nudge(axis, step)}
              >
                <Icon aria-hidden="true" className="size-4" />
              </Button>
            ))}
          </div>
        </section>
      </div>

      <Notice tone="info">{t('draw.finish.realPhotoFirst')}</Notice>

      {cover.finalSettlement && (
        <CreditSettlement
          status="settled"
          used={cover.finalSettlement.usedCredits}
          returned={cover.finalSettlement.returnedCredits}
        />
      )}

      {cover.vertical ? (
        <section className="flex flex-col gap-3">
          <Typography variant="label" as="h2">
            {t('draw.finish.verticalTitle')}
          </Typography>
          <CoverPreview
            art={cover.vertical}
            text={cover.text}
            badgeSpot={cover.badgeSpot}
            className="w-1/2 min-w-40"
          />
          {cover.verticalSettlement && (
            <CreditSettlement
              status="settled"
              used={cover.verticalSettlement.usedCredits}
              returned={cover.verticalSettlement.returnedCredits}
            />
          )}
          <SaveCoverActions cover={cover} art={cover.vertical} title={title} />
        </section>
      ) : (
        <CreditApproval
          ceiling={verticalCeiling}
          balance={balance}
          approveVariant="secondary"
          approveLabel={
            run.running === 'vertical'
              ? t('draw.finish.verticalRunning')
              : t('draw.finish.verticalApprove', { ceiling: verticalCeiling })
          }
          approveDisabled={run.running !== null}
          pending={run.running === 'vertical'}
          onApprove={() => run.drawVertical(cover)}
        />
      )}

      <SaveCoverActions cover={cover} title={title} />
      <Button variant="cta" size="hero" className="w-full" onClick={onContinue}>
        {t('draw.finish.continue')}
      </Button>
    </div>
  )
}
