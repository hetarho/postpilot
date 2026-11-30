import { useId, useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { twMerge } from '@/shared/lib'
import { Button, Checkbox, TextField, Typography, typographyStyles } from '@/shared/ui'

/** The owner's own lines, each a box they tick (POST-119): what the campaign asks for, read and
 *  checked by the owner, never by the app. A post's and a clip's checklist draw their guide's
 *  lines through it, and a cover's 광고주 조건 lets the owner write the lines here (`add`). */
export function TickList({
  legend,
  help,
  lines,
  readOnly = false,
  onToggle,
  add,
  className,
}: {
  legend: ReactNode
  help?: ReactNode
  lines: readonly { line: string; ticked: boolean }[]
  readOnly?: boolean
  onToggle: (line: string, ticked: boolean) => void
  /** A way to write one more line under the list. */
  add?: { label: string; placeholder: string; submitLabel: string; onAdd: (line: string) => void }
  className?: string
}) {
  const fieldId = useId()
  const [writing, setWriting] = useState(false)
  const [draft, setDraft] = useState('')
  const submit = () => {
    const line = draft.trim()
    if (!line || !add) return
    add.onAdd(line)
    setDraft('')
    setWriting(false)
  }
  return (
    <fieldset className={twMerge('min-w-0', className)}>
      <legend className={typographyStyles({ variant: 'label' })}>{legend}</legend>
      {help && (
        <Typography variant="meta" as="p" className="mt-1">
          {help}
        </Typography>
      )}
      {lines.length > 0 && (
        <ul className="mt-2">
          {lines.map(({ line, ticked }) => (
            <li key={line}>
              <label
                className={typographyStyles({
                  variant: 'body',
                  className: 'flex min-h-11 items-start gap-3 py-2',
                })}
              >
                <span className="mt-1">
                  <Checkbox
                    checked={ticked}
                    disabled={readOnly}
                    onChange={(event) => onToggle(line, event.target.checked)}
                  />
                </span>
                <span className="min-w-0 break-words">{line}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {add && !readOnly && writing && (
        <form
          className="mt-2 flex min-w-0 items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <label htmlFor={fieldId} className="sr-only">
            {add.label}
          </label>
          <TextField
            id={fieldId}
            autoFocus
            value={draft}
            placeholder={add.placeholder}
            onChange={(event) => setDraft(event.target.value)}
            className="min-w-0 flex-1"
          />
          <Button type="submit" variant="secondary" disabled={!draft.trim()}>
            {add.submitLabel}
          </Button>
        </form>
      )}
      {add && !readOnly && !writing && (
        <Button variant="ghost" className="mt-1 -ml-3" onClick={() => setWriting(true)}>
          <Plus aria-hidden="true" className="size-4" />
          {add.label}
        </Button>
      )}
    </fieldset>
  )
}
