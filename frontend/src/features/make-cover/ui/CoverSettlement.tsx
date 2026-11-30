import { useTranslation } from 'react-i18next'
import type { CoverRun } from '@/entities/cover'
import { CreditSettlement } from '@/shared/ui'

/** What the run cost, the way a clip's generation says it (CLIP-81): the credits it used once it
 *  is done and what went back, and the same for a 장식만 다시. */
export function CoverSettlement({ run }: { run: CoverRun }) {
  const { t } = useTranslation('covers')
  const value =
    run.status === 'saved'
      ? t('settle.saved')
      : run.status === 'running'
        ? t('settle.running', { max: run.credits.max })
        : t('settle.done', { used: run.credits.used ?? 0, refunded: run.credits.refunded ?? 0 })
  const reroll = run.reroll
  const lines = reroll
    ? [
        reroll.status === 'running'
          ? t('settle.rerollRunning', { max: reroll.credits.max })
          : t('settle.reroll', {
              used: reroll.credits.used ?? 0,
              refunded: reroll.credits.refunded ?? 0,
            }),
      ]
    : []
  return <CreditSettlement title={t('settle.title')} value={value} lines={lines} />
}
