import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LazyMotion, domMax } from 'motion/react'
import { expect, it, vi } from 'vitest'
import { SegmentedControl } from './SegmentedControl'

it('supports click and wrapping arrow-key selection with 44px targets', async () => {
  const onChange = vi.fn()
  render(
    <SegmentedControl
      value="a"
      options={[
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ]}
      onChange={onChange}
      ariaLabel="후보"
    />,
  )
  const tabs = screen.getAllByRole('tab')
  expect(tabs[0]).toHaveClass('min-h-10', 'pointer-coarse:min-h-11')
  await userEvent.setup().click(tabs[1])
  expect(onChange).toHaveBeenCalledWith('b')
  tabs[0].focus()
  await userEvent.setup().keyboard('{ArrowLeft}')
  expect(onChange).toHaveBeenLastCalledWith('b')
})

it('selects inside LazyMotion strict without an error', async () => {
  const onChange = vi.fn()
  const options = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ]
  const { rerender } = render(
    <LazyMotion strict features={() => Promise.resolve(domMax)}>
      <SegmentedControl value="a" options={options} onChange={onChange} ariaLabel="후보" />
    </LazyMotion>,
  )
  await userEvent.setup().click(screen.getAllByRole('tab')[1])
  expect(onChange).toHaveBeenCalledWith('b')
  rerender(
    <LazyMotion strict features={() => Promise.resolve(domMax)}>
      <SegmentedControl value="b" options={options} onChange={onChange} ariaLabel="후보" />
    </LazyMotion>,
  )
  expect(screen.getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true')
})
