import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { FileText } from 'lucide-react'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import { ThumbnailImage, useThumbnailTemplates } from '@/entities/thumbnail-template'
import { ListRowIcon, Sheet, Typography, WorkRow, WorkRowList } from '@/shared/ui'

/** Which of the owner's own things to share: their post templates and thumbnail templates, each
 *  opening 공개 전 점검 for its public copy. `entry` is where that check returns to. */
export function SharePickerSheet({
  open,
  onClose,
  entry,
}: {
  open: boolean
  onClose: () => void
  entry: string
}) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const { user } = useSession()
  const { templates } = useTemplates(user?.id ?? '')
  const { templates: thumbnails } = useThumbnailTemplates()
  return (
    <Sheet
      open={open}
      labelledBy={id}
      onClose={onClose}
      header={
        <div className="px-5 pt-5 sm:px-6">
          <Typography variant="title" as="h2" id={id}>
            {t('share.pick.title')}
          </Typography>
          <Typography variant="meta" as="p" className="mt-1">
            {t('share.pick.help')}
          </Typography>
        </div>
      }
      bodyClassName="px-5 pb-5 sm:px-6"
    >
      {templates.length + thumbnails.length === 0 ? (
        <Typography variant="body" className="text-content-secondary">
          {t('share.pick.none')}
        </Typography>
      ) : (
        <div className="flex flex-col gap-5">
          {templates.length > 0 && (
            <WorkRowList label={t('share.pick.templates')}>
              {templates.map((template) => (
                <WorkRow
                  key={template.id}
                  link={(props) => (
                    <Link
                      to="/market/share"
                      search={{ kind: 'structure', id: template.id, entry }}
                      onClick={onClose}
                      {...props}
                    />
                  )}
                  leading={<ListRowIcon icon={FileText} />}
                  title={template.name}
                  meta={t('market.kind.structure')}
                />
              ))}
            </WorkRowList>
          )}
          {thumbnails.length > 0 && (
            <WorkRowList label={t('share.pick.thumbnails')}>
              {thumbnails.map((thumbnail) => (
                <WorkRow
                  key={thumbnail.id}
                  link={(props) => (
                    <Link
                      to="/market/share"
                      search={{ kind: 'thumbnail', id: thumbnail.id, entry }}
                      onClick={onClose}
                      {...props}
                    />
                  )}
                  leading={
                    <span className="block w-10">
                      <ThumbnailImage src={thumbnail.examples[0]?.after} alt="" />
                    </span>
                  }
                  title={thumbnail.name}
                  meta={t('market.kind.thumbnail')}
                />
              ))}
            </WorkRowList>
          )}
        </div>
      )}
    </Sheet>
  )
}
