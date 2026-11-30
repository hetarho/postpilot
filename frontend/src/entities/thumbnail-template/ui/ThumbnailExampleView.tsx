import { useTranslation } from 'react-i18next'
import { clsx } from 'clsx'
import { ArrowRight } from 'lucide-react'
import type { ThumbnailExample } from '../model/types'
import { ThumbnailImage } from './ThumbnailImage'

/** Guide: one example of a template at work — the owner's photo before, at its own aspect, and
 *  the square the image AI returned after. The template screen, the editor, 마켓's item and the
 *  share check all show an example through this. */
export function ThumbnailExampleView({
  example,
  name,
  className,
}: {
  example: ThumbnailExample
  /** The template's name, for the result's description. */
  name: string
  className?: string
}) {
  const { t } = useTranslation('thumbnails')
  return (
    <figure
      className={clsx(
        'grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2',
        className,
      )}
    >
      <img
        src={example.before}
        alt={t('template.before')}
        decoding="async"
        className="bg-surface-recessed h-auto w-full rounded-lg"
      />
      <ArrowRight aria-hidden="true" className="text-content-tertiary size-4" />
      <ThumbnailImage src={example.after} alt={t('template.after', { name })} />
    </figure>
  )
}
