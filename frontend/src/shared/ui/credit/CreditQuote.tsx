import type { ReactNode } from 'react'
import { twMerge } from '@/shared/lib'
import { Button } from '../button/Button'
import { typographyStyles } from '../typography/typographyStyles'

/** The ONE approval a charged action gets before it starts: what it will run with — the model, how
 *  many, the most it can cost and the balance it is paid from — then whatever the action itself
 *  must say (its rule, a refusal), then the action. A balance short of the ceiling is refused
 *  HERE, before anything starts: the caller passes `refused` and the action stays shut. */
export function CreditQuote({
  facts = [],
  children,
  approveLabel,
  disabled = false,
  refused = false,
  pending = false,
  onApprove,
  className,
}: {
  /** Label and value rows over the action. */
  facts?: readonly { label: string; value: ReactNode }[]
  children?: ReactNode
  approveLabel: string
  disabled?: boolean
  /** The balance cannot cover the ceiling. */
  refused?: boolean
  pending?: boolean
  onApprove: () => void
  className?: string
}) {
  return (
    <div className={twMerge('w-full min-w-0 space-y-2', className)}>
      {facts.length > 0 && (
        <dl className={typographyStyles({ variant: 'body', className: 'grid gap-1' })}>
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <dt className={typographyStyles({ variant: 'label' })}>{fact.label}</dt>
              <dd className="text-content-primary min-w-0 text-right">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
      <Button
        variant="cta"
        className="w-full whitespace-normal"
        disabled={disabled || refused}
        pending={pending}
        onClick={() => {
          if (!disabled && !refused) onApprove()
        }}
      >
        {approveLabel}
      </Button>
    </div>
  )
}
