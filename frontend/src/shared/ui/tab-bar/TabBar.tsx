import type { ComponentType } from 'react'
import { clsx } from 'clsx'
import { useNavigationContext, type NavigationLinkProps } from '../navigation/context'

export interface TabBarItem {
  href: string
  label: string
  /** What the label shortens to on a phone, where five full labels do not fit. */
  shortLabel?: string
  icon: ComponentType<{ className?: string }>
  current: boolean
}

function NativeLink(props: NavigationLinkProps) {
  return <a {...props} />
}

/** Guide: the app's primary destinations as a bottom tab bar — the thumb's home row on a phone —
 *  that becomes a centred floating pill on the desk (from `lg:`). Every destination is visible at
 *  every width; there is no hamburger (THEME-26). A tab's label is the 13px meta step at every
 *  width — copy the owner acts on, so never smaller (THEME-19) — and the bar's padding is the
 *  home-indicator inset (THEME-31).
 *
 *  The current destination is told three ways: the accent ink, a soft pill behind its glyph and
 *  `aria-current="page"`. The shell that mounts this marks itself `data-tab-bar="shown"` so every
 *  dock in the page floats above the bar instead of under it. */
export function TabBar({ items, ariaLabel }: { items: readonly TabBarItem[]; ariaLabel: string }) {
  const Link = useNavigationContext()?.Link ?? NativeLink
  return (
    <nav
      aria-label={ariaLabel}
      className="fixed inset-x-0 bottom-0 z-30 lg:inset-x-auto lg:bottom-6 lg:left-1/2 lg:-translate-x-1/2"
    >
      <ul
        className={clsx(
          'bg-tab-bar-bg pb-safe-b grid auto-cols-[minmax(0,1fr)] grid-flow-col rounded-t-2xl px-1 shadow-lg backdrop-blur-xl',
          'lg:flex lg:gap-1 lg:rounded-full lg:p-1.5',
        )}
      >
        {items.map(({ href, label, shortLabel, icon: Icon, current }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              aria-current={current ? 'page' : undefined}
              // The name stays the full label whichever of the two is drawn.
              aria-label={shortLabel ? label : undefined}
              className={clsx(
                // Under 360px five tabs share the row, so their padding gives way to the names.
                'group duration-fast ease-standard text-meta flex h-18 min-w-0 items-center justify-center px-1 leading-none font-semibold transition-colors max-[359px]:px-0.5',
                'lg:h-12 lg:rounded-full lg:px-5',
                current
                  ? 'text-tab-bar-fg-current lg:bg-tab-bar-indicator'
                  : 'text-tab-bar-fg hover:text-content-primary active:text-content-primary lg:hover:bg-card-bg-hover',
              )}
            >
              {/* The current tab's indicator holds its icon AND its name as one block, so the
                  selection reads as the whole tab rather than a pill around the glyph alone
                  (owner 2026-11-16). On the desk the link itself is the pill. */}
              <span
                className={clsx(
                  'flex w-full max-w-20 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 transition-colors max-[359px]:px-0',
                  'lg:max-w-none lg:flex-row lg:gap-2 lg:rounded-none lg:bg-transparent lg:p-0',
                  current && 'bg-tab-bar-indicator',
                )}
              >
                <Icon aria-hidden="true" className="size-5.5 shrink-0 lg:size-5" />
                <span className={clsx('max-w-full truncate', shortLabel && 'max-[439px]:hidden')}>
                  {label}
                </span>
                {shortLabel && (
                  // Drawn from the attribute, so the tab's text stays its one full label.
                  <span
                    aria-hidden="true"
                    data-short={shortLabel}
                    className="hidden max-w-full truncate before:content-[attr(data-short)] max-[439px]:inline"
                  />
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
