import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { coverPng, coverScene, downloadBlob, type CoverSceneInput } from '@/entities/cover'
import { copyImage, type CopyImageResult } from '@/shared/lib'
import { Button, Typography } from '@/shared/ui'

type Art = Omit<CoverSceneInput, 'idPrefix'>

/** The cover as a file: 이미지 저장 hands the PNG to the browser's download, and 이미지 복사 puts the
 *  same pixels on the clipboard through the app's one image copy (`copyImage`). The file is drawn
 *  ahead, so a copy spends the press on the clipboard rather than on drawing. */
export function CoverFileActions({
  art,
  filename,
  copy = false,
  onSaved,
  saveVariant = 'secondary',
  className,
}: {
  art: Art
  filename: string
  copy?: boolean
  onSaved?: () => void
  saveVariant?: 'secondary' | 'cta'
  className?: string
}) {
  const { t } = useTranslation('covers')
  const image = useRef<HTMLImageElement>(null)
  const [file, setFile] = useState<{ blob: Blob; url: string; key: string } | null>(null)
  const [failedKey, setFailedKey] = useState('')
  const [message, setMessage] = useState('')
  const { look, variant, ratio, follow, title, photoHref, logo } = art
  const key = JSON.stringify([look, variant, ratio, follow, title, photoHref, logo])
  useEffect(() => {
    if (!photoHref) return
    let current: string | undefined
    let stopped = false
    const parsed = JSON.parse(key) as [
      Art['look'],
      number,
      Art['ratio'],
      Art['follow'],
      string,
      string,
      string,
    ]
    coverPng(
      coverScene({
        look: parsed[0],
        variant: parsed[1],
        ratio: parsed[2],
        follow: parsed[3],
        title: parsed[4] ?? undefined,
        photoHref: parsed[5],
        logo: parsed[6] ?? undefined,
        idPrefix: 'file',
      }),
    )
      .then((blob) => {
        if (stopped) return
        current = URL.createObjectURL(blob)
        setFile({ blob, url: current, key })
      })
      .catch(() => {
        if (!stopped) setFailedKey(key)
      })
    return () => {
      stopped = true
      if (current) URL.revokeObjectURL(current)
    }
  }, [key, photoHref])
  const ready = !!file && file.key === key && !!photoHref
  const failed = failedKey === key
  const copyMessage = (result: CopyImageResult) =>
    result.kind === 'copied'
      ? t('file.copied')
      : result.kind === 'unsupported'
        ? t('file.copyUnsupported')
        : result.kind === 'refused'
          ? t('file.copyRefused')
          : t('file.copyUnreadable')
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={saveVariant}
          disabled={!ready}
          onClick={() => {
            if (!file) return
            downloadBlob(file.blob, filename)
            setMessage(t('file.saved'))
            onSaved?.()
          }}
        >
          {t('file.save')}
        </Button>
        {copy && (
          <Button
            variant="secondary"
            disabled={!ready}
            onClick={() => {
              if (!image.current) return
              void copyImage(image.current).then((result) => setMessage(copyMessage(result)))
            }}
          >
            {t('file.copy')}
          </Button>
        )}
      </div>
      {file && <img ref={image} src={file.url} alt="" aria-hidden="true" className="hidden" />}
      <Typography variant="meta" as="p" role="status" className="mt-2 empty:hidden">
        {failed ? t('file.failed') : !ready && photoHref ? t('file.preparing') : message}
      </Typography>
    </div>
  )
}
