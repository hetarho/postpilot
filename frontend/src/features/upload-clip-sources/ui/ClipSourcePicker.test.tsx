import type { ComponentProps } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ClipSelectionError } from '../model/manifest'
import { ClipSourcePicker } from './ClipSourcePicker'
import { claimClipSourcePick } from '../model/pick-handoff'

function fixture(): ComponentProps<typeof ClipSourcePicker>['upload'] {
  return {
    phase: 'uploading',
    acceptSoundBatch: vi.fn(),
    acceptSourceOrder: vi.fn(),
    ensurePlayback: vi.fn(async () => 'blob:test'),
    retryPlayback: vi.fn(async () => 'blob:test'),
    refreshRetained: vi.fn(async () => {}),
    entries: ['one.mp4', 'two.mp4', 'three.mp4'].map((filename, index) => ({
      file: new File(['video'], filename),
      metadata: {
        filename,
        fingerprint: filename,
        durationMs: 10000,
        width: 1920,
        height: 1080,
        contentType: 'video/mp4',
        bytes: 100,
      },
      previewURL: `blob:${filename}`,
      percent: index === 0 ? 100 : 25,
      confirmed: index === 0,
    })),
    select: vi.fn(),
    cancel: vi.fn(),
    beginAttempt: vi.fn(),
    markOwned: vi.fn(),
    rejectAttempt: vi.fn(),
    finishAttempt: vi.fn(),
  }
}

