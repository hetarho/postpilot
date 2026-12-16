import { render, screen } from '@testing-library/react'
import { LazyMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { CollapsibleRail } from './CollapsibleRail'

const neverLoads = () => new Promise<never>(() => {})

function Rail({ open }: { open: boolean }) {
  return (
    <CollapsibleRail toggle={{ open, toggle: () => {} }} width="16rem" collapsedWidth="3.75rem">
      {(collapsed) => <span>{collapsed ? 'folded' : 'open'}</span>}
    </CollapsibleRail>
  )
}

const providers: Array<[string, (node: ReactNode) => ReactNode]> = [
  [
    'LazyMotion strict, features never resolve',
    (node) => (
      <LazyMotion strict features={neverLoads}>
        {node}
      </LazyMotion>
    ),
  ],
  ['no motion provider', (node) => node],
]

describe.each(providers)('CollapsibleRail with %s', (_name, wrap) => {
  it('follows its toggle in width and tells its children', () => {
    const { container, rerender } = render(wrap(<Rail open />))
    const aside = container.querySelector('aside')!
    expect(aside.style.width).toBe('16rem')
    expect(screen.getByText('open')).toBeInTheDocument()

    rerender(wrap(<Rail open={false} />))
    expect(aside.style.width).toBe('3.75rem')
    expect(screen.getByText('folded')).toBeInTheDocument()

    rerender(wrap(<Rail open />))
    expect(aside.style.width).toBe('16rem')
    expect(screen.getByText('open')).toBeInTheDocument()
  })
})
