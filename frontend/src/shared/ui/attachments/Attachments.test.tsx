import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  AttachmentPicker,
  Attachments,
  type AttachmentItem,
  type AttachmentsLabels,
} from './Attachments'

const LABELS: AttachmentsLabels = {
  list: 'attachments',
  open: (name) => `open ${name}`,
  choose: (name) => `choose ${name}`,
  chosen: 'chosen',
  move: (name) => `move ${name}`,
  moveCancel: (name) => `keep ${name}`,
  moveHere: 'here',
  moveBefore: (name) => `before ${name}`,
  moveLast: 'last',
  rotate: (name) => `rotate ${name}`,
  remove: (name) => `remove ${name}`,
  dismiss: 'dismiss',
  failedCount: (count) => `${count} failed`,
  empty: 'nothing yet',
}

const photo = (id: string): AttachmentItem => ({
  id,
  kind: 'photo',
  name: `${id}.jpg`,
  previewUrl: `https://storage.test/${id}.jpg`,
  state: 'saved',
  movable: true,
})
const FAILED: AttachmentItem = {
  id: 'b',
  kind: 'photo',
  name: 'b.jpg',
  state: 'failed',
  status: 'did not make it',
  retryable: true,
}

it('retries a failed item from the notice and dismisses it on its tile', async () => {
  const user = userEvent.setup()
  const onRetry = vi.fn()
  const onDismiss = vi.fn()
  render(
    <Attachments
      items={[photo('a'), FAILED]}
      labels={LABELS}
      onRetry={onRetry}
      onDismiss={onDismiss}
    />,
  )

  expect(screen.getByRole('alert')).toHaveTextContent('1 failed')
  expect(screen.getByText('did not make it')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '다시 시도' }))
  await user.click(screen.getByRole('button', { name: 'dismiss' }))
  expect(onRetry).toHaveBeenCalledWith(FAILED)
  expect(onDismiss).toHaveBeenCalledWith(FAILED)
  // A failed item is never opened, moved, turned or deleted.
  expect(screen.queryByRole('button', { name: 'remove b.jpg' })).not.toBeInTheDocument()
})

it('moves a saved item among the movable ones, leaving the failed one out', async () => {
  const user = userEvent.setup()
  const onMove = vi.fn()
  render(
    <Attachments
      items={[photo('a'), photo('c'), FAILED]}
      labels={LABELS}
      onMove={onMove}
      onDelete={vi.fn()}
    />,
  )

  expect(screen.queryByRole('button', { name: 'move b.jpg' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'move c.jpg' }))
  expect(screen.queryByRole('button', { name: 'remove a.jpg' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'before a.jpg' }))
  expect(onMove).toHaveBeenCalledWith(1, 0)

  await user.click(screen.getByRole('button', { name: 'move a.jpg' }))
  await user.click(screen.getByRole('button', { name: 'last' }))
  expect(onMove).toHaveBeenLastCalledWith(0, 1)
})

it('draws one item large in the one-photo shape, with its delete and the add control over it', async () => {
  const user = userEvent.setup()
  const onDelete = vi.fn()
  const add = (
    <AttachmentPicker
      onFiles={vi.fn()}
      accept="image/*"
      multiple={false}
      label="change"
      cameraLabel="camera"
    />
  )
  const { rerender } = render(
    <Attachments
      single
      items={[photo('a'), FAILED]}
      labels={LABELS}
      add={add}
      onDelete={onDelete}
    />,
  )

  expect(screen.getByRole('img', { name: 'a.jpg' })).toBeInTheDocument()
  expect(screen.queryByRole('list')).not.toBeInTheDocument()
  expect(screen.getByLabelText('change')).not.toHaveAttribute('multiple')
  await user.click(screen.getByRole('button', { name: 'remove a.jpg' }))
  expect(onDelete).toHaveBeenCalledWith(photo('a'))

  // A replacement still converting has no picture: the kept one holds its place, the add control
  // stays in its corner and nothing can be deleted meanwhile.
  const converting: AttachmentItem = { id: 'n', kind: 'photo', name: 'n.jpg', state: 'pending' }
  rerender(
    <Attachments
      single
      items={[FAILED, converting, photo('a')]}
      labels={LABELS}
      add={add}
      onDelete={onDelete}
    />,
  )
  expect(screen.getByRole('img', { name: 'a.jpg' })).toBeInTheDocument()
  expect(screen.queryByText('nothing yet')).not.toBeInTheDocument()
  expect(screen.getByLabelText('change').closest('.justify-end')).not.toBeNull()
  expect(screen.queryByRole('button', { name: /remove/ })).not.toBeInTheDocument()

  rerender(<Attachments single items={[]} labels={LABELS} add={add} onDelete={onDelete} />)
  expect(screen.getByText('nothing yet')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /remove/ })).not.toBeInTheDocument()
})
