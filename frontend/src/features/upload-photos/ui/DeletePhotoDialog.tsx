import { useTranslation } from 'react-i18next'
import type { AppFailure } from '@/shared/api'
import { AppFailureMessage, Dialog, Notice } from '@/shared/ui'

/** The one confirm before a photo or clip leaves the slot — the strip's tiles and the single kept
 *  photo alike. Deleting takes the object with it (POST-39) and the converted copy is already
 *  gone, so there is nothing to undo: THEME-29 confirms exactly this through the sheet. It also
 *  holds the failure, beside 취소 and the retry the confirm itself is. */
export function DeletePhotoDialog({
  filename,
  deleting,
  failed,
  failure,
  onConfirm,
  onClose,
}: {
  filename: string
  deleting: boolean
  failed: boolean
  failure?: AppFailure
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation(['posts', 'common'])
  return (
    <Dialog
      open
      title={t('upload.deleteTitle', { ns: 'posts' })}
      confirmLabel={t('action.delete', { ns: 'common' })}
      pending={deleting}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      {/* The filename comes from the server, so it breaks inside the sheet rather than widening
          it (THEME-21). */}
      {t('upload.deleteDescription', { ns: 'posts', filename })}
      {failed && (
        <Notice tone="danger" role="alert" className="mt-3">
          {failure ? (
            <div className="grid gap-1">
              <span>{t('upload.deleteFailed', { ns: 'posts' })}</span>
              <AppFailureMessage failure={failure} />
            </div>
          ) : (
            t('upload.deleteFailed', { ns: 'posts' })
          )}
        </Notice>
      )}
    </Dialog>
  )
}
