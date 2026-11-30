import type { ReactNode } from 'react'
import { twMerge } from '@/shared/lib'
import { Typography } from '../typography/Typography'

/** What a charged run cost, said once it is settled: the region's name, the ONE figure (or the
 *  pending word until there is one) and, under it, the lines that figure is made of — the debit,
 *  what was returned. Every charged action closes with this, so the owner reads its cost in the
 *  same place and the same words (CLIP-81). */
export function CreditSettlement({
  title,
  value,
  lines = [],
  className,
}: {
  title: string
  value: ReactNode
  lines?: readonly ReactNode[]
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={twMerge('mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1', className)}
    >
      <Typography variant="meta" as="h2">
        {title}
      </Typography>
      <Typography variant="body" role="status">
        {value}
      </Typography>
      {lines.length > 0 && (
        <div className="grid w-full gap-1">
          {lines.map((line, index) => (
            <Typography key={index} variant="meta" as="span">
              {line}
            </Typography>
          ))}
        </div>
      )}
    </section>
  )
}
