import { useTranslation } from 'react-i18next'
import { ImagePlus } from 'lucide-react'
import { CoverPreview, usePostCover } from '@/entities/cover'
import { Button, Typography } from '@/shared/ui'

/** ① 내용's way into 표지 준비, under the 가제 it starts from. It is optional: left alone, the
 *  writing goes on exactly as before. Once a cover is made it shows small here, with the way back
 *  into its 마무리. */
export function CoverEntry({
  slug,
  disabled,
  onOpen,
}: {
  /** Absent until the draft is saved. */
  slug?: string
  disabled?: boolean
  onOpen: (step: 'prepare' | 'finish') => void
}) {
  const { t } = useTranslation('covers')
  const cover = usePostCover(slug ?? '')
  return (
    <div className="border-divider mt-4 flex items-center gap-3 rounded-xl border border-dashed p-3">
      {cover ? (
        <CoverPreview
          art={cover.art}
          text={cover.text}
          badgeSpot={cover.badgeSpot}
          className="w-32 shrink-0"
        />
      ) : (
        <span
          aria-hidden="true"
          className="bg-surface-recessed text-content-tertiary flex size-12 shrink-0 items-center justify-center rounded-lg"
        >
          <ImagePlus className="size-5" />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <Typography variant="meta" as="p">
          {cover ? t('draw.entry.ready') : t('draw.entry.help')}
        </Typography>
        <Button
          variant="secondary"
          size="compact"
          disabled={disabled}
          onClick={() => onOpen(cover ? 'finish' : 'prepare')}
        >
          {cover ? t('draw.entry.reopen') : t('draw.entry.prepare')}
        </Button>
      </div>
    </div>
  )
}
