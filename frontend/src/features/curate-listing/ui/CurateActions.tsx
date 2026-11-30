import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  report,
  setCreatorHidden,
  setListingHidden,
  setSaved,
  useHiddenCreators,
  useHiddenListings,
  useReports,
  useSavedListings,
} from '@/entities/market'
import { Button, Dialog, Typography } from '@/shared/ui'

/** 신고: asked once, then said done in place of the button. The report goes to the operators; the
 *  item is neither hidden nor removed by it. */
function ReportButton({ target, name }: { target: string; name: string }) {
  const { t } = useTranslation('market')
  const reported = useReports().some((entry) => entry.target === target)
  const [asking, setAsking] = useState(false)
  if (reported)
    return (
      <Typography
        variant="meta"
        as="span"
        role="status"
        className="inline-flex min-h-11 items-center"
      >
        {t('curate.reported')}
      </Typography>
    )
  return (
    <>
      <Button variant="ghost" onClick={() => setAsking(true)}>
        {t('curate.report')}
      </Button>
      <Dialog
        open={asking}
        title={t('curate.reportTitle', { name })}
        confirmLabel={t('curate.report')}
        onConfirm={() => {
          report(target)
          setAsking(false)
        }}
        onClose={() => setAsking(false)}
      >
        {t('curate.reportBody')}
      </Dialog>
    </>
  )
}

/** 담아 두기 · 숨기기 · 신고 for one listing: at most the row's four controls (공통 전제). */
export function ListingCurateActions({ listingId, name }: { listingId: string; name: string }) {
  const { t } = useTranslation('market')
  const saved = useSavedListings().includes(listingId)
  const hidden = useHiddenListings().includes(listingId)
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button variant="ghost" aria-pressed={saved} onClick={() => setSaved(listingId, !saved)}>
        {t(saved ? 'curate.saved' : 'curate.save')}
      </Button>
      <Button
        variant="ghost"
        aria-pressed={hidden}
        onClick={() => setListingHidden(listingId, !hidden)}
      >
        {t(hidden ? 'curate.unhide' : 'curate.hide')}
      </Button>
      <ReportButton target={listingId} name={name} />
    </div>
  )
}

/** 이 크리에이터 숨기기 · 신고: hiding also stops following. */
export function CreatorCurateActions({ creatorId, name }: { creatorId: string; name: string }) {
  const { t } = useTranslation('market')
  const hidden = useHiddenCreators().includes(creatorId)
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        variant="ghost"
        aria-pressed={hidden}
        onClick={() => setCreatorHidden(creatorId, !hidden)}
      >
        {t(hidden ? 'curate.unhideCreator' : 'curate.hideCreator')}
      </Button>
      <ReportButton target={creatorId} name={name} />
    </div>
  )
}
