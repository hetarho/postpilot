import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import { Link } from '@tanstack/react-router'
import { receiveItem, type MarketItem } from '@/entities/market'
import { addReceivedStyle } from '@/entities/thumbnail'
import { CreditQuote, Notice, Typography, buttonStyles } from '@/shared/ui'

/** Taking one shelf item home, on the app's one credit approval: its price, the balance and what
 *  is left after — refused before anything moves when the balance is short. A template arrives as
 *  a 준비 중 copy and a style as an unnamed one; neither can be used until the owner has made it
 *  their own. */
export function ReceiveItemAction({
  item,
  balance,
  onReceived,
}: {
  item: MarketItem
  /** The spendable balance, `undefined` while it is read. */
  balance: number | undefined
  onReceived: (
    result: { kind: 'template'; copyId: string } | { kind: 'style'; styleId: string },
  ) => void
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const credits = (count: number | undefined) =>
    count === undefined ? t('receive.loading') : t('receive.credits', { count })
  const short = item.price > 0 && balance !== undefined && balance < item.price
  return (
    <div className="flex flex-col gap-3">
      <Typography variant="meta" as="p">
        {item.kind === 'template' ? t('receive.templateNote') : t('receive.styleNote')}{' '}
        {t('receive.copyNote')}
      </Typography>
      <CreditQuote
        facts={
          item.price > 0
            ? [
                { label: t('receive.price'), value: credits(item.price) },
                { label: t('receive.balance'), value: credits(balance) },
                {
                  label: t('receive.after'),
                  value: credits(balance === undefined ? undefined : balance - item.price),
                },
              ]
            : [{ label: t('receive.balance'), value: credits(balance) }]
        }
        approveLabel={item.price > 0 ? t('receive.paid', { count: item.price }) : t('receive.free')}
        disabled={item.price > 0 && balance === undefined}
        refused={short}
        onApprove={() => {
          const copyId = receiveItem(ownerId, item)
          if (item.kind === 'template') onReceived({ kind: 'template', copyId })
          else if (item.look) {
            const style = addReceivedStyle(ownerId, {
              ...item.look,
              name: item.name,
              defaultTemplateId: '',
            })
            onReceived({ kind: 'style', styleId: style.id })
          }
        }}
      >
        {short && balance !== undefined && (
          <Notice tone="danger" role="alert">
            <span className="flex flex-col items-start gap-2">
              {t('receive.short', { price: item.price, balance })}
              <Link
                to="/billing"
                className={buttonStyles({ variant: 'secondary', size: 'compact' })}
              >
                {t('receive.charge')}
              </Link>
            </span>
          </Notice>
        )}
      </CreditQuote>
    </div>
  )
}
