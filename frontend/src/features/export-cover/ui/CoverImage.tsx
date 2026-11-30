import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Copy, Download } from 'lucide-react'
import { CollagePreview, renderCollage, type CollageArtwork } from '@/entities/collage'
import { COPY_FEEDBACK_MS } from '@/shared/config'
import { copyImage, type CopyImageResult } from '@/shared/lib'
import { Badge, Button, Checkbox, Typography, buttonStyles } from '@/shared/ui'

type Feedback = { kind: 'saved' } | CopyImageResult

/** The cover as the one image it is saved and copied as: drawn once into a PNG, shown as that
 *  PNG, and copied from its own painted pixels (`copyImage`), so the copy does not wait on an
 *  encode that would spend the press. It is never put into the body on its own; Naver's 대표
 *  이미지 is set there by the owner, and whether they did is their own tick — a different fact
 *  from having saved it here. */
export function CoverImage({
  artwork,
  fileName,
  naverSet,
  onNaverSetChange,
}: {
  artwork: CollageArtwork
  fileName: string
  naverSet: boolean
  onNaverSetChange: (set: boolean) => void
}) {
  const { t } = useTranslation('covers')
  const imageRef = useRef<HTMLImageElement>(null)
  const [url, setUrl] = useState<string>()
  const [saved, setSaved] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>()
  const feedbackTimer = useRef<number | undefined>(undefined)
  const naverId = useId()
  const key = JSON.stringify(artwork)
  useEffect(() => {
    let current: string | undefined
    let live = true
    void renderCollage(JSON.parse(key) as CollageArtwork)
      .then((blob) => {
        if (!live) return
        current = URL.createObjectURL(blob)
        setUrl(current)
      })
      .catch(() => undefined)
    return () => {
      live = false
      if (current) URL.revokeObjectURL(current)
    }
  }, [key])
  useEffect(() => () => window.clearTimeout(feedbackTimer.current), [])
  const say = (next: Feedback) => {
    setFeedback(next)
    window.clearTimeout(feedbackTimer.current)
    if (next.kind === 'copied' || next.kind === 'saved')
      feedbackTimer.current = window.setTimeout(() => setFeedback(undefined), COPY_FEEDBACK_MS * 2)
  }
  return (
    <div className="flex flex-col gap-3">
      {url ? (
        <img
          ref={imageRef}
          src={url}
          alt={t('cover.imageAlt', { title: artwork.title })}
          className="block h-auto w-full rounded-lg shadow-sm"
        />
      ) : (
        <CollagePreview
          structure={artwork.structure}
          photos={artwork.photos}
          title={artwork.title}
          decor={artwork.decor}
          label={t('cover.imageAlt', { title: artwork.title })}
          className="loading-skeleton"
        />
      )}
      <div className="flex flex-wrap gap-2">
        <a
          href={url}
          download={fileName}
          aria-disabled={!url}
          onClick={(event) => {
            if (!url) {
              event.preventDefault()
              return
            }
            setSaved(true)
            say({ kind: 'saved' })
          }}
          className={buttonStyles({ variant: 'secondary' })}
        >
          <Download aria-hidden="true" className="size-4" />
          {t('cover.save')}
        </a>
        <Button
          variant="secondary"
          disabled={!url}
          onClick={() => {
            const image = imageRef.current
            if (!image) return
            void copyImage(image).then(say)
          }}
        >
          <Copy aria-hidden="true" className="size-4" />
          {t('cover.copy')}
        </Button>
      </div>
      <Typography variant="body" as="p" role="status" className="min-h-6">
        {feedback ? t(`cover.feedback.${feedback.kind}`) : ''}
      </Typography>
      <Typography variant="meta" as="p">
        {t('cover.notInBody')}
      </Typography>
      <div className="flex flex-wrap items-center gap-2">
        {saved && (
          <Badge tone="neutral">
            <Check aria-hidden="true" className="size-3.5" />
            {t('cover.savedBadge')}
          </Badge>
        )}
        {naverSet && <Badge tone="success">{t('cover.naverBadge')}</Badge>}
      </div>
      <label htmlFor={naverId} className="flex min-h-11 items-center gap-3">
        <Checkbox
          id={naverId}
          checked={naverSet}
          onChange={(event) => onNaverSetChange(event.target.checked)}
        />
        <Typography variant="body" as="span">
          {t('cover.naverSet')}
        </Typography>
      </label>
    </div>
  )
}
