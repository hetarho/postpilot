import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Download } from 'lucide-react'
import { composeCover, updatePostCover, type CoverArt, type PostCover } from '@/entities/cover'
import { copyImage } from '@/shared/lib'
import { Button, Typography } from '@/shared/ui'

type Outcome = 'saved' | 'copied' | 'failed' | 'copyUnsupported'

/** 이미지 저장 and 이미지 복사 for a finished cover: the picture, the app's letters and the 'AI로
 *  만든 그림' mark composed into one PNG on this device. 복사 hands that PNG to the shared image
 *  copy (`copyImage`), the one the export panel copies a post's photos with.
 *
 *  Saving is NOT setting the post's 대표 이미지 on Naver: the line under the buttons says what
 *  happened — saved to the device — and never claims the other. */
export function SaveCoverActions({
  cover,
  art = cover.art,
  title,
  className,
}: {
  cover: PostCover
  /** The drawing to save, when it is not the cover's own (its vertical copy). */
  art?: CoverArt
  title: string
  className?: string
}) {
  const { t } = useTranslation('covers')
  const [outcome, setOutcome] = useState<Outcome>()
  const [busy, setBusy] = useState<'save' | 'copy'>()
  const vertical = art.ratio === '9:16'
  const compose = () =>
    composeCover(art, cover.text, { spot: cover.badgeSpot, label: t('cover.aiBadge') })

  const save = async () => {
    setBusy('save')
    try {
      const blob = await compose()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${t('draw.save.fileName', { title: title.trim() || cover.slug })}${art.ratio === '9:16' ? ' 9x16' : ''}.png`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      updatePostCover(cover.slug, (current) => ({ ...current, savedAt: new Date().toISOString() }))
      setOutcome('saved')
    } catch {
      setOutcome('failed')
    } finally {
      setBusy(undefined)
    }
  }

  const copy = async () => {
    setBusy('copy')
    try {
      const url = URL.createObjectURL(await compose())
      const image = new Image()
      image.src = url
      await image.decode()
      const result = await copyImage(image)
      URL.revokeObjectURL(url)
      setOutcome(
        result.kind === 'copied'
          ? 'copied'
          : result.kind === 'unsupported'
            ? 'copyUnsupported'
            : 'failed',
      )
    } catch {
      setOutcome('failed')
    } finally {
      setBusy(undefined)
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" pending={busy === 'save'} onClick={() => void save()}>
          <Download aria-hidden="true" className="size-4" />
          {t(vertical ? 'draw.save.imageVertical' : 'draw.save.image')}
        </Button>
        <Button variant="ghost" pending={busy === 'copy'} onClick={() => void copy()}>
          <Copy aria-hidden="true" className="size-4" />
          {t(vertical ? 'draw.save.copyVertical' : 'draw.save.copy')}
        </Button>
      </div>
      <Typography
        variant="meta"
        as="p"
        role="status"
        className={outcome === 'failed' ? 'text-field-error mt-2' : 'mt-2'}
      >
        {outcome ? t(`draw.save.${outcome}`) : ''}
      </Typography>
    </div>
  )
}
