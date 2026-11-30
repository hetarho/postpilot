import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Check } from 'lucide-react'
import { CoverArtImage, saveCoverSession, useCoverSession, useCoverStyle } from '@/entities/cover'
import { CreditApproval, CreditSettlement } from '@/entities/plan'
import { Button, RadioTile, Typography, radioTiles } from '@/shared/ui'
import { useCoverBalance } from '../model/useCoverBalance'
import { draftCeiling, finishCeiling, useCoverRun } from '../model/useCoverRun'

/** 3-2 초안 고르기: the four small drafts as one radio group, two by two; asking for a change in
 *  words (색만 바꾸기 · 더 단순하게) or four new ones, each with its own ceiling; what the drafts
 *  cost; and the one large drawing of the picked draft, approved against the balance. */
export function CoverDrafts({
  slug,
  title,
  onFinished,
  onPrepare,
}: {
  slug: string
  title: string
  onFinished: () => void
  onPrepare: () => void
}) {
  const { t } = useTranslation('covers')
  const session = useCoverSession(slug)
  const style = useCoverStyle(session?.styleId)
  const balance = useCoverBalance()
  const run = useCoverRun(slug)
  const groupLabel = useId()
  if (!session || session.drafts.length === 0)
    return (
      <div className="flex flex-col items-start gap-3">
        <Typography variant="body" as="p">
          {t('draw.drafts.empty')}
        </Typography>
        <Button variant="secondary" onClick={onPrepare}>
          {t('draw.drafts.toPrepare')}
        </Button>
      </div>
    )
  const tiles = radioTiles(session.drafts.length, session.chosen, (index) =>
    saveCoverSession({ ...session, chosen: index }),
  )
  const draftsCeiling = draftCeiling(run.modelId)
  const busy = run.running !== null
  const settlement = session.draftsSettlement
  return (
    <div className="flex flex-col gap-6">
      <div {...tiles.group} aria-labelledby={groupLabel} aria-busy={run.running === 'drafts'}>
        <Typography variant="label" as="h2" id={groupLabel} className="sr-only">
          {t('draw.drafts.pick')}
        </Typography>
        <div className="grid grid-cols-2 gap-3">
          {session.drafts.map((draft, index) => {
            const selected = index === session.chosen
            return (
              <RadioTile
                key={`${draft.seed}-${index}`}
                {...tiles.tile(index, 'relative rounded-xl p-1')}
                aria-label={t('draw.drafts.draft', { number: index + 1 })}
                disabled={busy}
              >
                <CoverArtImage
                  art={draft}
                  className={run.running === 'drafts' ? 'opacity-50' : undefined}
                />
                <span className="mt-1 flex items-center justify-between px-1">
                  <Typography variant="meta" as="span">
                    {t('draw.drafts.draft', { number: index + 1 })}
                  </Typography>
                  {selected && (
                    <span className="bg-badge-done-bg text-badge-done-fg flex size-5 items-center justify-center rounded-full">
                      <Check aria-hidden="true" className="size-3.5" />
                    </span>
                  )}
                </span>
              </RadioTile>
            )
          })}
        </div>
      </div>
      <Typography variant="meta" as="p">
        {t('draw.drafts.small')}
      </Typography>

      <section className="flex flex-col gap-2">
        <Typography variant="label" as="h2">
          {t('draw.drafts.ask')}
        </Typography>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="compact"
            disabled={busy}
            onClick={() => run.drawDrafts(session, 'recolor')}
          >
            {t('draw.drafts.recolor')}
          </Button>
          <Button
            variant="secondary"
            size="compact"
            disabled={busy}
            onClick={() => run.drawDrafts(session, 'simpler')}
          >
            {t('draw.drafts.simpler')}
          </Button>
        </div>
      </section>

      {settlement && (
        <CreditSettlement
          status="settled"
          used={settlement.usedCredits}
          returned={settlement.returnedCredits}
        />
      )}
      {run.running === 'drafts' && (
        <Typography variant="body" as="p" role="status">
          {t('draw.drafts.redrawing')}
        </Typography>
      )}

      <CreditApproval
        ceiling={draftsCeiling}
        balance={balance}
        approveVariant="secondary"
        approveLabel={t('draw.drafts.again', { ceiling: draftsCeiling })}
        approveDisabled={busy}
        pending={run.running === 'drafts'}
        onApprove={() => run.drawDrafts(session)}
      />
      <CreditApproval
        ceiling={finishCeiling(run.modelId)}
        balance={balance}
        run={t('draw.drafts.run')}
        approveLabel={
          run.running === 'finish'
            ? t('draw.drafts.running')
            : t('draw.drafts.finish', { number: session.chosen + 1 })
        }
        approveDisabled={busy || session.chosen < 0}
        pending={run.running === 'finish'}
        onApprove={() => run.finish(session, title, style, onFinished)}
      />
    </div>
  )
}
