import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useSession } from '@/entities/session'
import { useTemplates } from '@/entities/template'
import { useThumbnailTemplate } from '@/entities/thumbnail-template'
import { ShareCheck, SharePickerSheet, type ShareSource } from '@/features/share-to-market'
import { Button, LoadingState, Notice, PageFrame, Typography } from '@/shared/ui'

/** Guide: 공개 전 점검 (1-6) — a focused screen, opened from a post template's or a thumbnail
 *  template's 마켓에 공유하기 or from 마켓's 공유하기. It names what is being shared by kind and id;
 *  without them it first asks which one. Publishing opens the new item as 마켓 shows it. */
export function MarketSharePage() {
  const { t } = useTranslation(['thumbnails', 'common'])
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as {
    kind?: 'structure' | 'thumbnail'
    id?: string
    entry?: string
  }
  const { user } = useSession()
  const templates = useTemplates(user?.id ?? '')
  const thumbnail = useThumbnailTemplate(search.kind === 'thumbnail' ? search.id : undefined)
  const [choosing, setChoosing] = useState(!search.kind || !search.id)
  const template =
    search.kind === 'structure'
      ? templates.templates.find((each) => each.id === search.id)
      : undefined
  const source: ShareSource | undefined = template
    ? { kind: 'structure', template }
    : thumbnail
      ? { kind: 'thumbnail', template: thumbnail }
      : undefined
  const waiting = search.kind === 'structure' && templates.isPending
  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pt-4 pb-0 sm:pt-8"
      title={
        <Typography variant="title" as="h1" className="truncate">
          {t('shareScreen.title')}
        </Typography>
      }
    >
      {waiting ? (
        <LoadingState variant="form" label={t('state.loading', { ns: 'common' })} />
      ) : source ? (
        <ShareCheck
          key={`${source.kind}-${search.id}`}
          source={source}
          onPublished={(itemId) =>
            void navigate({
              to: '/market/$itemId',
              params: { itemId },
              search: { published: true },
              replace: true,
            })
          }
        />
      ) : (
        <div className="flex flex-col items-start gap-3">
          {search.kind && search.id && (
            <Notice tone="danger" role="alert">
              {t('shareScreen.missing')}
            </Notice>
          )}
          <Typography variant="body" className="text-content-secondary">
            {t('shareScreen.chooseHelp')}
          </Typography>
          <Button variant="cta" onClick={() => setChoosing(true)}>
            {t('shareScreen.choose')}
          </Button>
        </div>
      )}
      <SharePickerSheet
        open={choosing && !source}
        onClose={() => setChoosing(false)}
        entry={search.entry ?? '/market'}
      />
    </PageFrame>
  )
}
