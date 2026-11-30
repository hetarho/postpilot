import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import {
  earnedCredits,
  partsToBody,
  useMarketAccount,
  useMarketItem,
  useMarketText,
  useNetCredits,
} from '@/entities/market'
import { useMyPlan } from '@/entities/plan'
import { useSession } from '@/entities/session'
import { TemplatePreview, encode } from '@/entities/template'
import { CoverImage } from '@/entities/thumbnail'
import { ReceiveItemAction } from '@/features/receive-market-item'
import { Notice, PageFrame, Typography, buttonStyles, cardStyles } from '@/shared/ui'

/** `/market/$itemId` — one shelved item: what it is, who shared it, what it costs, why it was
 *  chosen, and its structure as the template preview draws any template — the author's own
 *  phrases shown only as the places they stood in. Then the one way to take it home. */
export function MarketItemPage() {
  const { t } = useTranslation('market')
  const { itemId = '' } = useParams({ strict: false }) as { itemId?: string }
  const item = useMarketItem(itemId)
  const text = useMarketText()
  const navigate = useNavigate()
  const { myPlan } = useMyPlan()
  const { user } = useSession()
  const ownerId = user?.id ?? ''
  const account = useMarketAccount(ownerId)
  const balance = useNetCredits(ownerId, myPlan?.balance.credits)
  const received = account.received.find((copy) => copy.itemId === itemId)
  const mine = !!item?.sharedBy && item.sharedBy === ownerId
  const listing = account.listings.find((each) => mine && each.sourceName === item?.name)
  if (!item)
    return (
      <PageFrame width="prose" className="pt-4 sm:pt-8">
        <Notice tone="danger" role="alert" className="mt-6">
          {t('detail.notFound')}
        </Notice>
      </PageFrame>
    )
  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col gap-6 pt-4 pb-10 sm:pt-8"
      title={
        <Typography variant="title" as="h1" className="break-words">
          {item.name}
        </Typography>
      }
    >
      <div className="flex flex-col gap-1">
        <Typography variant="meta" as="p">
          {text.kind(item.kind)} · {text.creator(item, ownerId)} · {text.taken(item)}
        </Typography>
        <Typography variant="title" as="p">
          {text.price(item.price)}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {item.summary}
        </Typography>
      </div>
      {item.reason && (
        <section className={cardStyles({ padding: 'sm', className: 'bg-badge-accent-bg' })}>
          <Typography variant="label" as="h2">
            {t('detail.reason')}
          </Typography>
          <Typography variant="body" as="p" className="mt-1">
            “{item.reason}”
          </Typography>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <Typography variant="fieldTitle" as="h2">
          {item.kind === 'template' ? t('detail.structure') : t('detail.look')}
        </Typography>
        {item.kind === 'template' && item.parts ? (
          <>
            <Typography variant="meta" as="p">
              {t('detail.structureNote')}
            </Typography>
            <TemplatePreview
              titleArea=""
              body={partsToBody(item.parts, {
                encode,
                phrase: (part) => t('detail.phrase', { slot: part.slot, before: part.before }),
              })}
            />
          </>
        ) : (
          item.look && (
            <CoverImage
              draft={{ offsetX: 0, offsetY: 0, zoom: 1 }}
              style={item.look}
              text={t('thumbnail.sampleText')}
              className="max-w-xs"
            />
          )
        )}
      </section>

      <section className={cardStyles({ className: 'flex flex-col gap-3' })}>
        {mine ? (
          <Typography variant="body" as="p">
            {t('detail.mine', {
              sold: t('listing.sold', { count: listing?.sold ?? item.taken }),
              earned: earnedCredits(account.ledger),
            })}
          </Typography>
        ) : received ? (
          <>
            <Typography variant="body" as="p">
              {t('detail.already')}
            </Typography>
            {received.templateId ? (
              <Link
                to="/templates/$templateId"
                params={{ templateId: received.templateId }}
                className={buttonStyles({ variant: 'secondary', className: 'self-start' })}
              >
                {t('detail.openTemplate')}
              </Link>
            ) : (
              <Link
                to="/market/adopt/$copyId"
                params={{ copyId: received.id }}
                className={buttonStyles({ variant: 'cta', className: 'self-start' })}
              >
                {t('detail.continue')}
              </Link>
            )}
          </>
        ) : (
          <ReceiveItemAction
            item={item}
            balance={balance}
            onReceived={(result) =>
              void (result.kind === 'template'
                ? navigate({ to: '/market/adopt/$copyId', params: { copyId: result.copyId } })
                : navigate({ to: '/thumbnails/$styleId', params: { styleId: result.styleId } }))
            }
          />
        )}
      </section>
    </PageFrame>
  )
}
