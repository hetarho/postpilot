import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { CoverArt, isSet, type CoverFrame } from '@/entities/cover'
import { Button, ChoiceRow, ListGroup, Sheet, Typography, buttonStyles } from '@/shared/ui'

const ALL = ['color', 'ornament', 'layout'] as const

/** The frames the studio can start from, each by its first reference design. */
export function FrameSheet({
  open,
  frames,
  selectedId,
  onPick,
  onClose,
}: {
  open: boolean
  frames: readonly CoverFrame[]
  selectedId?: string
  onPick: (frame: CoverFrame) => void
  onClose: () => void
}) {
  const { t } = useTranslation('covers')
  const headingId = useId()
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('studio.frameSheetTitle')}
        </Typography>
      }
      bodyClassName="px-5 pb-4 sm:px-6"
      footer={
        <div className="flex gap-2 px-5 pt-2 pb-5 sm:px-6">
          <Link
            to="/market"
            className={buttonStyles({ variant: 'secondary', className: 'min-w-0 flex-1' })}
          >
            {t('studio.findInMarket')}
          </Link>
          <Button variant="cta" className="min-w-0 flex-1" onClick={onClose}>
            {t('studio.done')}
          </Button>
        </div>
      }
    >
      <Typography variant="meta" as="p" className="mb-4">
        {t('studio.frameSheetHelp')}
      </Typography>
      <div role="radiogroup" aria-labelledby={headingId}>
        <ListGroup>
          {frames.map((frame) => (
            <li key={frame.id} className="flex items-center gap-3 pl-4">
              <span className="w-12 shrink-0">
                <CoverArt
                  look={frame.look}
                  variant={frame.references[0]?.variant ?? 0}
                  ratio="1:1"
                  follow={ALL}
                  label={t('frame.referenceLabel', { name: frame.name, index: 1 })}
                  className="rounded-md shadow-none"
                />
              </span>
              <ChoiceRow
                mode="radio"
                checked={frame.id === selectedId}
                name={frame.name}
                meta={[
                  frame.source.kind === 'own'
                    ? t('frame.own')
                    : t('frame.received', {
                        creator: frame.source.creatorName,
                        version: frame.source.version,
                      }),
                  isSet(frame) ? t('frame.set') : '',
                  frame.savedDecor ? t('frame.savedDecor') : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPick={() => onPick(frame)}
                className="min-w-0 flex-1 pl-0"
              />
            </li>
          ))}
        </ListGroup>
      </div>
    </Sheet>
  )
}
