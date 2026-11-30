import { twMerge } from '@/shared/lib'
import { Typography } from '../typography/Typography'

/** Guide: what one charged AI run cost, as ONE figure — the credits it used once settled, a
 *  pending word until then — with, once settled, the few lines that explain it (what was taken,
 *  what came back). A clip's generation and a frame's decoration both report through this. */
export function CreditSettlement({
  title,
  value,
  lines = [],
  headingLevel = 2,
  className,
}: {
  title: string
  value: string
  lines?: readonly string[]
  headingLevel?: 2 | 3
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={twMerge('mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1', className)}
    >
      <Typography variant="meta" as={headingLevel === 2 ? 'h2' : 'h3'}>
        {title}
      </Typography>
      <Typography variant="body" role="status">
        {value}
      </Typography>
      {lines.length > 0 && (
        <div className="grid w-full gap-1">
          {lines.map((line) => (
            <Typography key={line} variant="meta" as="span">
              {line}
            </Typography>
          ))}
        </div>
      )}
    </section>
  )
}
