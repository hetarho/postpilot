import { useState } from 'react'
import { addCoverFrame, nextCoverId } from '@/entities/cover'
import {
  recordAcquisition,
  useAcquisitions,
  useMarketCreator,
  type Listing,
} from '@/entities/market'
import { recordCredits, useAvailableCredits } from '@/entities/plan'
import { useSession } from '@/entities/session'
import { useCreateTemplate } from '@/entities/template'

/** A moment for 받기 to be seen to work, as a purchase answer would take. */
const ANSWER_MS = 700

/** 받기 for one listing: what it costs now, whether the balance covers it, and the receipt.
 *  Receiving makes independent copies in the account — the frame among the thumbnails, the
 *  template among the templates — each naming where it came from and the version received. A
 *  set's two copies are saved apart; pairing them is the owner's to confirm. A later version is
 *  received as one more copy, free to someone who received an earlier one, and changes neither
 *  the copy they have nor any post written with it. */
export function useAcquireListing(listing: Listing | undefined) {
  const { user } = useSession()
  const ownerId = user?.id ?? ''
  const createTemplate = useCreateTemplate(ownerId)
  const balance = useAvailableCredits()
  const creator = useMarketCreator(listing?.creatorId)
  const receipts = useAcquisitions().filter((entry) => entry.listingId === listing?.id)
  const latest = receipts[0]
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const newer = !!latest && !!listing && latest.version < listing.version
  const price = !listing || latest ? 0 : listing.price
  const insufficient =
    price > 0 && !balance.unlimited && balance.credits !== undefined && price > balance.credits
  const acquire = async () => {
    if (!listing || pending || insufficient || (latest && !newer)) return
    setPending(true)
    setFailed(false)
    try {
      await new Promise((resolve) => setTimeout(resolve, ANSWER_MS))
      const from = creator?.name ?? ''
      let templateId: string | undefined
      let templateName: string | undefined
      if (listing.template) {
        templateName = `${listing.template.name} · ${from} 판 ${listing.version}`
        const answer = await createTemplate.create({
          name: templateName,
          description: listing.template.description,
          body: listing.template.body,
          titleArea: listing.template.titleArea,
        })
        templateId = answer.template?.id
      }
      let frameId: string | undefined
      if (listing.thumbnail) {
        frameId = nextCoverId('frame')
        const now = new Date().toISOString()
        addCoverFrame({
          id: frameId,
          name: newer ? `${listing.thumbnail.name} 판 ${listing.version}` : listing.thumbnail.name,
          look: listing.thumbnail.look,
          references: listing.thumbnail.variants.map((variant, index) => ({
            id: `${frameId}-ref-${index + 1}`,
            variant,
            rights: 'received' as const,
          })),
          usage: listing.usage.summary,
          follow: ['color', 'ornament', 'layout'],
          avoid: '',
          memo: '',
          layouts: listing.thumbnail.layouts,
          pairedTemplate:
            templateId && templateName
              ? { id: templateId, name: templateName, confirmed: false }
              : undefined,
          version: listing.version,
          changeNote: listing.changeNote,
          source: {
            kind: 'received',
            creatorId: listing.creatorId,
            creatorName: from,
            listingId: listing.id,
            version: listing.version,
            receivedAt: now,
          },
          createdAt: now,
        })
      }
      if (price > 0) recordCredits({ kind: 'spend', credits: price, label: 'market' })
      recordAcquisition({
        listingId: listing.id,
        version: listing.version,
        frameId,
        templateId,
        templateName,
        credits: price,
      })
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }
  return { latest, receipts, newer, price, insufficient, balance, pending, failed, acquire }
}
