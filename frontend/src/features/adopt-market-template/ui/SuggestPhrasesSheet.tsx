import { useEffect, useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import { recordSpend, updateReceived, type ReceivedTemplate } from '@/entities/market'
import {
  Button,
  CreditQuote,
  CreditSettlement,
  Notice,
  Sheet,
  Spinner,
  Typography,
} from '@/shared/ui'
import { SUGGESTION_DELAY_MS, suggestedLine, suggestionCost } from '../model/suggestions'

/** The one AI action of the market: a line in the owner's voice for each place still open. It
 *  starts only from its button, says before it runs which model writes, for how many places, the
 *  most it can cost and the balance it is paid from — refusing a short balance there — and after
 *  it, what it actually used and what came back. */
export function SuggestPhrasesSheet({
  open,
  onClose,
  copy,
  balance,
  modelRow,
}: {
  open: boolean
  onClose: () => void
  copy: ReceivedTemplate
  balance: number | undefined
  /** The write stage's model, as AI 토너먼트 shows and changes it. */
  modelRow: ReactNode
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const headingId = useId()
  const open_ = copy.phrases.filter((choice) => choice.mode !== 'drop' && !choice.text.trim())
  const [run, setRun] = useState<
    | { state: 'running'; slots: number[]; cost: ReturnType<typeof suggestionCost> }
    | { state: 'done'; slots: number[]; cost: ReturnType<typeof suggestionCost>; used: number[] }
  >()
  const cost = suggestionCost(open_.length)
  const short = balance !== undefined && balance < cost.max
  useEffect(() => {
    if (run?.state !== 'running') return
    const timer = window.setTimeout(() => {
      recordSpend(ownerId, '문구 제안', run.cost.used)
      setRun({ ...run, state: 'done', used: [] })
    }, SUGGESTION_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [run, ownerId])
  const close = () => {
    if (run?.state === 'done') setRun(undefined)
    onClose()
  }
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={close}
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('adopt.suggest.title')}
        </Typography>
      }
      bodyClassName="px-5 pb-5 sm:px-6"
    >
      <div className="flex flex-col gap-4 pt-2">
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('adopt.suggest.lead')}
        </Typography>
        {!run && (
          <>
            <div className="bg-card-bg overflow-hidden rounded-xl shadow-sm">{modelRow}</div>
            {open_.length === 0 ? (
              <Notice tone="info">{t('adopt.suggest.nothing')}</Notice>
            ) : (
              <CreditQuote
                facts={[
                  {
                    label: t('adopt.suggest.places'),
                    value: t('adopt.suggest.placesValue', { count: open_.length }),
                  },
                  {
                    label: t('adopt.suggest.max'),
                    value: t('adopt.suggest.credits', { count: cost.max }),
                  },
                  {
                    label: t('adopt.suggest.balance'),
                    value:
                      balance === undefined ? '—' : t('adopt.suggest.credits', { count: balance }),
                  },
                ]}
                approveLabel={t('adopt.suggest.approve', { count: cost.max })}
                disabled={balance === undefined}
                refused={short}
                onApprove={() =>
                  setRun({ state: 'running', slots: open_.map((choice) => choice.slot), cost })
                }
              >
                {short && balance !== undefined && (
                  <Notice tone="danger" role="alert">
                    {t('adopt.suggest.short', { max: cost.max, balance })}
                  </Notice>
                )}
              </CreditQuote>
            )}
          </>
        )}
        {run?.state === 'running' && (
          <p role="status" className="flex items-center gap-2">
            <Spinner />
            <Typography variant="body" as="span">
              {t('adopt.suggest.running')}
            </Typography>
          </p>
        )}
        {run?.state === 'done' && (
          <>
            <ul className="divide-divider bg-card-bg divide-y overflow-hidden rounded-xl shadow-sm">
              {run.slots.map((slot) => {
                const choice = copy.phrases.find((each) => each.slot === slot)
                if (!choice) return null
                const line = suggestedLine(choice.before)
                const used = run.used.includes(slot)
                return (
                  <li key={slot} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                    <span className="flex min-w-0 flex-1 basis-48 flex-col">
                      <Typography variant="meta" as="span">
                        {t(choice.repeat ? 'adopt.slotRepeat' : 'adopt.slot', {
                          slot,
                          before: choice.before,
                        })}
                      </Typography>
                      <Typography variant="body" as="span">
                        {line}
                      </Typography>
                    </span>
                    <Button
                      variant="secondary"
                      size="compact"
                      disabled={used}
                      onClick={() => {
                        updateReceived(ownerId, copy.id, {
                          phrases: copy.phrases.map((each) =>
                            each.slot === slot ? { ...each, mode: 'own', text: line } : each,
                          ),
                        })
                        setRun({ ...run, used: [...run.used, slot] })
                      }}
                    >
                      {used ? t('adopt.suggest.used') : t('adopt.suggest.use')}
                    </Button>
                  </li>
                )
              })}
            </ul>
            <CreditSettlement
              title={t('adopt.suggest.settlement')}
              value={t('adopt.suggest.usedValue', { count: run.cost.used })}
              lines={[
                t('adopt.suggest.settlementLine', {
                  max: run.cost.max,
                  used: run.cost.used,
                  returned: run.cost.returned,
                }),
              ]}
              className="mt-0"
            />
            <Button variant="secondary" onClick={close}>
              {t('adopt.suggest.close')}
            </Button>
          </>
        )}
      </div>
    </Sheet>
  )
}
