import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearch } from '@tanstack/react-router'
import { usePost } from '@/entities/post'
import { useSession } from '@/entities/session'
import { CoverImage, startingStyle, usePostCover, useThumbnailStyles } from '@/entities/thumbnail'
import {
  Badge,
  Button,
  Checkbox,
  ChipToggle,
  CreditSettlement,
  Notice,
  SegmentedControl,
  TitleRow,
  Typography,
  pageStyles,
  typographyStyles,
} from '@/shared/ui'
import type { ThumbnailSearch } from '../model/search'

/** `/thumbnails/retouch` — 손질 결과 (2-2), NOT in v1. The screen an AI photo touch-up will land on,
 *  shown greyed with its TBD mark so the place is seen and nothing on it can be pressed: the photo
 *  is never changed in v1. */
export function CoverRetouchPage() {
  const { t } = useTranslation('market')
  const { post: slug = '' } = useSearch({ strict: false }) as ThumbnailSearch
  const { post } = usePost(slug, { enabled: !!slug })
  const ownerId = useSession().user?.id ?? ''
  const { ready } = useThumbnailStyles(ownerId)
  const images = post?.images ?? []
  const cover = usePostCover(ownerId, slug, { firstPhoto: images[0]?.filename ?? '' })
  const style =
    ready.find((each) => each.id === cover.draft.styleId) ?? startingStyle(ready, post?.template.id)
  const photo = images.find((each) => each.filename === cover.draft.photo) ?? images[0]
  const [shown, setShown] = useState<'original' | 'result'>('result')
  return (
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col gap-5 pt-4 pb-10 sm:pt-8',
      })}
    >
      <TitleRow variant="title">
        <span className="flex flex-wrap items-center gap-2">
          <Typography variant="title" as="h1">
            {t('thumbnails.retouch.title')}
          </Typography>
          <Badge tone="neutral">{t('cover.tbd')}</Badge>
        </span>
      </TitleRow>
      <Notice tone="info">{t('thumbnails.retouch.notice')}</Notice>

      {/* Everything below is the picture of a later screen: greyed, and refused to the pointer. */}
      <div
        aria-disabled="true"
        className="pointer-events-none flex flex-col gap-5 opacity-60 select-none"
      >
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<'original' | 'result'>
            value={shown}
            options={[
              { value: 'original', label: t('thumbnails.retouch.original') },
              { value: 'result', label: t('thumbnails.retouch.result') },
            ]}
            onChange={setShown}
            ariaLabel={t('thumbnails.retouch.compare')}
            disabled
            className="w-auto"
          />
          <Button variant="secondary" disabled>
            {t('thumbnails.retouch.diff')}
          </Button>
        </div>
        {style && (
          <CoverImage
            photo={photo}
            draft={cover.draft}
            style={style}
            text={post?.content?.title ?? post?.title ?? ''}
            className="mx-auto max-w-xs"
          />
        )}
        <label className="flex min-h-11 items-center gap-3">
          <Checkbox disabled />
          <span className={typographyStyles({ variant: 'body' })}>
            {t('thumbnails.retouch.same')}
          </span>
        </label>
        <section className="flex flex-col gap-2">
          <Typography variant="label" as="h2">
            {t('thumbnails.retouch.askFix')}
          </Typography>
          <div className="flex flex-wrap gap-2">
            <ChipToggle pressed={false} disabled>
              {t('thumbnails.retouch.lessBright')}
            </ChipToggle>
            <ChipToggle pressed={false} disabled>
              {t('thumbnails.retouch.moreMargin')}
            </ChipToggle>
          </div>
        </section>
        <section className="flex flex-col gap-2">
          <Typography variant="label" as="h2">
            {t('thumbnails.retouch.history')}
          </Typography>
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2].map((number) => (
              <ChipToggle key={number} pressed={number === 2} disabled>
                {t('thumbnails.retouch.historyItem', { number })}
              </ChipToggle>
            ))}
            <Button variant="ghost" disabled>
              {t('thumbnails.retouch.revert')}
            </Button>
          </div>
        </section>
        <CreditSettlement
          title={t('thumbnails.retouch.settlement')}
          value={t('thumbnails.retouch.settlementValue')}
          lines={[t('thumbnails.retouch.settlementLine')]}
          className="mt-0"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled>
            {t('thumbnails.retouch.again')}
          </Button>
          <Button variant="cta" className="flex-1" disabled>
            {t('thumbnails.retouch.confirm')}
          </Button>
        </div>
      </div>
    </main>
  )
}