describe('horizontal clip source picker', () => {
  it('draws each source as a shared tile and opens a ready one in the one full player', async () => {
    const user = userEvent.setup()
    const upload = fixture()
    const { rerender } = render(<ClipSourcePicker upload={upload} />)
    const strip = screen.getByRole('list', { name: '선택한 원본 영상' })
    expect(strip).toHaveClass('overflow-x-auto')
    // Each tile names its file and says how it stands: confirmed, or how far its upload is.
    const first = within(strip).getAllByRole('listitem')[0]!
    expect(within(first).getByText('one.mp4')).toBeVisible()
    expect(within(first).getByText('업로드 확인 완료')).toBeVisible()
    expect(within(strip).getAllByText('업로드 25%').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByLabelText('one.mp4')).toHaveAttribute('src', 'blob:one.mp4')
    // An uploading tile keeps its length readable, and the viewed tile is marked.
    const tiles = within(strip).getAllByRole('listitem')
    expect(within(tiles[1]!).getByText('0:10')).toBeVisible()
    expect(screen.getByRole('button', { name: 'one.mp4 선택' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    // A pick still uploading already plays from this device, its progress kept beside it.
    await user.click(screen.getByRole('button', { name: 'two.mp4 선택' }))
    expect(screen.getByRole('button', { name: 'two.mp4 선택' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'one.mp4 선택' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByLabelText('two.mp4', { selector: 'video' })).toHaveAttribute(
      'src',
      'blob:two.mp4',
    )
    expect(screen.getByRole('progressbar', { name: 'two.mp4' })).toBeInTheDocument()

    const ready = fixture()
    ready.entries = ready.entries.map((entry) => ({ ...entry, percent: 100, confirmed: true }))
    rerender(<ClipSourcePicker upload={ready} />)
    const second = screen.getByRole('button', { name: 'two.mp4 선택' })
    second.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('two.mp4')).toHaveAttribute('src', 'blob:two.mp4')
    expect(screen.getByLabelText('two.mp4').tagName).toBe('VIDEO')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    ready.entries = [ready.entries[0]!]
    rerender(<ClipSourcePicker upload={{ ...ready }} />)
    expect(screen.getByLabelText('one.mp4')).toBeInTheDocument()
  })

  it('reorders through the shared move and hands over the whole new order', async () => {
    const user = userEvent.setup()
    const upload = fixture()
    upload.phase = 'ready'
    upload.entries = upload.entries.map((entry, i) => ({
      ...entry,
      sourceId: `s${i}`,
      confirmed: true,
      percent: 100,
    }))
    const order = { change: vi.fn() }
    render(<ClipSourcePicker upload={upload} order={order} />)
    await user.click(screen.getByRole('button', { name: 'three.mp4 옮기기' }))
    await user.click(screen.getByRole('button', { name: 'one.mp4 앞에 놓기' }))
    expect(order.change).toHaveBeenCalledWith(['s2', 's0', 's1'])
    expect(screen.getByText('three.mp4 · 1 / 3 번째로 옮겼어요')).toBeInTheDocument()
  })

  it('marks an original that can no longer play on its own tile and retries a passing failure', async () => {
    const upload = fixture()
    upload.phase = 'ready'
    upload.entries = upload.entries.map((entry, i) => ({
      ...entry,
      file: undefined,
      sourceId: `s${i}`,
      confirmed: true,
      percent: 100,
      availability: i === 0 ? 'expired' : 'available',
      playbackError: i === 0 ? 'expired' : i === 1 ? 'unavailable' : undefined,
      previewURL: i === 2 ? 'https://private.test/three.mp4' : '',
    }))
    const order = { change: vi.fn() }
    render(<ClipSourcePicker upload={upload} order={order} />)
    expect(screen.getAllByText('보관 기한 지남')[0]).toBeVisible()
    expect(screen.getAllByText('재생할 수 없음')[0]).toBeVisible()
    // A failed clip's reason is a band over its top, so its length still reads beside it.
    for (const reason of [
      screen.getAllByText('보관 기한 지남')[0]!,
      screen.getAllByText('재생할 수 없음')[0]!,
    ]) {
      const tile = reason.closest('figure')!
      expect(within(tile).getByText('0:10')).toBeVisible()
      expect(reason.parentElement).not.toHaveClass('inset-0')
      expect(reason.parentElement).toHaveClass('top-0')
    }
    expect(screen.getByRole('alert')).toHaveTextContent('지금 열 수 없는 원본이 2개 있어요')
    // A thumbnail that could not be fetched keeps the source's place in the order.
    expect(screen.getByRole('button', { name: 'two.mp4 옮기기' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    // Every press is the owner's own retry, never the bounded automatic refresh.
    expect(upload.retryPlayback).toHaveBeenCalledTimes(2)
    expect(upload.retryPlayback).toHaveBeenCalledWith('two.mp4')
    expect(upload.retryPlayback).not.toHaveBeenCalledWith('one.mp4')
  })

  it.each(['local', 'retained'])('reloads a failed %s thumbnail at the same URL', async (kind) => {
    const upload = fixture()
    upload.phase = 'ready'
    upload.entries = upload.entries.map((entry, i) => ({
      ...entry,
      file: kind === 'local' ? entry.file : undefined,
      sourceId: `s${i}`,
      confirmed: true,
      percent: 100,
      availability: 'available',
      previewURL:
        kind === 'local' ? entry.previewURL : `https://private.test/${entry.metadata.filename}`,
    }))
    vi.mocked(upload.retryPlayback).mockResolvedValue(upload.entries[1]!.previewURL)
    render(<ClipSourcePicker upload={upload} />)
    const strip = screen.getByRole('list', { name: '선택한 원본 영상' })
    const second = within(strip).getAllByRole('listitem')[1]!
    expect(within(second).getByText('업로드 확인 완료')).toBeVisible()
    // The playback URL was handed out, but the second tile — not the one in the player — cannot
    // load it.
    expect(screen.getByRole('button', { name: 'two.mp4 선택' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    const thumbnail = second.querySelector('video')!
    fireEvent.error(thumbnail)
    expect(within(second).queryByText('업로드 확인 완료')).not.toBeInTheDocument()
    expect(within(second).getAllByText('재생할 수 없음')[0]).toBeVisible()
    expect(within(second).getByText('0:10')).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent('지금 열 수 없는 원본이 1개 있어요')
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(upload.retryPlayback).toHaveBeenCalledExactlyOnceWith('two.mp4')
    const replacement = second.querySelector('video')!
    expect(replacement).not.toBe(thumbnail)
    expect(replacement).toHaveAttribute('src', thumbnail.getAttribute('src'))
    expect(within(second).queryByText('업로드 확인 완료')).not.toBeInTheDocument()
    fireEvent.error(replacement)
    expect(screen.getByRole('alert')).toHaveTextContent('지금 열 수 없는 원본이 1개 있어요')
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    const recovered = second.querySelector('video')!
    expect(recovered).not.toBe(replacement)
    fireEvent.loadedMetadata(recovered)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(within(second).getByText('업로드 확인 완료')).toBeVisible()
  })

  it('still plays a held local file once its retained original has expired', async () => {
    const upload = fixture()
    upload.phase = 'ready'
    upload.entries = upload.entries.map((entry, i) => ({
      ...entry,
      sourceId: `s${i}`,
      confirmed: true,
      percent: 100,
      availability: i === 1 ? 'expired' : 'available',
    }))
    render(<ClipSourcePicker upload={upload} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('보관 기한 지남')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'two.mp4 선택' }))
    expect(screen.getByLabelText('two.mp4')).toHaveAttribute('src', 'blob:two.mp4')
  })

  it('reads the CLIP-22 disclosure with both file inputs', () => {
    const { container } = render(<ClipSourcePicker upload={fixture()} />)
    const disclosure = container.querySelector('[id$="-disclosure"]')!
    expect(disclosure.textContent).not.toBe('')
    const inputs = container.querySelectorAll('input[type=file]')
    expect(inputs).toHaveLength(2)
    for (const input of inputs) expect(input).toHaveAttribute('aria-describedby', disclosure.id)
  })

  it('keeps failures outside the scroller and terminal summaries without any source pixels', () => {
    const upload = fixture()
    upload.error = new ClipSelectionError('duplicate')
    const { container, rerender } = render(<ClipSourcePicker upload={upload} />)
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('같은 영상이 중복 선택됐어요.')
    expect(screen.getByRole('list', { name: '선택한 원본 영상' })).not.toContainElement(alert)
    rerender(
      <ClipSourcePicker
        upload={{
          ...upload,
          phase: 'finished',
          entries: [],
          summaries: [{ filename: 'one.mp4', status: 'done' }],
        }}
      />,
    )
    expect(container.querySelectorAll('video')).toHaveLength(0)
    expect(screen.getByRole('list', { name: '처리가 끝난 원본 목록' })).toHaveClass(
      'overflow-x-auto',
    )
    expect(screen.getByText(/one.mp4 · 처리 완료/)).toBeVisible()
  })
})

it.each(['local', 'retained'])(
  'offers read-only %s playback during production without upload or cancellation',
  async (kind) => {
    const upload = fixture()
    upload.phase = 'owned'
    upload.entries = upload.entries.map((entry) => ({
      ...entry,
      ...(kind === 'retained'
        ? { file: undefined, previewURL: 'https://private.test/' + entry.metadata.filename }
        : {}),
    }))
    const { container } = render(<ClipSourcePicker upload={upload} processing readOnly />)
    await screen.findByRole('heading', { name: '업로드한 원본' })
    expect(container.querySelector('input[type=file]')).toBeNull()
    expect(screen.queryByRole('button', { name: '선택 취소' })).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'two.mp4 선택' }))
    const player = screen.getByLabelText('two.mp4')
    expect(player).toHaveAttribute('src', upload.entries[1].previewURL)
    expect(player).not.toHaveAttribute('autoplay')
    expect(container.querySelectorAll('video[controls]')).toHaveLength(1)
    expect(upload.ensurePlayback).toHaveBeenCalledWith('two.mp4')
    expect(upload.select).not.toHaveBeenCalled()
    expect(upload.cancel).not.toHaveBeenCalled()
    expect(upload.beginAttempt).not.toHaveBeenCalled()
  },
)

it('distinguishes loading and missing originals and surfaces playback failures during production', async () => {
  const upload = fixture()
  upload.entries = []
  let finish!: () => void
  upload.refreshRetained = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      }),
  )
  const { rerender } = render(<ClipSourcePicker upload={upload} processing readOnly />)
  expect(screen.getByText('원본 미리보기를 불러오는 중이에요.')).toBeVisible()
  await act(async () => finish())
  expect(screen.getByText('지금 표시할 원본 미리보기가 없어요.')).toBeVisible()
  const retained = fixture()
  retained.entries = [
    { ...retained.entries[0], file: undefined, previewURL: '', playbackError: 'expired' },
  ]
  rerender(<ClipSourcePicker upload={retained} processing readOnly />)
  expect(screen.getByText('원본 미리보기를 불러올 수 없어요.')).toBeVisible()
  rerender(<ClipSourcePicker upload={fixture()} processing readOnly />)
  fireEvent.error(screen.getByLabelText('one.mp4', { selector: 'video[aria-label]' }))
  expect(screen.getByText('원본 미리보기를 불러올 수 없어요.')).toBeVisible()
})

it('opens an available original when the first retained entry is missing', async () => {
  const upload = fixture()
  upload.entries = upload.entries.map((entry, i) =>
    i
      ? entry
      : {
          ...entry,
          file: undefined,
          previewURL: '',
          availability: 'missing',
          playbackError: 'missing',
        },
  )
  render(<ClipSourcePicker upload={upload} processing readOnly />)
  expect(
    await screen.findByLabelText('two.mp4', { selector: 'video[aria-label]' }),
  ).toHaveAttribute('src', 'blob:two.mp4')
  expect(upload.ensurePlayback).not.toHaveBeenCalledWith('one.mp4')
})

it('keeps source selection/playback independent of the sibling keyboard sound switch and reports retry', async () => {
  const upload = fixture()
  upload.phase = 'ready'
  upload.entries = upload.entries.map((entry, i) => ({
    ...entry,
    batchId: 'batch',
    sourceId: String(i),
    current: true,
    confirmed: true,
    availability: 'available',
    retentionExpiresAt: '2099-01-01T00:00:00Z',
    retainOriginalAudio: i === 1,
  }))
  const sound = {
    value: (s: { retainOriginalAudio: boolean }) => s.retainOriginalAudio,
    change: vi.fn(),
    retry: vi.fn(),
    failed: false,
  }
  const { rerender, container } = render(<ClipSourcePicker upload={upload} sound={sound} />)
  const second = screen.getByRole('switch', { name: 'two.mp4 원본 소리 유지' })
  expect(second).toBeChecked()
  expect(second.closest('button')).toBeNull()
  expect(screen.getByRole('switch', { name: 'one.mp4 원본 소리 유지' })).not.toBeChecked()
  second.focus()
  await userEvent.keyboard(' ')
  expect(sound.change).toHaveBeenCalledWith(
    expect.objectContaining({ sourceId: '1', batchId: 'batch', fingerprint: 'two.mp4' }),
    false,
  )
  expect(container.querySelector('video[controls]')).toHaveAttribute('src', 'blob:one.mp4')
  rerender(<ClipSourcePicker upload={upload} sound={{ ...sound, failed: true }} />)
  await userEvent.click(screen.getByRole('button', { name: '소리 설정 다시 저장' }))
  expect(sound.retry).toHaveBeenCalledOnce()
  rerender(<ClipSourcePicker upload={upload} sound={sound} readOnly />)
  expect(screen.queryByRole('switch')).not.toBeInTheDocument()
})

it.each(['running', 'unavailable', 'not-current', 'expired'])(
  'refuses the %s source sound control',
  async (reason) => {
    const upload = fixture()
    upload.phase = 'ready'
    upload.entries = [
      {
        ...upload.entries[0],
        batchId: 'batch',
        sourceId: 'source',
        current: reason !== 'not-current',
        confirmed: true,
        availability: reason === 'unavailable' ? 'missing' : 'available',
        retentionExpiresAt: reason === 'expired' ? '2000-01-01T00:00:00Z' : '2099-01-01T00:00:00Z',
      },
    ]
    const sound = {
      value: () => false,
      change: vi.fn(),
      retry: vi.fn(),
      disabled: reason === 'running',
    }
    render(<ClipSourcePicker upload={upload} sound={sound} />)
    expect(screen.getByRole('switch')).toBeDisabled()
    await userEvent.click(screen.getByRole('switch'))
    expect(sound.change).not.toHaveBeenCalled()
  },
)

describe('a pick on an unminted clip (CLIP-130)', () => {
  const idle = () => ({ ...fixture(), phase: 'idle' as const, entries: [] })
  const pick = (files: File[]) =>
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files } })

  it('mints first and hands the files to the minted id instead of uploading here', async () => {
    const upload = idle()
    const ensureProject = vi.fn(async () => 'minted')
    render(<ClipSourcePicker upload={upload} ensureProject={ensureProject} />)
    const file = new File(['video'], 'visit.mp4', { type: 'video/mp4' })
    pick([file])
    await act(async () => {})
    expect(ensureProject).toHaveBeenCalledTimes(1)
    expect(upload.select).not.toHaveBeenCalled()
    expect(claimClipSourcePick('minted')).toEqual([file])
    // One-shot: the handoff is claimed once.
    expect(claimClipSourcePick('minted')).toBeUndefined()
  })

  it('mints nothing for a pick made only of files it would skip', async () => {
    const upload = idle()
    const ensureProject = vi.fn(async () => 'minted')
    render(<ClipSourcePicker upload={upload} ensureProject={ensureProject} />)
    pick([new File(['text'], 'notes.txt', { type: 'text/plain' })])
    await act(async () => {})
    expect(ensureProject).not.toHaveBeenCalled()
    expect(upload.select).not.toHaveBeenCalled()
    expect(claimClipSourcePick('minted')).toBeUndefined()
  })

  it('keeps the page when the mint is refused, handing nothing over', async () => {
    const upload = idle()
    const ensureProject = vi.fn(async () => {
      throw new Error('refused')
    })
    render(<ClipSourcePicker upload={upload} ensureProject={ensureProject} />)
    pick([new File(['video'], 'visit.mov', { type: 'video/quicktime' })])
    await act(async () => {})
    expect(ensureProject).toHaveBeenCalledTimes(1)
    expect(claimClipSourcePick('minted')).toBeUndefined()
  })
})
