import type { ReactNode } from 'react'
import { twMerge } from '@/shared/lib'
import { ActionBar, ActionMenu, type ActionMenuItem } from '@/shared/ui'

/** Guide: where every list page keeps its one creation (THEME-67) — 새 글, 새 템플릿, 새 말투,
 *  새 지침, 새 목소리 — floating in the thumb zone at the bottom of the list, never in the heading
 *  row, so the owner finds it in the same place on every section. */
export function CreationDock({
  children,
  className = 'mt-auto',
}: {
  children: ReactNode
  /** The dock's placement; `mt-auto` holds it at the bottom of a short list (THEME-24). A list
   *  whose rows run edge to edge adds `action-list-inset` so the dock keeps the page gutter. */
  className?: string
}) {
  return (
    <ActionBar dock="list" className={twMerge(className, 'w-full sm:w-fit')}>
      {children}
    </ActionBar>
  )
}

/** A creation that asks how first (새 말투 → 내 글에서 배우기 · AI와 대화로, 새 지침 → AI와 대화로 ·
 *  직접 쓰기): the same docked pill, opening its short list of ways upward. */
export function CreationMenu({
  label,
  items,
}: {
  label: string
  items: readonly ActionMenuItem[]
}) {
  return (
    <ActionMenu
      label={label}
      items={items}
      triggerVariant="cta"
      triggerSize="hero"
      triggerLabel={label}
      className="w-full sm:w-auto"
      triggerClassName="w-full sm:w-auto"
    />
  )
}
