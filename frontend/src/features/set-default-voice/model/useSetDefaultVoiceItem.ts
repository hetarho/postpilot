import { useTranslation } from 'react-i18next'
import type { ActionMenuItem } from '@/shared/ui'
import { useSetDefaultVoice, type Voice } from '@/entities/voice'

type DefaultableVoice = Pick<Voice, 'id' | 'isDefault' | 'made' | 'deleted'>

/** The same action as a row of a ⋯ menu: the mutation and its refusal message stay here, the
 *  caller puts `item` in its menu and draws `failure` where the user is looking. A tombstone has
 *  no row; a voice not yet made keeps it, disabled, saying why. */
export function useSetDefaultVoiceItem(
  ownerId: string,
  voice: DefaultableVoice | undefined,
): { item: ActionMenuItem | null; failure: string | null } {
  const { t } = useTranslation('voices')
  const setDefault = useSetDefaultVoice(ownerId)
  const failure = setDefault.isError ? setDefault.errorMessage : null
  if (!voice || voice.deleted) return { item: null, failure }
  return {
    failure,
    item: {
      id: 'default',
      label: voice.isDefault ? t('setDefault.clear') : t('setDefault.action'),
      disabledReason: voice.made ? undefined : t('setDefault.unmade'),
      onSelect: () =>
        void (voice.isDefault ? setDefault.clearDefault() : setDefault.setDefault(voice.id)).catch(
          () => undefined,
        ),
    },
  }
}
