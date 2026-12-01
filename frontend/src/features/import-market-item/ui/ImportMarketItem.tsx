import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { Download } from 'lucide-react'
import { blankCount, marketStore, structureParts, type MarketItem } from '@/entities/market-item'
import { useCreateTemplate, useUpdateTemplate } from '@/entities/template'
import { useSaveThumbnailTemplate } from '@/entities/thumbnail-template'
import {
  Button,
  FieldLabel,
  Notice,
  TextField,
  Typography,
  buttonStyles,
  cardStyles,
} from '@/shared/ui'
import { fillBlanks } from '../lib/blanks'

type Imported = { kind: 'structure'; id: string } | { kind: 'thumbnail'; id: string }

/** Guide: 마켓's one action on an item — take a copy. The copy is the owner's own from that moment,
 *  never linked back. A structure lands in 내 템플릿 with its blank places left out, and the screen
 *  offers, once, to fill them with the owner's own words (blank ones stay out of every post); a
 *  thumbnail template lands in 썸네일 as a private copy — its request, its text choice and its
 *  examples — to use and edit as the owner's own. */
export function ImportMarketItem({ item, ownerId }: { item: MarketItem; ownerId: string }) {
  const { t } = useTranslation('thumbnails')
  const create = useCreateTemplate(ownerId)
  const saveThumbnail = useSaveThumbnailTemplate()
  const [imported, setImported] = useState<Imported>()
  const [failed, setFailed] = useState(false)

  const take = async () => {
    setFailed(false)
    if (item.kind === 'thumbnail') {
      // The copy carries the request and the word choice; the listing's examples are not the
      // importer's own runs, so the copy starts with none (THUMB-13).
      try {
        const saved = await saveThumbnail.save(undefined, {
          name: item.name,
          request: item.thumbnail?.request ?? '',
          text: item.thumbnail?.text ?? 'title',
          customWords: '',
        })
        marketStore.recordImport(item.id)
        setImported({ kind: 'thumbnail', id: saved.id })
      } catch {
        setFailed(true)
      }
      return
    }
    try {
      const response = await create.create({
        name: item.name,
        description: '',
        titleArea: item.titleArea ?? '',
        body: fillBlanks(item.body ?? '', []),
        targetLength: item.targetLength,
        tagCount: item.tagCount,
      })
      const id = response.template?.id
      if (!id) throw new Error('no template id')
      marketStore.recordImport(item.id)
      setImported({ kind: 'structure', id })
    } catch {
      setFailed(true)
    }
  }

  if (imported?.kind === 'thumbnail')
    return (
      <div className="flex flex-col gap-3">
        <Notice tone="success" role="status">
          {t('importItem.importedThumbnail', { name: item.name })}
        </Notice>
        <Link
          to="/thumbnails/$templateId"
          params={{ templateId: imported.id }}
          className={buttonStyles({ variant: 'secondary', className: 'self-start' })}
        >
          {t('importItem.openThumbnail')}
        </Link>
      </div>
    )
  if (imported?.kind === 'structure')
    return <FillBlanks item={item} ownerId={ownerId} templateId={imported.id} />
  return (
    <div className="flex flex-col gap-2">
      {failed && (
        <Notice tone="danger" role="alert">
          {t('importItem.failed')}
        </Notice>
      )}
      <Button
        variant="cta"
        size="hero"
        className="w-full"
        pending={create.isPending || saveThumbnail.isPending}
        onClick={() => void take()}
      >
        <Download aria-hidden="true" className="size-5" />
        {item.kind === 'thumbnail' ? t('importItem.thumbnail') : t('importItem.structure')}
      </Button>
    </div>
  )
}

/** The one offer after a structure is taken: its blank places, to fill or to leave out. */
function FillBlanks({
  item,
  ownerId,
  templateId,
}: {
  item: MarketItem
  ownerId: string
  templateId: string
}) {
  const { t } = useTranslation('thumbnails')
  const id = useId()
  const body = item.body ?? ''
  const count = blankCount(structureParts(body))
  const update = useUpdateTemplate(ownerId, templateId)
  const [texts, setTexts] = useState<string[]>(() => Array.from({ length: count }, () => ''))
  const [done, setDone] = useState(count === 0)
  const [filled, setFilled] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <Notice tone="success" role="status">
        {t('importItem.importedStructure', { name: item.name })}
      </Notice>
      {!done && (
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
          {update.errorMessage && (
            <Notice tone="danger" role="alert" className="mt-3">
              {update.errorMessage}
            </Notice>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="cta"
              pending={update.isPending}
              disabled={texts.every((text) => text.trim() === '')}
              onClick={() =>
                void update
                  .saveAll({
                    name: item.name,
                    description: '',
                    titleArea: item.titleArea ?? '',
                    body: fillBlanks(body, texts),
                    targetLength: item.targetLength,
                    tagCount: item.tagCount,
                  })
                  .then(() => {
                    setFilled(true)
                    setDone(true)
                  })
              }
            >
              {t('importItem.fill')}
            </Button>
            <Button variant="ghost" onClick={() => setDone(true)}>
              {t('importItem.skip')}
            </Button>
          </div>
        </section>
      )}
      {filled && (
        <Typography variant="body" role="status">
          {t('importItem.filled')}
        </Typography>
      )}
      <div className="flex flex-wrap gap-2">
        <Link
          to="/templates/$templateId"
          params={{ templateId }}
          className={buttonStyles({ variant: 'secondary' })}
        >
          {t('importItem.openTemplate')}
        </Link>
        <Link
          to="/posts/new"
          search={{ template: templateId }}
          className={buttonStyles({ variant: 'ghost' })}
        >
          {t('importItem.write')}
        </Link>
      </div>
    </div>
  )
}
