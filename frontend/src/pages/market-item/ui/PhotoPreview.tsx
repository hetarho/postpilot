import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { SharedThumbnail } from '@/entities/market-item'
import { isPublished, usePost, type PostDraft } from '@/entities/post'
import { overlayText, photoKeyOf } from '@/entities/thumbnail-template'
import { StageModelRow, useThumbnailModelSource } from '@/features/configure-model-pair'
import { ThumbnailRun } from '@/features/make-thumbnail'
import { PhotoAttachments, useUploadPhotos } from '@/features/upload-photos'
import { Button, FieldLabel, LoadingState, Notice, Textarea, Typography } from '@/shared/ui'

/** Guide: 내 사진으로 미리보기 — a market listing's thumbnail template tried on one of the owner's
 *  own photos: the photos of the post they picked, through the editor's own photo slot (which
 *  also takes a new one into that post), the words the template asks for, and the shared run of
 *  the image AI — the credit approval, the photo while it works, then the result beside the
 *  photo, before → after. Nothing is kept; 가져오기 is the way to keep the template. */
export function PhotoPreview({
  slug,
  listingId,
  name,
  thumbnail,
  onClose,
}: {
  slug: string
  /** The listing the run takes its request and word choice from (MARKET-8). */
  listingId: string
  /** The listing's name, describing the result. */
  name: string
  thumbnail: SharedThumbnail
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
  else
    shown = (
      <PhotoTry
        key={post.slug}
        post={post}
        listingId={listingId}
        name={name}
        thumbnail={thumbnail}
      />
    )
  return (
    <section aria-label={t('item.previewPhoto')} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Typography variant="fieldTitle" as="h2">
          {t('item.previewPhoto')}
        </Typography>
        <Button variant="ghost" onClick={onClose}>
          {t('item.closePreview')}
        </Button>
      </div>
      {shown}
    </section>
  )
}

function PhotoTry({
  post,
  listingId,
  name,
  thumbnail,
}: {
  post: PostDraft
  listingId: string
  name: string
  thumbnail: SharedThumbnail
}) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const modelSource = useThumbnailModelSource()
  const title = post.content?.title || post.title
  const [photoId, setPhotoId] = useState(post.images[0]?.id ?? '')
  const [words, setWords] = useState(
    thumbnail.text === 'title' ? title : (thumbnail.examples[0]?.text ?? ''),
  )
  const [result, setResult] = useState<{ image: string }>()
  const upload = useUploadPhotos({
    slug: post.slug,
    taken: [...post.images, ...post.videos].map((attachment) => attachment.filename),
    held: { photos: post.images.length, videos: post.videos.length },
    ensureSlug: async () => post.slug,
  })
  const photo = post.images.find((image) => image.id === photoId)
  const text = overlayText(thumbnail.text, { title: words, custom: words })
  const blocked = !photo
    ? t('item.needPhoto')
    : thumbnail.text !== 'none' && !text
      ? t('item.needText')
      : undefined
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Typography variant="label" as="p" className="break-words">
          {title}
        </Typography>
        <PhotoAttachments
          images={post.images}
          upload={upload}
          photosOnly
          readOnly={isPublished(post)}
          failures={[upload.createFailure]}
          onDelete={() => undefined}
          selection={{
            selectedId: photoId,
            onSelect: (image) => {
              setPhotoId(image.id)
              setResult(undefined)
            },
          }}
        />
      </div>
      {thumbnail.text !== 'none' && (
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor={`${id}-words`}>{t('item.text')}</FieldLabel>
          <Textarea
            id={`${id}-words`}
            value={words}
            rows={2}
            onChange={(event) => setWords(event.target.value)}
          />
        </div>
      )}
      <ThumbnailRun
        request={thumbnail.request}
        listingId={listingId}
        runPhoto={photo && { kind: 'post', imageId: photo.id, postSlug: post.slug }}
        photo={photo && { key: photoKeyOf(photo.viewUrl), url: photo.viewUrl }}
        choice={thumbnail.text}
        text={text}
        result={result}
        onResult={(run) => setResult({ image: run.image })}
        makeLabel={t('item.make')}
        resultAlt={t('template.after', { name })}
        blocked={blocked}
        beforeAfter={{ name }}
        modelRow={<StageModelRow source={modelSource} />}
      />
    </div>
  )
}
