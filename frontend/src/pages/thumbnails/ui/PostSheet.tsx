import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { displayTitle, postStatusLabel, usePosts } from '@/entities/post'
import { formatDate } from '@/shared/lib'
import { Button, ChoiceRow, ListGroup, LoadingState, Sheet, Typography } from '@/shared/ui'

/** 연결할 글: one of the owner's posts, whose title and photos the studio loads, or none — a photo
 *  added just for this cover. */
export function PostSheet({
  open,
  selectedSlug,
  onPick,
  onClose,
}: {
  open: boolean
  selectedSlug?: string
  onPick: (slug: string | undefined) => void
  onClose: () => void
}) {
  const { t } = useTranslation(['covers', 'common'])
  const headingId = useId()
  const posts = usePosts()
  return (
    <Sheet
      open={open}
      labelledBy={headingId}
      onClose={onClose}
      header={
        <Typography variant="title" as="h2" id={headingId} className="px-5 pt-5 sm:px-6">
          {t('studio.postSheetTitle')}
        </Typography>
      }
      bodyClassName="px-5 pb-4 sm:px-6"
      footer={
        <div className="px-5 pt-2 pb-5 sm:px-6">
          <Button variant="cta" size="hero" className="w-full" onClick={onClose}>
            {t('studio.done')}
          </Button>
        </div>
      }
    >
      <Typography variant="meta" as="p" className="mb-4">
        {t('studio.postSheetHelp')}
      </Typography>
      {posts.isPending ? (
        <LoadingState variant="table" label={t('state.loading', { ns: 'common' })} />
      ) : (
        <div role="radiogroup" aria-labelledby={headingId}>
          <ListGroup>
            {posts.posts.map((post) => (
              <li key={post.slug}>
                <ChoiceRow
                  mode="radio"
                  checked={post.slug === selectedSlug}
                  name={displayTitle(post)}
                  meta={`${postStatusLabel(post.status)} · ${formatDate(post.updatedAt)}`}
                  onPick={() => onPick(post.slug)}
                />
              </li>
            ))}
            <li>
              <ChoiceRow
                mode="radio"
                checked={!selectedSlug}
                name={t('studio.noPost')}
                meta={t('studio.noPostHelp')}
                onPick={() => onPick(undefined)}
              />
            </li>
          </ListGroup>
        </div>
      )}
    </Sheet>
  )
}
