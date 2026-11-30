import { Typography } from '../typography/Typography'

/** What one AI run cost, as ONE figure under its name, and the settled facts under it — what was
 *  debited, what came back — each on its own line. Presentation only: a clip's generation
 *  (`ClipCreditSettlement`) and a cover's 구분 장식 word their own lines. */
export function CreditSettlement({
  title,
  value,
  lines = [],
  className = 'mt-4',
}: {
  title: string
  /** The one figure, or the word that stands for it until the run settles. */
  value: string
  /** The settled facts, in the order they are read. */
  lines?: readonly string[]
  className?: string
}) {
  return (
    <section
      aria-label={title}
      className={`${className} flex flex-wrap items-baseline gap-x-3 gap-y-1`}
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
            <Typography key={`${index}-${line}`} variant="meta" as="span">
              {line}
            </Typography>
          ))}
        </div>
      )}
    </section>
  )
}
