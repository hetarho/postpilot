import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PostImage } from '@/entities/image'
import type { UploadItem } from '../model/upload-batch'
import { PhotoStrip } from './PhotoStrip'

const FAILED_UPLOAD: UploadItem = {
  id: 'failed-1',
  name: 'IMG_1.jpg',
  filename: 'IMG_1.jpg',
  attachment: 'photo' as const,
  status: 'failed',
  failure: 'network',
}

describe('PhotoStrip', () => {
  // Selection mode (the cover studio's 내 사진): a press picks the photo instead of opening it,
  // and the picked one says so.
  it('picks a saved photo in selection mode and marks the picked one', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onView = vi.fn()
    const photo = (id: string): PostImage => ({
      id,
      filename: `${id}.jpg`,
      width: 4,
      height: 3,
      bytes: 1,
      viewUrl: `https://bucket.test/${id}.jpg`,
    })
    render(
      <PhotoStrip
        images={[photo('a'), photo('b')]}
        items={[]}
        readOnly
        onDelete={vi.fn()}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
        onView={onView}
        onSelect={onSelect}
        selectedId="a"
      />,
    )

    expect(screen.getByRole('button', { name: 'a.jpg 고르기' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'b.jpg 고르기' }))

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }))
    expect(onView).not.toHaveBeenCalled()
  })

  it('keeps retry and dismiss as separate named actions', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    const onDismiss = vi.fn()
    render(
      <PhotoStrip
        images={[]}
        items={[FAILED_UPLOAD]}
        onDelete={vi.fn()}
        onRetry={onRetry}
        onDismiss={onDismiss}
      />,
    )

    await user.click(screen.getByRole('button', { name: '다시 시도' }))
    await user.click(screen.getByRole('button', { name: '지우기' }))

    expect(onRetry).toHaveBeenCalledWith('failed-1')
    expect(onDismiss).toHaveBeenCalledWith('failed-1')
  })

  it('renders the structured RPC refusal instead of a code-derived category', () => {
    render(
      <PhotoStrip
        images={[]}
        items={[
          {
            ...FAILED_UPLOAD,
            failure: 'duplicate-filename',
            appFailure: {
              reason: 'POST_FILENAME_TAKEN',
              params: { filename: 'IMG_1.jpg' },
            },
          },
        ]}
        onDelete={vi.fn()}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )

    expect(screen.getByText('같은 이름의 사진이 이미 있어요.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument()
    expect(document.body).not.toHaveTextContent('private backend prose')
  })
})

describe('the strip with videos', () => {
  const clip = {
    id: 'video-1',
    filename: 'clip.mp4',
    width: 1920,
    height: 1080,
    bytes: 12_000_000,
    durationMs: 65_400,
    contentType: 'video/mp4',
    viewUrl: 'https://storage.test/clip.mp4',
  }

  const strip = (props: Partial<Parameters<typeof PhotoStrip>[0]> = {}) =>
    render(
      <PhotoStrip
        images={[]}
        videos={[clip]}
        items={[]}
        onDelete={() => {}}
        onRetry={() => {}}
        onDismiss={() => {}}
        {...props}
      />,
    )

  // The duration badge is what tells a clip from a photo at a glance, so it is text and not
  // only the play glyph (VIDEO-7).
  it('shows a clip after the photos with its duration', () => {
    strip()
    expect(screen.getByText('1:05')).toBeInTheDocument()
  })

  // The same delete affordance a photo has, through the same confirm sheet.
  it('deletes a clip through the same confirmation', async () => {
    const user = userEvent.setup()
    const onDeleteVideo = vi.fn()
    strip({ onDeleteVideo })

    await user.click(screen.getByRole('button', { name: 'clip.mp4 삭제' }))
    await user.click(screen.getByRole('button', { name: '삭제' }))
    expect(onDeleteVideo).toHaveBeenCalledWith(clip)
  })

  // A 200 MB PUT over mobile takes a minute; a card that only said 올리는 중 would read as stuck.
  it('reports a percentage while a clip is uploading', () => {
    strip({
      videos: [],
      items: [
        {
          id: 'upload-1',
          name: 'clip.mp4',
          filename: 'clip.mp4',
          attachment: 'video' as const,
          status: 'uploading' as const,
          progress: 42,
        },
      ],
    })
    expect(screen.getByText('올리는 중 42%')).toBeInTheDocument()
  })
})

