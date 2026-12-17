import { render, screen } from '@testing-library/react'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { initializeI18n } from '@/app/providers/i18n'
import { UnmadeVoiceWarning } from './UnmadeVoiceWarning'

beforeEach(() => initializeI18n('ko'))
afterEach(cleanup)

async function renderWarning(postSlug?: string) {
  const root = createRootRoute({
    component: () => <UnmadeVoiceWarning voice={{ id: 'voice-cafe' }} postSlug={postSlug} />,
  })
  const voice = createRoute({ getParentRoute: () => root, path: '/voices/$voiceId' })
  const router = createRouter({
    routeTree: root.addChildren([voice]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)
  return screen.findByRole('link', { name: '말투 학습하기' })
}

// THEME-58: a voice opened from a post returns to it; one opened from nowhere links as before.
it('links to the voice with the post it stands on', async () => {
  expect(await renderWarning('20260820-jeju')).toHaveAttribute(
    'href',
    '/voices/voice-cafe?post=20260820-jeju',
  )
})

it('links exactly as before without a post', async () => {
  expect(await renderWarning()).toHaveAttribute('href', '/voices/voice-cafe')
})
