import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import {
  CollagePreview,
  LAYOUT_CELL_COUNT,
  useCollageTemplates,
  useCollageText,
  type CollageTemplate,
} from '@/entities/collage'
import { thumbnailIllustration } from '@/shared/assets'
import {
  ActionBar,
  ActionMenu,
  Badge,
  ListEmptyState,
  Notice,
  SegmentedControl,
  Typography,
  WorkRow,
  WorkRowList,
  buttonStyles,
  pageStyles,
} from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'
import { TRY_POST, thumbnailsSearchSchema } from '../model/search'

type Filter = 'all' | 'two' | 'three'

/** 5-1 내 조합 — the account's collage templates, the 썸네일 piece of 홈's kit. Each row is the
 *  template's structure in miniature, its name, how many cells, and whether the owner made it or
 *  changed one taken from the market (with the original's name). A row opens the template; its
 *  menu also shares it to the market (5-6) or tries it on a post. 새 조합 만들기 floats over the
 *  list, as each kit screen's one creation does. */
export function ThumbnailsPage() {
  const { t } = useTranslation('covers')
  const navigate = useNavigate()
  const search = thumbnailsSearchSchema(useSearch({ strict: false }) as Record<string, unknown>)
  const stored = useCollageTemplates()
  const templates = search.empty ? [] : stored
  const [filter, setFilter] = useState<Filter>('all')
  const shown = templates.filter(
    (template) =>
      filter === 'all' || LAYOUT_CELL_COUNT[template.layout] === (filter === 'two' ? 2 : 3),
  )
  const saved = search.saved
    ? templates.find((template) => template.id === search.saved)
    : undefined
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <KitScreenHeader
        kit="thumbnail"
        title={t('thumbnails.title')}
        statement={t('thumbnails.statement')}
      />
      {saved && (
        <Notice tone="success" role="status" className="mt-6">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>{t('thumbnails.saved', { name: saved.name })}</span>
            <Link
              to="/posts/$slug/cover"
              params={{ slug: TRY_POST }}
              search={{ template: saved.id }}
              className={buttonStyles({ variant: 'secondary', size: 'compact' })}
            >
              {t('thumbnails.tryOnPost')}
            </Link>
          </span>
        </Notice>
      )}
      {templates.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-3">
          <ListEmptyState illustration={thumbnailIllustration}>
            <span className="flex flex-col gap-1">
              <span>{t('thumbnails.emptyTitle')}</span>
              <span className="text-content-secondary">{t('thumbnails.emptyBody')}</span>
            </span>
          </ListEmptyState>
          <Link to="/market" className={buttonStyles({ variant: 'secondary' })}>
            {t('thumbnails.toMarket')}
          </Link>
        </div>
      ) : (
        <>
          <SegmentedControl
            value={filter}
            options={(['all', 'two', 'three'] as const).map((value) => ({
              value,
              label: t(`thumbnails.filter.${value}`),
            }))}
            onChange={setFilter}
            ariaLabel={t('thumbnails.filter.aria')}
            className="mt-8"
          />
          {shown.length === 0 ? (
            <Typography variant="body" as="p" className="text-content-tertiary mt-6">
              {t('thumbnails.filteredEmpty')}
            </Typography>
          ) : (
            <WorkRowList label={t('thumbnails.listAria')} className="mt-4">
              {shown.map((template) => (
                <TemplateRow
                  key={template.id}
                  template={template}
                  highlighted={template.id === saved?.id}
                  onShare={() =>
                    void navigate({
                      to: '/thumbnails/$templateId/share',
                      params: { templateId: template.id },
                    })
                  }
                  onTry={() =>
                    void navigate({
                      to: '/posts/$slug/cover',
                      params: { slug: TRY_POST },
                      search: { template: template.id },
                    })
                  }
                />
              ))}
            </WorkRowList>
          )}
        </>
      )}
      <ActionBar dock="list" className="mt-auto w-full sm:w-fit">
        <Link
          to="/thumbnails/new"
          className={buttonStyles({ variant: 'cta', size: 'hero', className: 'w-full sm:w-auto' })}
        >
          <Plus aria-hidden="true" className="size-6 shrink-0" />
          {t('thumbnails.create')}
        </Link>
      </ActionBar>
    </main>
  )
}

function TemplateRow({
  template,
  highlighted,
  onShare,
  onTry,
}: {
  template: CollageTemplate
  highlighted: boolean
  onShare: () => void
  onTry: () => void
}) {
  const { t } = useTranslation('covers')
  const text = useCollageText()
  return (
    <WorkRow
      tint={highlighted}
      link={(props) => (
        <Link to="/thumbnails/$templateId" params={{ templateId: template.id }} {...props} />
      )}
      leading={
        <CollagePreview
          structure={template}
          label={text.structureLabel(template.name, template)}
          className="w-16 shadow-none"
        />
      }
      title={template.name}
      meta={
        <>
          <span>{text.layout(template)}</span>
          <span>{template.origin ? t('thumbnails.adapted') : t('thumbnails.own')}</span>
          {template.origin && <span>{t('thumbnails.origin', { name: template.origin.name })}</span>}
          {template.sharedAs && <Badge tone="success">{t('thumbnails.shared')}</Badge>}
        </>
      }
      action={
        <ActionMenu
          label={t('thumbnails.actions', { name: template.name })}
          triggerVariant="ghost"
          items={[
            { id: 'try', label: t('thumbnails.tryOnPost'), onSelect: onTry },
            { id: 'share', label: t('thumbnails.share'), onSelect: onShare },
          ]}
        />
      }
    />
  )
}
