import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import {
  ListGroup,
  Typography,
  listRowStyles,
  pageStyles,
  typographyStyles,
  useNavigationContext,
} from '@/shared/ui'

interface Screen {
  /** The screen's number in the plan (5-1 …), or a word for a changed existing screen. */
  number: string
  name: string
  /** How a person reaches it in the app. */
  way: string
  href: string
}

/** The comparison hub's first screen for this variant: its name and one-line concept, then every
 *  screen of the plan with its number, its name, the way into it and a link to its real address. */
export function ShowcasePage() {
  const { t } = useTranslation('covers')
  const groups: { heading: string; screens: Screen[] }[] = [
    {
      heading: t('showcase.groups.thumbnail'),
      screens: [
        {
          number: '5-1',
          name: t('showcase.screens.list'),
          way: t('showcase.ways.list'),
          href: '/thumbnails',
        },
        {
          number: '5-1',
          name: t('showcase.screens.listEmpty'),
          way: t('showcase.ways.listEmpty'),
          href: '/thumbnails?empty=1',
        },
        {
          number: '5-1',
          name: t('showcase.screens.new'),
          way: t('showcase.ways.new'),
          href: '/thumbnails/new',
        },
        {
          number: '5-1',
          name: t('showcase.screens.edit'),
          way: t('showcase.ways.edit'),
          href: '/thumbnails/collage-stay-three',
        },
        {
          number: '5-2',
          name: t('showcase.screens.storyline'),
          way: t('showcase.ways.storyline'),
          href: '/posts/jeju-house',
        },
        {
          number: '5-2',
          name: t('showcase.screens.cover'),
          way: t('showcase.ways.cover'),
          href: '/posts/jeju-house/cover',
        },
        {
          number: '5-2',
          name: t('showcase.screens.coverShort'),
          way: t('showcase.ways.coverShort'),
          href: '/posts/jeju-house/cover?balance=4',
        },
        {
          number: '5-2',
          name: t('showcase.screens.finish'),
          way: t('showcase.ways.finish'),
          href: '/posts/seongsu-latte',
        },
      ],
    },
    {
      heading: t('showcase.groups.market'),
      screens: [
        {
          number: '5-3',
          name: t('showcase.screens.market'),
          way: t('showcase.ways.market'),
          href: '/market',
        },
        {
          number: '5-3',
          name: t('showcase.screens.marketOriginals'),
          way: t('showcase.ways.marketOriginals'),
          href: '/market?empty=variants',
        },
        {
          number: '5-3',
          name: t('showcase.screens.marketEmpty'),
          way: t('showcase.ways.marketEmpty'),
          href: '/market?empty=1&tab=original',
        },
        {
          number: '5-4',
          name: t('showcase.screens.variant'),
          way: t('showcase.ways.variant'),
          href: '/market/market-three-to-two',
        },
        {
          number: '5-4',
          name: t('showcase.screens.original'),
          way: t('showcase.ways.original'),
          href: '/market/market-three-record',
        },
        {
          number: '5-4',
          name: t('showcase.screens.noReshare'),
          way: t('showcase.ways.noReshare'),
          href: '/market/market-menu-board',
        },
        {
          number: '5-5',
          name: t('showcase.screens.adapt'),
          way: t('showcase.ways.adapt'),
          href: '/market/market-three-to-two/adapt',
        },
        {
          number: '5-5',
          name: t('showcase.screens.adaptTemplate'),
          way: t('showcase.ways.adaptTemplate'),
          href: '/market/market-stay-short/adapt',
        },
        {
          number: '5-6',
          name: t('showcase.screens.share'),
          way: t('showcase.ways.share'),
          href: '/thumbnails/collage-space-menu/share',
        },
        {
          number: '5-6',
          name: t('showcase.screens.shareOriginal'),
          way: t('showcase.ways.shareOriginal'),
          href: '/thumbnails/collage-stay-three/share',
        },
        {
          number: '5-6',
          name: t('showcase.screens.shareBlocked'),
          way: t('showcase.ways.shareBlocked'),
          href: '/thumbnails/collage-one-big/share',
        },
      ],
    },
    {
      heading: t('showcase.groups.app'),
      screens: [
        {
          number: t('showcase.home'),
          name: t('showcase.screens.home'),
          way: t('showcase.ways.home'),
          href: '/',
        },
        {
          number: t('showcase.tournament'),
          name: t('showcase.screens.tournament'),
          way: t('showcase.ways.tournament'),
          href: '/ai-models#ai-in-use',
        },
      ],
    },
  ]
  const flows = [t('showcase.flows.cover'), t('showcase.flows.take'), t('showcase.flows.share')]
  return (
    <main
      className={pageStyles({ width: 'wide', className: 'flex flex-col gap-8 pt-4 pb-10 sm:pt-8' })}
    >
      <header className="flex flex-col gap-2">
        <Typography variant="eyebrow" as="p">
          {t('showcase.eyebrow')}
        </Typography>
        <Typography variant="largeTitle" as="h1">
          {t('showcase.title')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary max-w-measure">
          {t('showcase.concept')}
        </Typography>
      </header>
      <section aria-labelledby="showcase-flows" className="flex flex-col gap-2">
        <Typography variant="title" as="h2" id="showcase-flows">
          {t('showcase.flowsTitle')}
        </Typography>
        <ol className="list-decimal space-y-1 pl-5">
          {flows.map((flow) => (
            <li key={flow}>
              <Typography variant="body" as="span">
                {flow}
              </Typography>
            </li>
          ))}
        </ol>
      </section>
      {groups.map((group) => (
        <ListGroup key={group.heading} heading={group.heading}>
          {group.screens.map((screen) => (
            <ScreenRow key={screen.href} screen={screen} />
          ))}
        </ListGroup>
      ))}
    </main>
  )
}

function NativeLink(props: ComponentProps<'a'>) {
  return <a {...props} />
}

function ScreenRow({ screen }: { screen: Screen }) {
  const Link = useNavigationContext()?.Link ?? NativeLink
  return (
    <li>
      <Link href={screen.href} className={listRowStyles({ className: 'gap-3' })}>
        <span
          className={typographyStyles({
            variant: 'label',
            className: 'text-badge-accent-fg w-12 shrink-0 tabular-nums',
          })}
        >
          {screen.number}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <Typography variant="label" as="span" className="text-content-primary">
            {screen.name}
          </Typography>
          <Typography variant="meta" as="span">
            {screen.way}
          </Typography>
          <Typography variant="meta" as="span" className="truncate">
            {screen.href}
          </Typography>
        </span>
        <ChevronRight aria-hidden="true" className="text-content-tertiary size-5 shrink-0" />
      </Link>
    </li>
  )
}