describe('the strip with photos', () => {
  const photo = (id: string, viewUrl = `https://storage.test/posts/p/${id}.jpg`): PostImage => ({
    id,
    filename: `${id.toUpperCase()}.jpg`,
    width: 1024,
    height: 768,
    bytes: 200_000,
    viewUrl,
  })

  // POST-38: the strip is rebuilt from the view URLs.
  it('restores its photos in the strip from their view URLs', () => {
    render(
      <PhotoStrip
        images={[photo('img_1', 'https://storage.test/posts/p/img-1.jpg?sig'), photo('img_2')]}
        items={[]}
        onDelete={() => {}}
        onRetry={() => {}}
        onDismiss={() => {}}
      />,
    )
    expect(screen.getByRole('img', { name: 'IMG_1.jpg' })).toHaveAttribute(
      'src',
      'https://storage.test/posts/p/img-1.jpg?sig',
    )
    expect(screen.getByRole('img', { name: 'IMG_2.jpg' })).toBeInTheDocument()
  })

  // Deleting a photo is confirmed through the sheet: the × sits exactly where a thumb lands when
  // flicking the strip sideways, and the delete is not undoable.
  it('deletes a photo through the same confirmation', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn()
    const first = photo('img_1')
    render(
      <PhotoStrip
        images={[first, photo('img_2')]}
        items={[]}
        onDelete={onDelete}
        onRetry={() => {}}
        onDismiss={() => {}}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'IMG_1.jpg 삭제' }))
    await user.click(await screen.findByRole('button', { name: '삭제' }))
    expect(onDelete).toHaveBeenCalledWith(first)
  })

  it('keeps a photo whose delete failed and says so', async () => {
    const user = userEvent.setup()
    const first = photo('img_1')
    // The caller's delete fails: the strip is told which photo, and why.
    function Failing() {
      const [failedId, setFailedId] = useState<string>()
      return (
        <PhotoStrip
          images={[first]}
          items={[]}
          onDelete={(image) => setFailedId(image.id)}
          deleteFailedId={failedId}
          deleteFailure={failedId ? { reason: 'NETWORK_UNAVAILABLE', params: {} } : undefined}
          onRetry={() => {}}
          onDismiss={() => {}}
        />
      )
    }
    render(<Failing />)

    await user.click(screen.getByRole('button', { name: 'IMG_1.jpg 삭제' }))
    await user.click(await screen.findByRole('button', { name: '삭제' }))

    // The sheet stays open on failure and says so in place, so the retry is one tap away.
    const failure = await screen.findByRole('alert')
    expect(failure).toHaveTextContent('삭제하지 못했어요')
    expect(failure).toHaveTextContent('네트워크에 연결할 수 없어요.')
    expect(failure).not.toHaveTextContent('private backend prose')
    await user.click(screen.getByRole('button', { name: '취소' }))
    expect(screen.getByRole('img', { name: 'IMG_1.jpg' })).toBeInTheDocument()
  })
})

