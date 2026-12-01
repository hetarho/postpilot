import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Download } from 'lucide-react'
import {
  blankCount,
  structureParts,
  useImportListing,
  type ImportedListing,
  type MarketItem,
} from '@/entities/market-item'
import {
  Button,
  FieldLabel,
  Notice,
  TextField,
  Typography,
  buttonStyles,
  cardStyles,
} from '@/shared/ui'

/** Guide: 마켓's one action on an item — take a copy. The copy is the owner's own from that moment,
 *  never linked back. A structure lands in 내 템플릿; its blank places come first, to fill with
 *  the owner's own words or leave empty, an empty one staying out of every post; a thumbnail
 *  template lands in 썸네일 as a private copy — its request, its text choice and its
 *  examples — to use and edit as the owner's own. */
export function ImportMarketItem({ item, ownerId }: { item: MarketItem; ownerId: string }) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const importing = useImportListing(ownerId)
  const count = item.kind === 'structure' ? blankCount(structureParts(item.body ?? '')) : 0
  const [texts, setTexts] = useState<string[]>(() => Array.from({ length: count }, () => ''))
  const [imported, setImported] = useState<ImportedListing>()
  const [failed, setFailed] = useState(false)

  const take = async () => {
    setFailed(false)
    try {
      setImported(await importing.take(item.id, texts))
    } catch {
      setFailed(true)
    }
  }

  if (imported)
    return (
      <div className="flex flex-col gap-3">
        <Notice tone="success" role="status">
          {t(
            imported.kind === 'thumbnail'
              ? 'importItem.importedThumbnail'
              : 'importItem.importedStructure',
            { name: imported.name },
          )}
        </Notice>
        <div className="flex flex-wrap gap-2">
          {imported.kind === 'thumbnail' ? (
            <Link
              to="/thumbnails/$templateId"
              params={{ templateId: imported.itemId }}
              className={buttonStyles({ variant: 'secondary' })}
            >
              {t('importItem.openThumbnail')}
            </Link>
          ) : (
            <>
              <Link
                to="/templates/$templateId"
                params={{ templateId: imported.itemId }}
                className={buttonStyles({ variant: 'secondary' })}
              >
                {t('importItem.openTemplate')}
              </Link>
              <Link
                to="/posts/new"
                search={{ template: imported.itemId }}
                className={buttonStyles({ variant: 'ghost' })}
              >
                {t('importItem.write')}
              </Link>
            </>
          )}
        </div>
      </div>
    )
  return (
    <div className="flex flex-col gap-4">
      {count > 0 && (
        <section aria-labelledby={`${id}-title`} className={cardStyles({ className: 'shadow-sm' })}>
          <Typography variant="fieldTitle" as="h2" id={`${id}-title`}>
            {t('importItem.blanksTitle', { count })}
          </Typography>
          <Typography variant="meta" as="p" className="mt-1">
            {t('importItem.blanksHelp')}
          </Typography>
          <div className="mt-4 flex flex-col gap-3">
            {texts.map((text, index) => (
              <div key={index} className="flex flex-col gap-1.5">
                <FieldLabel htmlFor={`${id}-blank-${index}`}>
                  {t('importItem.blankLabel', { number: index + 1 })}
                </FieldLabel>
                <TextField
                  id={`${id}-blank-${index}`}
                  value={text}
                  placeholder={t('importItem.blankPlaceholder')}
                  onChange={(event) =>
                    setTexts(texts.map((each, at) => (at === index ? event.target.value : each)))
                  }
                />
              </div>
            ))}
          </div>
        </section>
      )}
      {failed && (
        <Notice tone="danger" role="alert">
          {t('importItem.failed')}
        </Notice>
      )}
      <Button
        variant="cta"
        size="hero"
        className="w-full"
        pending={importing.isPending}
        onClick={() => void take()}
      >
        <Download aria-hidden="true" className="size-5" />
        {item.kind === 'thumbnail' ? t('importItem.thumbnail') : t('importItem.structure')}
      </Button>
    </div>
  )
}
