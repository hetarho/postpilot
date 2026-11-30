import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BLANK_TEXT,
  postParagraphs,
  previewInStructure,
  structureParts,
  type EmptySlot,
} from '@/entities/market-item'
import { BlockList, usePost } from '@/entities/post'
import {
  AnswerStandIn,
  FixedTextStandIn,
  PhotoStandIn,
  PreviewPostCard,
  WriteStandIn,
} from '@/entities/template'
import { Button, LoadingState, Notice, Typography } from '@/shared/ui'

/** An empty place as the template preview draws it: the same stand-ins, so a place the post had
 *  nothing for reads exactly as the structure's own picture does. */
function StandIn({ slot }: { slot: EmptySlot }) {
  switch (slot.kind) {
    case 'photo':
      return <PhotoStandIn count={slot.count} />
    case 'write':
      return <WriteStandIn topic={slot.topic} />
    case 'ask':
      return <AnswerStandIn label={slot.label} topic="" />
    case 'blank':
      return <FixedTextStandIn text={BLANK_TEXT} />
  }
}

/** Guide: 내 글로 미리보기 — one of the owner's own posts laid out in a shared structure, with no
 *  AI and no credits: its photos and paragraphs go into the structure's places in order and the
 *  post renders through the post's own renderer. A place the post had nothing for stays, drawn
 *  as the template preview draws it. Nothing is saved; 가져오기 is the way to keep the structure. */
export function PostInStructure({
  slug,
  body,
  onClose,
}: {
  slug: string
  body: string
  onClose: () => void
}) {
  const { t } = useTranslation(['thumbnails', 'common'])
  const { post, isPending, failure, refetch } = usePost(slug)
  let shown: ReactNode
  if (isPending)
    shown = <LoadingState variant="form" label={t('state.loading', { ns: 'common' })} />
  else if (!post || failure)
    shown = (
      <Notice tone="danger" role="alert">
        <span className="min-w-0">{t('item.postFailed')}</span>
        <Button variant="ghost" onClick={refetch}>
          {t('action.retry', { ns: 'common' })}
        </Button>
      </Notice>
    )
  else {
    const title = post.content?.title || post.title
    const { content, empty } = previewInStructure(structureParts(body), {
      title,
      photos: post.images.map((image) => image.filename),
      paragraphs: postParagraphs(post.content),
    })
    shown = (
      <PreviewPostCard className="max-w-md">
        <BlockList
          content={content}
          images={post.images}
          label={t('item.previewOf', { title })}
          className="mt-0 pb-0"
          renderHeader={() => (
            <header>
              <Typography variant="title" as="h3" className="break-words">
                {title}
              </Typography>
            </header>
          )}
          renderBlock={(_, index, rendered) => {
            const slot = empty[index]
            return slot ? <StandIn slot={slot} /> : rendered
          }}
          renderMissingImage={(_, index) => {
            const slot = empty[index]
            return slot ? <StandIn slot={slot} /> : null
          }}
        />
      </PreviewPostCard>
    )
  }
  return (
    <section aria-label={t('item.previewPost')} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Typography variant="fieldTitle" as="h2">
          {t('item.previewPost')}
        </Typography>
        <Button variant="ghost" onClick={onClose}>
          {t('item.closePreview')}
        </Button>
      </div>
      {shown}
    </section>
  )
}
