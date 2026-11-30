import { useTranslation } from 'react-i18next'
import { clsx } from 'clsx'
import { twMerge } from '@/shared/lib'
import { Badge, Typography, typographyStyles } from '@/shared/ui'
import type { TemplateStructure } from '../model/types'

/** A post template's structure as a page: its 자리 in order, each with the question answered
 *  there and a 반복 mark where it repeats. `mini` is the same page as bars, for a list row. */
export function TemplateStructurePreview({
  structure,
  label,
  mini = false,
  className,
}: {
  structure: TemplateStructure
  label: string
  mini?: boolean
  className?: string
}) {
  const { t } = useTranslation('market')
  if (mini)
    return (
      <span
        role="img"
        aria-label={label}
        className={twMerge(
          'bg-card-bg flex aspect-square flex-col justify-center gap-1 rounded-md p-1.5 shadow-sm',
          className,
        )}
      >
        {structure.slots.map((slot) => (
          <span
            key={slot.id}
            className={clsx(
              'block h-1.5 rounded-full',
              slot.repeat ? 'bg-badge-accent-fg/60' : 'bg-content-tertiary/50',
            )}
          />
        ))}
      </span>
    )
  return (
    <div
      role="img"
      aria-label={label}
      className={twMerge('bg-card-bg rounded-lg px-4 py-3 shadow-sm', className)}
    >
      <ol className="divide-divider divide-y">
        {structure.slots.map((slot, index) => (
          <li key={slot.id} className="flex items-start gap-3 py-2">
            <span
              className={typographyStyles({
                variant: 'meta',
                className: 'text-content-tertiary w-5 shrink-0 pt-0.5 tabular-nums',
              })}
            >
              {index + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-center gap-2">
                <Typography variant="label" as="span" className="truncate">
                  {slot.name}
                </Typography>
                {slot.repeat && <Badge tone="accent">{t('template.repeat')}</Badge>}
              </span>
              <Typography variant="meta" as="span">
                {slot.question}
              </Typography>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
