import { useMemo, useState } from 'react'
import {
  Link,
  Navigate,
  Outlet,
  useParams,
  useRouterState,
  useSearch,
} from '@tanstack/react-router'
import { Ellipsis, FileText, IdCard } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import { useVoiceProfile, useVoices } from '@/entities/voice'
import { DeleteVoiceButton } from '@/features/delete-voice'
import { RenameVoiceField } from '@/features/rename-voice'
import { RestoreVoiceButton } from '@/features/restore-voice'
import { useSetDefaultVoiceItem } from '@/features/set-default-voice'
import {
  ActionMenu,
  Button,
  FieldMessage,
  Notice,
  LoadingState,
  NavigationProvider,
  TabLinks,
  PageFrame,
  Typography,
  type TabLink,
  buttonStyles,
  useNavigationContext,
  type NavigationValue,
} from '@/shared/ui'

/** The three tabs of one voice, in one list so the row and the routes cannot drift — the same
 *  reason `AuthenticatedLayout` keeps one `DESTINATIONS`. They are sub-navigation inside one voice,
 *  not destinations of their own. Every tab carries an icon and a short caption so the row can
 *  compact itself instead of horizontally scrolling on a phone (TabLinks' container mode). */
const VOICE_TABS: readonly (Omit<TabLink, 'params' | 'label' | 'shortLabel'> & {
  labelKey: 'analysis' | 'materials'
})[] = [
  { to: '/voices/$voiceId', labelKey: 'analysis', icon: IdCard },
  { to: '/voices/$voiceId/materials', labelKey: 'materials', icon: FileText },
]

/** The frame of `/voices/$voiceId`: which voice this is, its state, and the tab row. The voice
 *  comes from the directory rather than from the profile so an unknown or foreign id can say so
 *  before any tab asks for a profile that does not exist. */
export function VoiceLayout() {
  const { t } = useTranslation(['nav', 'voices', 'common', 'writingTests'])
  const { voiceId = '' } = useParams({ strict: false })
  const { post } = useSearch({ strict: false }) as { post?: string }
  const postSearch = post ? { post } : undefined
  const { user } = useSession()
  const ownerId = user?.id ?? ''
  const { voices, isPending, isError, isFetching, refetch } = useVoices(ownerId)
  const voice = voices.find((candidate) => candidate.id === voiceId)
  const { profile, isPending: profilePending } = useVoiceProfile(ownerId, voice ? voiceId : '')
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const made = profile?.made ?? voice?.made ?? false
  const voicePath = `/voices/${voiceId}`
  const learningPath = `${voicePath}/materials`
  const withinVoice = pathname === voicePath || pathname.startsWith(`${voicePath}/`)

  const [deleteSignal, setDeleteSignal] = useState(0)
  const defaultRow = useSetDefaultVoiceItem(ownerId, voice)

  // `/voices/<id>` redirects here while the voice is unmade, so the path-derived parent of its
  // 학습 데이터 screen is a place that cannot be shown: the ← goes to the 말투 list instead
  // (THEME-58). A stored entry or an explicit contextual return is some other href and stays.
  const shell = useNavigationContext()
  const listAncestor = shell?.ancestors.find((item) => item.href === '/voices')
  const returnsToList =
    !!voice &&
    !profilePending &&
    !made &&
    pathname === learningPath &&
    shell?.returnTo?.href === voicePath &&
    !!listAncestor
  const navigation = useMemo<NavigationValue | null>(
    () => (shell && returnsToList ? { ...shell, returnTo: listAncestor } : shell),
    [shell, returnsToList, listAncestor],
  )

  const ready = !!voice && !isPending && !profilePending
  const frame = (
    <PageFrame
      as="div"
      width="wide"
      className="py-3 sm:py-8"
      // A record screen gathers two or more secondary actions in one ⋯ menu at the far end of its
      // top row (THEME-75); the delete confirmation is raised from its row by a signal.
      actions={
        ready &&
        !voice.deleted && (
          <>
            <ActionMenu
              label={t('voice.menu', { ns: 'nav' })}
              triggerVariant="ghost"
              triggerGlyph={<Ellipsis aria-hidden="true" className="size-5" />}
              items={[
                ...(defaultRow.item ? [defaultRow.item] : []),
                {
                  id: 'delete',
                  label: t('action.delete', { ns: 'common' }),
                  onSelect: () => setDeleteSignal((count) => count + 1),
                },
              ]}
            />
            {defaultRow.failure && (
              <FieldMessage className="w-full">{defaultRow.failure}</FieldMessage>
            )}
            <DeleteVoiceButton ownerId={ownerId} voice={voice} openSignal={deleteSignal} />
          </>
        )
      }
      title={
        ready && (
          <RenameVoiceField ownerId={ownerId} voice={voice}>
            <Typography variant="title" as="h1" className="min-w-0 truncate">
              {voice.name}
            </Typography>
          </RenameVoiceField>
        )
      }
    >
      {isError ? (
        <Notice tone="danger" role="alert" className="mt-4">
          <span>{t('voiceLoadFailed', { ns: 'voices' })}</span>
          <Button
            variant="ghost"
            onClick={refetch}
            pending={isFetching}
            className="text-notice-danger-fg underline"
          >
            {t('action.retry', { ns: 'common' })}
          </Button>
        </Notice>
      ) : isPending ? (
        <LoadingState
          variant="detail"
          label={t('state.loading', { ns: 'common' })}
          className="mt-4"
        />
      ) : !voice ? (
        <Typography variant="body" role="alert" className="text-notice-danger-fg mt-4">
          {t('missing', { ns: 'voices' })}
        </Typography>
      ) : profilePending ? (
        <LoadingState
          variant="detail"
          label={t('state.loading', { ns: 'common' })}
          className="mt-4"
        />
      ) : !made && withinVoice && pathname !== learningPath ? (
        <Navigate
          to="/voices/$voiceId/materials"
          params={{ voiceId }}
          search={postSearch}
          replace
        />
      ) : (
        <>
          {voice.deleted && (
            <Notice tone="warning" role="status" className="mt-4">
              <span className="w-full min-w-0">{t('deletedWarning', { ns: 'voices' })}</span>
              <RestoreVoiceButton
                ownerId={ownerId}
                voiceId={voice.id}
                variant="ghost"
                className="text-notice-warning-fg shrink-0 underline"
              />
            </Notice>
          )}
          {made && (
            <TabLinks
              items={VOICE_TABS.map(({ labelKey, ...tab }) => ({
                ...tab,
                label: t(`voice.${labelKey}`, { ns: 'nav' }),
                shortLabel: t(`voice.short.${labelKey}`, { ns: 'nav' }),
                params: { voiceId },
                search: postSearch,
              }))}
              ariaLabel={t('voice.settings', { ns: 'nav' })}
              className="mt-2 sm:mt-4"
            />
          )}
          <Outlet />
          {made && (
            <div className="mt-4 flex flex-wrap gap-2">
              {!voice.deleted && (
                <Link
                  to="/tests"
                  search={{ factor: 'voice', stage: 'write', count: 2, voiceId, entry: '/voices' }}
                  className={buttonStyles({ variant: 'secondary' })}
                >
                  {t('title', { ns: 'writingTests' })}
                </Link>
              )}
              <Link
                to="/tests/history"
                search={{ stage: 'voice', voiceId, entry: '/voices' }}
                className={buttonStyles({ variant: 'ghost' })}
              >
                {t('history', { ns: 'writingTests' })}
              </Link>
            </div>
          )}
        </>
      )}
    </PageFrame>
  )
  return navigation ? <NavigationProvider value={navigation}>{frame}</NavigationProvider> : frame
}
