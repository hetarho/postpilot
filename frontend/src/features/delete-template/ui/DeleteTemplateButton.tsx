import { useEffect, useRef, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { detachWarning, useDeleteTemplate, type Template } from '@/entities/template'
import { Button, ConfirmedAction, FieldMessage } from '@/shared/ui'

/** Deletes a template after the sheet says exactly how many posts lose their assignment. The
 *  count comes from the server's projection, so the sentence and the write agree. */
export function DeleteTemplateButton({
  ownerId,
  template,
  buttonRef,
  onDeleted,
  openSignal,
}: {
  ownerId: string
  template: Pick<Template, 'id' | 'name' | 'postCount'>
  buttonRef?: Ref<HTMLButtonElement>
  /** Success only. The invalidated directory may not have removed this row yet. */
  onDeleted?: () => void
  /** Asked from elsewhere, a row of the screen's ⋯ menu, instead of its own button: every change
   *  of the number raises the confirmation once, and no button is drawn. */
  openSignal?: number
}) {
  const { t } = useTranslation(['templates', 'common'])
  const remove = useDeleteTemplate(ownerId)

  return (
    <ConfirmedAction
      trigger={(open) =>
        openSignal !== undefined ? (
          <OpenOnSignal signal={openSignal} open={open} />
        ) : (
          <Button
            ref={buttonRef}
            variant="danger"
            disabled={remove.isPending}
            onClick={open}
            aria-label={t('delete.aria', { ns: 'templates', name: template.name })}
          >
            {t('action.delete', { ns: 'common' })}
          </Button>
        )
      }
      failed={remove.isError}
      failure={<FieldMessage className="w-full">{remove.errorMessage}</FieldMessage>}
      title={t('delete.title', { ns: 'templates' })}
      confirmLabel={t('action.delete', { ns: 'common' })}
      pending={remove.isPending}
      run={() => remove.remove(template.id)}
      onDone={onDeleted}
    >
      {t('delete.description', {
        ns: 'templates',
        name: template.name,
        detach: detachWarning(template.postCount),
      })}
    </ConfirmedAction>
  )
}

/** Raises the confirmation each time the signal changes, never on the first paint. */
function OpenOnSignal({ signal, open }: { signal: number; open: () => void }) {
  const seen = useRef(signal)
  useEffect(() => {
    if (seen.current === signal) return
    seen.current = signal
    open()
  }, [signal, open])
  return null
}
