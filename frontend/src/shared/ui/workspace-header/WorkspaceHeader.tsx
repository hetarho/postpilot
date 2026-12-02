import type { ReactNode } from 'react'
import { ReturnIcon } from '../navigation/ReturnIcon'
import { returnControlStyles } from '../navigation/returnControlStyles'
import { Typography } from '../typography/Typography'

/** Presentation only: the owner resolves the destination and flushes its work before leaving. */
export function WorkspaceHeader({
  returnTo,
  contextTitle,
  steps,
  actions,
  status,
}: {
  returnTo: { href: string; label: string; onReturn?: () => void | Promise<void> }
  contextTitle?: string
  steps?: ReactNode
  actions?: ReactNode
  status?: ReactNode
}) {
  // One row: ←, then what this is, then its actions at the far end — the title used to take a row
  // of its own above or below the arrow and left the row beside it empty (owner 2026-11-16).
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <a
        href={returnTo.href}
        aria-label={returnTo.label}
        title={returnTo.label}
        className={returnControlStyles()}
        onClick={(event) => {
          if (
            !returnTo.onReturn ||
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return
          event.preventDefault()
          void returnTo.onReturn()
        }}
      >
        <ReturnIcon />
        <span className="sr-only">{returnTo.label}</span>
      </a>
      {contextTitle && (
        <Typography
          variant="label"
          as="p"
          className={
            steps
              ? 'text-content-primary min-w-0 flex-1 truncate sm:max-w-48 sm:flex-none'
              : 'text-content-primary min-w-0 flex-1 truncate'
          }
        >
          {contextTitle}
        </Typography>
      )}
      {steps && (
        // The stations scroll sideways when the row is short of room, as a swipe strip does,
        // without a system scrollbar drawn under them (THEME-25).
        <div className="order-last w-full min-w-0 [scrollbar-width:none] overflow-x-auto overscroll-x-contain sm:order-none sm:w-auto sm:flex-1 [&::-webkit-scrollbar]:hidden">
          {steps}
        </div>
      )}
      {actions && (
        <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-2">
          {actions}
        </div>
      )}
      {status}
    </div>
  )
}
