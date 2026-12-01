import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PhotoPicker } from './PhotoPicker'

describe('PhotoPicker', () => {
  it('keeps the native file input keyboard reachable behind the visible label', async () => {
    const user = userEvent.setup()
    render(<PhotoPicker onFiles={vi.fn()} />)

    await user.tab()

    expect(screen.getByLabelText('사진·영상 추가')).toHaveFocus()
  })

  it('lets the system picker choose several, or one on a single-photo surface', () => {
    const { unmount } = render(<PhotoPicker onFiles={vi.fn()} photosOnly />)
    expect(screen.getByLabelText('사진 추가')).toHaveAttribute('multiple')
    unmount()

    render(<PhotoPicker onFiles={vi.fn()} photosOnly single />)
    expect(screen.getByLabelText('사진 추가')).not.toHaveAttribute('multiple')
  })

  it('removes the disabled trigger from keyboard navigation', () => {
    render(<PhotoPicker onFiles={vi.fn()} disabled />)

    expect(screen.getByLabelText('사진·영상 추가')).toBeDisabled()
  })
})