// POST-107: a photo tile carries a 회전 control that asks for the photo's turn, shows the photo
// turned, holds while its turn is in flight, and is absent with every other action on a post that
// takes no write.
describe('the 회전 control', () => {
  const photo: PostImage = {
    id: 'img-1',
    filename: 'IMG_1.jpg',
    width: 1024,
    height: 768,
    bytes: 1,
    viewUrl: 'https://storage.test/IMG_1.jpg',
    rotation: 90,
  }

  it('turns the pressed photo and shows the photo turned', async () => {
    const user = userEvent.setup()
    const onRotate = vi.fn()
    render(
      <PhotoStrip
        images={[photo]}
        items={[]}
        onDelete={vi.fn()}
        onRotate={onRotate}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('button', { name: '사진 돌리기 · IMG_1.jpg' }))
    expect(onRotate).toHaveBeenCalledWith(photo)
    expect(screen.getByRole('img', { name: 'IMG_1.jpg' })).toHaveStyle({
      transform: 'rotate(90deg)',
    })
  })

  it('holds while the turn is in flight and is absent on a read-only strip', () => {
    const { rerender } = render(
      <PhotoStrip
        images={[photo]}
        items={[]}
        onDelete={vi.fn()}
        onRotate={vi.fn()}
        rotatingId="img-1"
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )
    expect(screen.getByRole('button', { name: '사진 돌리기 · IMG_1.jpg' })).toBeDisabled()
    rerender(
      <PhotoStrip
        images={[photo]}
        items={[]}
        onDelete={vi.fn()}
        onRotate={vi.fn()}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
        readOnly
      />,
    )
    expect(
      screen.queryByRole('button', { name: '사진 돌리기 · IMG_1.jpg' }),
    ).not.toBeInTheDocument()
  })
})

// POST-100: a saved tile is also the press that opens it large, while its corner controls stay
// presses of their own and a tile still on its way opens nothing.
describe('the large view press', () => {
  const photo: PostImage = {
    id: 'img-1',
    filename: 'IMG_1.jpg',
    width: 1024,
    height: 768,
    bytes: 1,
    viewUrl: 'https://storage.test/IMG_1.jpg',
  }
  const clip = {
    id: 'video-1',
    filename: 'clip.mp4',
    width: 1920,
    height: 1080,
    bytes: 12_000_000,
    durationMs: 65_400,
    contentType: 'video/mp4',
    viewUrl: 'https://storage.test/clip.mp4',
  }
  const UPLOADING: UploadItem = {
    id: 'uploading-1',
    name: 'IMG_2.jpg',
    filename: 'IMG_2.jpg',
    attachment: 'photo',
    status: 'uploading',
    previewUrl: 'blob:preview',
  }

  it('opens a saved photo or clip by its name and keeps 회전 and delete apart', async () => {
    const user = userEvent.setup()
    const onView = vi.fn()
    const onRotate = vi.fn()
    const { container } = render(
      <PhotoStrip
        images={[photo]}
        videos={[clip]}
        items={[UPLOADING, FAILED_UPLOAD]}
        onDelete={vi.fn()}
        onRotate={onRotate}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
        onView={onView}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'IMG_1.jpg 크게 보기' }))
    await user.click(screen.getByRole('button', { name: 'clip.mp4 크게 보기' }))
    expect(onView.mock.calls).toEqual([['IMG_1.jpg'], ['clip.mp4']])

    await user.click(screen.getByRole('button', { name: '사진 돌리기 · IMG_1.jpg' }))
    expect(onRotate).toHaveBeenCalledWith(photo)
    expect(onView).toHaveBeenCalledTimes(2)

    // The clip plays in the large view, so its tile carries no native controls of its own.
    expect(
      container.querySelector('video[src="https://storage.test/clip.mp4"]'),
    ).not.toHaveAttribute('controls')
    expect(screen.queryByRole('button', { name: 'IMG_2.jpg 크게 보기' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /크게 보기$/ })).toHaveLength(2)
  })

  it('still opens on a read-only strip, and not at all without a viewer', () => {
    const { rerender } = render(
      <PhotoStrip
        images={[photo]}
        items={[]}
        onDelete={vi.fn()}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
        onView={vi.fn()}
        readOnly
      />,
    )
    expect(screen.getByRole('button', { name: 'IMG_1.jpg 크게 보기' })).toBeInTheDocument()

    rerender(
      <PhotoStrip
        images={[photo]}
        items={[]}
        onDelete={vi.fn()}
        onRetry={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: 'IMG_1.jpg 크게 보기' })).not.toBeInTheDocument()
  })
})

