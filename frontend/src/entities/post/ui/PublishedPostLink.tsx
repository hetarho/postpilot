import { useTranslation } from 'react-i18next'
import { ExternalLink } from 'lucide-react'
import { buttonStyles } from '@/shared/ui'

/** The published post's address, opened in a new tab (POST-64, POST-130). One anchor for the 글
 *  list row and ⑤'s 발행 URL field: both name the stored address, never unsaved text. */
export function PublishedPostLink({ url, className }: { url: string; className?: string }) {
  const { t } = useTranslation('posts')
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={buttonStyles({
        variant: 'ghost',
        className: ['gap-1 px-3', className].filter(Boolean).join(' '),
      })}
    >
      {t('publishedLink')}
      <ExternalLink aria-hidden="true" className="size-4" />
    </a>
  )
}
