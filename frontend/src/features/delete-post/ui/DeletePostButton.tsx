import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { displayTitle, useDeletePost, type PostDraft } from '@/entities/post'
import { Button, ConfirmedAction, FieldMessage } from '@/shared/ui'

/** Deletes the post the editor is showing. The server delete is hard — no trash, no restore —
 *  so the confirmation sheet is the whole protection and has to say what it destroys.
 *
 *  The trigger says 글 삭제하기 in words. It rides the editor's top row beside the status badge,
 *  and a bare `X` there read as "close the editor" rather than "destroy this post" (owner
 *  decision, 2026-09-02) — an icon alone is a guess, and this is the one control in the product
 *  whose guess cannot be undone. The visible label is therefore also its accessible name: an
 *  `aria-label` naming the post would no longer contain the visible text (WCAG 2.5.3), and the
 *  editor shows exactly one post, which the confirmation names again anyway. */
export function DeletePostButton({
  post,
  onDeleted,
  returnTo,
  openSignal,
}: {
  post: Pick<PostDraft, 'slug' | 'title'>
  /** Asked from elsewhere — a row of the editor's ⋯ menu — instead of its own button: every change
   *  of the number raises the confirmation once, and no button is drawn. */
  openSignal?: number
  /** Run after the server confirms the delete and BEFORE the navigation unmounts this. The
   *  autosave queues are what has to be stopped here, and they belong to sibling feature
   *  slices this one may not import (ARCH-13), so the page supplies the call. */
  onDeleted?: () => void
  returnTo?: { href: string; scrollY: number }
}) {
  const { t } = useTranslation(['posts', 'common'])
  const navigate = useNavigate()
  const remove = useDeletePost()
  const title = displayTitle(post)

  const done = async () => {
    // Only the DELETE counts as a refusal: a navigation that fails afterwards must not be
    // reported as one, because by then the post really is gone.
    onDeleted?.()
    if (returnTo) {
      await navigate({ href: returnTo.href })
      window.requestAnimationFrame(() => window.scrollTo(0, returnTo.scrollY))
    } else await navigate({ to: '/posts' })
  }

  return (
    <ConfirmedAction
      trigger={(open) =>
        openSignal !== undefined ? (
          <OpenOnSignal signal={openSignal} open={open} />
        ) : (
          <>
            {/* The glyph carries it on a phone, where the row also holds the step bar, as in the clip
          workspace; the word comes back from `sm:`. The name is the word at every width. */}
            <Button
              variant="danger"
              aria-label={t('editor.delete.trigger', { ns: 'posts' })}
              disabled={remove.isPending}
              onClick={open}
            >
              <Trash2 aria-hidden="true" className="size-5" />
              <span className="hidden sm:inline">
                {t('editor.delete.trigger', { ns: 'posts' })}
              </span>
            </Button>
          </>
        )
      }
      failed={remove.isError}
      failure={
        /* `w-full` inside the wrapping top row, so a refusal takes its own line under the trigger
          instead of squeezing the row it was pressed from (THEME-24 — feedback
          renders where the user is looking). */
        <FieldMessage className="w-full">
          {remove.failure?.reason === 'POST_BUSY'
            ? t('editor.delete.busy', { ns: 'posts' })
            : remove.errorMessage}
        </FieldMessage>
      }
      title={t('editor.delete.title', { ns: 'posts' })}
      confirmLabel={t('action.delete', { ns: 'common' })}
      pending={remove.isPending}
      run={() => remove.remove(post.slug)}
      onDone={done}
    >
      {t('editor.delete.description', {
        ns: 'posts',
        title,
        interpolation: { escapeValue: false },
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