// POST-116: pick a photo up, then press the photo it goes before — or 맨 뒤로 — in two presses
// however far it travels, which is what a phone has instead of drag.
describe('reordering in the strip', () => {
  const photo = (id: string): PostImage => ({
    id,
    filename: `${id.toUpperCase()}.jpg`,
    width: 1024,
    height: 768,
    bytes: 200_000,
    viewUrl: `https://storage.test/posts/p/${id}.jpg`,
  })
  const three = [photo('img_1'), photo('img_2'), photo('img_3')]
  const strip = (onMove = vi.fn(), extra: { readOnly?: boolean } = {}) =>
    render(
      <PhotoStrip
        images={three}
        videos={[
          {
            id: 'clip',
            filename: 'CLIP.mp4',
            width: 1920,
            height: 1080,
            bytes: 1,
            durationMs: 8_000,
            contentType: 'video/mp4',
            viewUrl: 'https://storage.test/clip.mp4',
          },
        ]}
        items={[{ ...FAILED_UPLOAD, status: 'uploading', failure: undefined }]}
        onDelete={() => {}}
        onRotate={() => {}}
        onRetry={() => {}}
        onDismiss={() => {}}
        onMove={onMove}
        {...extra}
      />,
    )

  it('moves the last photo to the front in two presses', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    strip(onMove)

    await user.click(screen.getByRole('button', { name: 'IMG_3.jpg 옮기기' }))
    // Every other photo is a place to put it, and its own controls stand aside meanwhile.
    expect(screen.getByRole('button', { name: 'IMG_3.jpg 옮기기 취소' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.queryByRole('button', { name: '사진 돌리기 · IMG_1.jpg' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '맨 뒤로' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'IMG_1.jpg 앞으로 옮기기' }))

    expect(onMove).toHaveBeenCalledWith(2, 0)
    expect(
      screen.queryByRole('button', { name: 'IMG_2.jpg 앞으로 옮기기' }),
    ).not.toBeInTheDocument()
  })

  it('puts a photo moving rightwards just before the one pressed, or at the end', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    strip(onMove)

    await user.click(screen.getByRole('button', { name: 'IMG_1.jpg 옮기기' }))
    await user.click(screen.getByRole('button', { name: 'IMG_3.jpg 앞으로 옮기기' }))
    expect(onMove).toHaveBeenLastCalledWith(0, 1)

    await user.click(screen.getByRole('button', { name: 'IMG_1.jpg 옮기기' }))
    await user.click(screen.getByRole('button', { name: '맨 뒤로' }))
    expect(onMove).toHaveBeenLastCalledWith(0, 2)
  })

  it('puts the photo down where it was on a second press or Escape', async () => {
    const user = userEvent.setup()
    const onMove = vi.fn()
    strip(onMove)

    await user.click(screen.getByRole('button', { name: 'IMG_2.jpg 옮기기' }))
    await user.click(screen.getByRole('button', { name: 'IMG_2.jpg 옮기기 취소' }))
    expect(
      screen.queryByRole('button', { name: 'IMG_1.jpg 앞으로 옮기기' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'IMG_2.jpg 옮기기' }))
    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('button', { name: 'IMG_1.jpg 앞으로 옮기기' }),
    ).not.toBeInTheDocument()
    expect(onMove).not.toHaveBeenCalled()
  })

  it('offers no move on a clip, an upload on its way, a read-only strip or a single photo', () => {
    const { unmount } = strip()
    expect(screen.getAllByRole('button', { name: /옮기기$/ })).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'CLIP.mp4 옮기기' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'IMG_1.jpg 옮기기' })).toBeInTheDocument()
    unmount()

    const { unmount: unmountReadOnly } = strip(vi.fn(), { readOnly: true })
    expect(screen.queryByRole('button', { name: /옮기기$/ })).not.toBeInTheDocument()
    unmountReadOnly()

    render(
      <PhotoStrip
        images={[photo('img_1')]}
        items={[]}
        onDelete={() => {}}
        onRetry={() => {}}
        onDismiss={() => {}}
        onMove={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: /옮기기$/ })).not.toBeInTheDocument()
  })
})
