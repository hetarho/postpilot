import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { SpokenVoiceCreation } from './SpokenVoiceCreation'

const state = vi.hoisted(() => ({ draft: undefined as Record<string, unknown> | undefined }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/entities/spoken-voice', () => ({ SpokenSamplePlayer: () => null }))
vi.mock('@/features/create-spoken-voice', () => ({
  VoiceDefinition: () => <div>definition</div>,
  useVoiceCreation: () => ({
    draft: state.draft,
    input: {},
    job: { isError: false },
    query: { isError: false },
    profiles: { isError: false, profiles: [] },
    selected: undefined,
    running: false,
    busy: false,
    valid: false,
    dirty: false,
    confirmable: false,
    failure: undefined,
    note: undefined,
    approval: undefined,
  }),
}))

const address = { draft: undefined } as never

beforeEach(() => {
  state.draft = undefined
})

it('opens on details and offers no jump to a panel the draft has not reached', () => {
  render(<SpokenVoiceCreation ownerId="o" address={address} onAddress={() => {}} />)
  expect(screen.getByRole('region', { name: 'details' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /audition|saved/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('tab')).not.toBeInTheDocument()
})

it('opens on candidates, jumps back to a panel behind and forward again, never beyond', async () => {
  state.draft = { name: 'v', profile: {}, candidates: [{ id: 'c', assetId: 'a', durationMs: 1 }] }
  render(<SpokenVoiceCreation ownerId="o" address={address} onAddress={() => {}} />)
  expect(screen.getByRole('region', { name: 'audition' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /saved/ })).not.toBeInTheDocument()
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /details/ }))
  expect(screen.getByRole('region', { name: 'details' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /audition/ }))
  expect(screen.getByRole('region', { name: 'audition' })).toBeInTheDocument()
})
