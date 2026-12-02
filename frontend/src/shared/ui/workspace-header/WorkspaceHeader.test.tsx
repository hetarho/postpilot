import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WorkspaceHeader } from './WorkspaceHeader'

const destination = { href: '/posts?q=산책', label: '내 글로 돌아가기' }

// Observe the React handler before suppressing jsdom's unsupported document navigation.
function click(link: HTMLElement, init: MouseEventInit = {}, alreadyPrevented = false) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
  if (alreadyPrevented) event.preventDefault()
  let preventedByHandler = false
  document.addEventListener(
    'click',
    (observed) => {
      preventedByHandler = observed.defaultPrevented
      observed.preventDefault()
    },
    { once: true },
  )
  fireEvent(link, event)
  return preventedByHandler
}

it('names its one icon return with its actual destination and delegates normal clicks once', () => {
  const onReturn = vi.fn()
  render(<WorkspaceHeader returnTo={{ ...destination, onReturn }} />)
  const link = screen.getByRole('link', { name: destination.label })
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(link).toHaveAttribute('href', destination.href)
  expect(link).toHaveAttribute('title', destination.label)
  expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(screen.getByText(destination.label)).toHaveClass('sr-only')
  expect(click(link)).toBe(true)
  expect(onReturn).toHaveBeenCalledExactlyOnceWith()
})

it.each([
  { metaKey: true },
  { ctrlKey: true },
  { shiftKey: true },
  { altKey: true },
  { button: 1 },
  { button: 2 },
])('leaves native link behavior and owner work untouched for %j', (init) => {
  const onReturn = vi.fn()
  render(<WorkspaceHeader returnTo={{ ...destination, onReturn }} />)
  expect(click(screen.getByRole('link'), init)).toBe(false)
  expect(onReturn).not.toHaveBeenCalled()
})

it('respects a previously prevented click and keeps a callback-free link native', () => {
  const onReturn = vi.fn()
  const view = render(<WorkspaceHeader returnTo={{ ...destination, onReturn }} />)
  click(screen.getByRole('link'), {}, true)
  expect(onReturn).not.toHaveBeenCalled()
  view.rerender(<WorkspaceHeader returnTo={destination} />)
  expect(click(screen.getByRole('link'))).toBe(false)
})
