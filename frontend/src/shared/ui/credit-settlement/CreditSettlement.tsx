import type { ReactNode } from 'react'
import { twMerge } from '@/shared/lib'
import { Typography } from '../typography/Typography'

/** Guide: what one charged run cost, as ONE figure under its name — the credits it used once
 *  settled, a pending word until then — and, once settled, the few facts behind it a line each
 *  (what was taken, what was given back). A clip's generation and a cover's decoration run both
 *  draw it (CLIP-81); each words its own figure. */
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
