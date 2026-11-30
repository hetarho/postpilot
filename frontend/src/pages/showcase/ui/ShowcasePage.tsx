import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import {
  Badge,
  ListGroup,
  Typography,
  listRowStyles,
  pageStyles,
  typographyStyles,
  useNavigationContext,
  type NavigationLinkProps,
} from '@/shared/ui'

function PlainLink(props: NavigationLinkProps) {
  return <a {...props} />
}

/** Each screen of 안4 and the address it opens at, in the order of the outside plan. */
const SCREENS = [
  { key: 's1', href: '/thumbnails/studio?post=weekend-tidy&entry=%2Fthumbnails' },
  { key: 's1b', href: '/thumbnails/studio?post=seongsu-latte&entry=%2Fposts%2Fseongsu-latte' },
  { key: 's2', href: '/thumbnails/studio/result?run=run-seongsu' },
  { key: 's2b', href: '/posts/seongsu-latte' },
  { key: 's3', href: '/market' },
  { key: 's3b', href: '/market?tab=following&empty=1' },
  { key: 's4', href: '/market/items/listing-margin' },
  { key: 's4b', href: '/market/items/listing-soft' },
  { key: 's5', href: '/market/creators/creator-gongbang' },
  { key: 's6', href: '/market/publish?item=frame-tape' },
  { key: 'kit', href: '/' },
  { key: 'frames', href: '/thumbnails' },
  { key: 'framesEmpty', href: '/thumbnails?empty=1' },
  { key: 'tournament', href: '/ai-models#ai-in-use' },
  { key: 'account', href: '/settings' },
] as const

const AXES = ['material', 'place', 'frame', 'market', 'copy', 'money'] as const
const STEPS = ['one', 'two', 'three', 'four', 'five'] as const

/** The comparison hub: this variant's name and idea, every screen with the way into it, and the
 *  scene to walk through. The tab bar stays, so the screens are a tap away from here too. */
export function ShowcasePage() {
  const { t } = useTranslation('market')
  // The shell's own link: it moves inside the app, so the session's data stays as it was.
  const Link = useNavigationContext()?.Link ?? PlainLink
  return (
    <main className={pageStyles({ width: 'wide', className: 'grid gap-8 pt-4 pb-12 sm:pt-8' })}>
      <header className="grid gap-3">
        <Typography variant="eyebrow" as="p">
          {t('hub.eyebrow')}
        </Typography>
        <Typography variant="largeTitle" as="h1" className="text-balance">
          {t('hub.title')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary max-w-measure">
          {t('hub.concept')}
        </Typography>
        <ul aria-label={t('hub.axes')} className="flex flex-wrap gap-2">
          {AXES.map((axis) => (
            <li key={axis}>
              <Badge tone="neutral">{t(`hub.axis.${axis}`)}</Badge>
            </li>
          ))}
        </ul>
      </header>

      <ListGroup heading={t('hub.screens')}>
        {SCREENS.map(({ key, href }) => (
          <li key={key}>
            <Link href={href} className={listRowStyles()}>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={typographyStyles({ variant: 'fieldTitle' })}>
                  {t(`hub.screen.${key}.name`)}
                </span>
                <span className={typographyStyles({ variant: 'meta' })}>
                  {t('hub.way', { way: t(`hub.screen.${key}.way`) })}
                </span>
                <Typography variant="meta" as="span" mono className="break-all">
                  {href}
                </Typography>
              </span>
              <ChevronRight aria-hidden="true" className="text-content-tertiary size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ListGroup>

      <section aria-labelledby="hub-scene" className="grid gap-3">
        <Typography variant="title" as="h2" id="hub-scene">
          {t('hub.scene')}
        </Typography>
        <ol className="grid list-decimal gap-2 pl-5">
          {STEPS.map((step) => (
            <li key={step} className={typographyStyles({ variant: 'body' })}>
              {t(`hub.steps.${step}`)}
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-2">
        <Typography variant="label" as="h2">
          {t('hub.later')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('hub.laterList')}
        </Typography>
        <Typography variant="label" as="h2" className="mt-3">
          {t('hub.excluded')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {t('hub.excludedList')}
        </Typography>
        <Typography variant="meta" as="p" className="mt-3">
          {t('hub.note')}
        </Typography>
      </section>
    </main>
  )
}
