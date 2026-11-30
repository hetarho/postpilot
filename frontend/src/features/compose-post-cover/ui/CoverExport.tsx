import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import { Copy, Download } from 'lucide-react'
import {
  CoverImage,
  coverActions,
  coverText,
  renderCover,
  usePostCover,
  useThumbnailStyles,
  type CoverPhoto,
} from '@/entities/thumbnail'
import { copyImage } from '@/shared/lib'
import { Badge, Button, Checkbox, Typography, cardStyles, typographyStyles } from '@/shared/ui'

/** ⑤ 완성's 대표 이미지: the confirmed picture drawn into the very PNG that is saved or copied, the
 *  two ways to hand it over, and — apart from them — the owner's own word that Naver has it as the
 *  cover. Saving and copying never claim that; only the owner knows. */
export function CoverExport({
  slug,
  title,
  photos,
  firstPhoto,
  templateId,
  onGoRefine,
}: {
  slug: string
  title: string
  photos: readonly CoverPhoto[]
  firstPhoto: string
  templateId?: string
  onGoRefine: () => void
}) {
  const { t } = useTranslation('market')
  const ownerId = useSession().user?.id ?? ''
  const headingId = useId()
  const { ready } = useThumbnailStyles(ownerId)
  const cover = usePostCover(ownerId, slug, { firstPhoto, templateId })
  const actions = coverActions(ownerId, cover)
  const confirmed = cover.confirmed
  const style = confirmed ? ready.find((each) => each.id === confirmed.styleId) : undefined
  const photo = confirmed ? photos.find((each) => each.filename === confirmed.photo) : undefined
  const text = confirmed ? coverText(confirmed, style, title) : ''
  const [file, setFile] = useState<{ key: string; url: string } | 'failed'>()
  const [status, setStatus] = useState('')
  const imageRef = useRef<HTMLImageElement>(null)
  // The file is drawn once per picture: the same numbers the preview used, into a PNG whose pixels
  // are on screen before any press — so a copy reads painted pixels, as `copyImage` requires.
  const key = JSON.stringify([confirmed, style, photo?.viewUrl, text])
  useEffect(() => {
    if (!confirmed || !style || !photo) return
    let live = true
    let url = ''
    renderCover({ photo, draft: confirmed, style, text })
      .then((blob) => {
        url = URL.createObjectURL(blob)
        if (live) setFile({ key, url })
        else URL.revokeObjectURL(url)
      })
      .catch(() => live && setFile('failed'))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
    // `key` stands for everything the picture is drawn from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const current = file && file !== 'failed' && file.key === key ? file : undefined

  return (
    <section aria-labelledby={headingId} className={cardStyles({ className: 'mt-8' })}>
      <div className="flex flex-wrap items-center gap-2">
        <Typography variant="fieldTitle" as="h2" id={headingId}>
          {t('cover.title')}
        </Typography>
        {cover.saved && <Badge tone="neutral">{t('cover.export.saved')}</Badge>}
        {cover.setOnNaver && <Badge tone="done">{t('cover.export.setOnNaverBadge')}</Badge>}
      </div>
      {!confirmed || !style ? (
        <>
          <Typography variant="body" as="p" className="text-content-secondary mt-2">
            {t('cover.export.none')}
          </Typography>
          <Button variant="secondary" className="mt-4" onClick={onGoRefine}>
            {t('cover.export.goRefine')}
          </Button>
        </>
      ) : (
        <>
          <Typography variant="body" as="p" className="text-content-secondary mt-2">
            {t('cover.export.lead')}
          </Typography>
          <div className="mt-4 max-w-xs">
            {current ? (
              <img
                ref={imageRef}
                src={current.url}
                alt={text ? t('cover.previewLabel', { text }) : t('cover.previewNoText')}
                className="w-full rounded-lg shadow-sm"
              />
            ) : (
              <CoverImage photo={photo} draft={confirmed} style={style} text={text} />
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={!current}
              onClick={() => {
                if (!current) return
                const link = document.createElement('a')
                link.href = current.url
                link.download = t('cover.export.fileName', { slug })
                link.click()
                actions.markSaved()
                setStatus(t('cover.export.savedNow'))
              }}
            >
              <Download aria-hidden="true" className="size-4" />
              {t('cover.export.save')}
            </Button>
            <Button
              variant="secondary"
              disabled={!current}
              onClick={async () => {
                if (!imageRef.current) return
                const result = await copyImage(imageRef.current)
                setStatus(
                  result.kind === 'copied'
                    ? t('cover.export.copied')
                    : t('cover.export.copyFailed'),
                )
              }}
            >
              <Copy aria-hidden="true" className="size-4" />
              {t('cover.export.copy')}
            </Button>
            <Button variant="ghost" onClick={onGoRefine}>
              {t('cover.export.change')}
            </Button>
          </div>
          <Typography variant="meta" as="p" role="status" className="mt-2 min-h-4">
            {file === 'failed'
              ? t('cover.export.renderFailed')
              : !current
                ? t('cover.export.rendering')
                : status}
          </Typography>
          {/* Its own fact, under its own control: never inferred from a save or a copy. */}
          <label className="border-divider mt-4 flex min-h-11 items-start gap-3 border-t pt-4">
            <Checkbox
              className="mt-0.5"
              checked={cover.setOnNaver}
              onChange={(event) => actions.setOnNaver(event.target.checked)}
            />
            <span className="flex flex-col gap-1">
              <span className={typographyStyles({ variant: 'body' })}>
                {t('cover.export.setOnNaver')}
              </span>
              <span className={typographyStyles({ variant: 'meta' })}>
                {t('cover.export.setOnNaverHelp')}
              </span>
            </span>
          </label>
        </>
      )}
    </section>
  )
}
