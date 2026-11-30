import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { useSession } from '@/entities/session'
import { useCreateTemplate } from '@/entities/template'
import { CENTRED, frameStore } from '@/entities/thumbnail-frame'
import { thumbnailIllustration } from '@/shared/assets'
import {
  Badge,
  Button,
  Typography,
  WorkRow,
  WorkRowList,
  pageStyles,
  useNavigationContext,
  type NavigationLinkProps,
} from '@/shared/ui'
import { KitScreenHeader } from '@/widgets/writing-kit'

const SCREENS = [
  { number: '1-1', key: 'frame', href: '/thumbnails/new' },
  { number: '1-2', key: 'post', href: '/posts/seongsu-latte/thumbnail' },
  { number: '1-3', key: 'finish', href: '/posts/seongsu-latte' },
  { number: '1-4', key: 'market', href: '/market' },
  { number: '1-5', key: 'item', href: '/market/market-cafe' },
  {
    number: '1-6',
    key: 'share',
    href: '/market/share?kind=structure&id=tmpl-cafe&entry=%2Ftemplates',
  },
] as const

const ALSO = [
  { key: 'home', href: '/' },
  { key: 'thumbnails', href: '/thumbnails' },
  { key: 'frameEdit', href: '/thumbnails/frame-lime' },
  { key: 'frameItem', href: '/market/market-frame-photo' },
  { key: 'tournament', href: '/ai-models#ai-in-use' },
  { key: 'template', href: '/templates/tmpl-cafe' },
] as const

const STATES = [
  { key: 'marketEmpty', href: '/market?empty=1' },
  { key: 'thumbnailsEmpty', href: '/thumbnails?empty=1' },
  { key: 'frameShare', href: '/market/share?kind=frame&id=frame-lime&entry=%2Fthumbnails' },
] as const

const AXES = ['material', 'place', 'frame', 'market', 'importing', 'money'] as const

function NativeLink(props: NavigationLinkProps) {
  return <a {...props} />
}

/** Guide: the comparison hub's first screen for option 1 — its name and idea, the axes it chose
 *  and its scene, then every screen it adds with its number, its name and the way an owner comes
 *  to it, each opening the real screen. The tab bar stays, so the tabs are compared as they are.
 *  Two set-ups put the seed into a state the seed cannot hold by itself. */
export function ShowcasePage() {
  const { t } = useTranslation('thumbnails')
  const Link = useNavigationContext()?.Link ?? NativeLink
  const navigate = useNavigate()
  const { user } = useSession()
  const create = useCreateTemplate(user?.id ?? '')

  const staleTitle = () => {
    frameStore.savePostThumbnail({
      slug: 'seongsu-latte',
      frameId: 'frame-lime',
      photoId: 'seongsu-3',
      placement: CENTRED,
      text: '성수동 라테\n오후 세 시',
      titleAtMake: '성수동 라테',
      updatedAt: new Date().toISOString(),
    })
    void navigate({ to: '/posts/$slug', params: { slug: 'seongsu-latte' } })
  }
  const addressTemplate = async () => {
    const response = await create.create({
      name: t('hub.demos.addressTemplate'),
      description: '',
      titleArea: '',
      body: [
        '성수역에서 걸어가는 길',
        '<slot kind="photo"/>',
        '<write>성수로 12 찾아가는 길</write>',
        '<write>2층 주차 안내</write>',
        '<slot kind="photo" count="2"/>',
        '<write>메뉴 소개</write>',
        '<ask label="예약 문의">02-000-0000으로 예약했나요?</ask>',
        '오늘도 좋은 하루 보내세요',
      ].join('\n'),
    })
    const id = response.template?.id
    if (id)
      void navigate({
        to: '/market/share',
        search: { kind: 'structure', id, entry: '/showcase' },
      })
  }

  return (
    <main
      className={pageStyles({ width: 'wide', className: 'flex flex-col gap-8 pt-4 pb-10 sm:pt-8' })}
    >
      <div className="flex flex-col gap-2">
        <Typography variant="eyebrow" as="p">
          {t('hub.eyebrow')}
        </Typography>
        <KitScreenHeader
          title={t('hub.title')}
          statement={t('hub.concept')}
          illustration={thumbnailIllustration}
        />
      </div>

      <section aria-labelledby="hub-screens" className="flex max-w-3xl flex-col gap-3">
        <Typography variant="title" as="h2" id="hub-screens">
          {t('hub.screensTitle')}
        </Typography>
        <WorkRowList label={t('hub.screens')}>
          {SCREENS.map((screen) => (
            <WorkRow
              key={screen.key}
              link={(props) => <Link href={screen.href} {...props} />}
              leading={<Badge tone="accent">{screen.number}</Badge>}
              title={t(`hub.screen.${screen.key}.name`)}
              meta={
                <>
                  <span>{t('hub.entry', { path: t(`hub.screen.${screen.key}.entry`) })}</span>
                  <code className="text-content-tertiary break-all">{screen.href}</code>
                </>
              }
            />
          ))}
        </WorkRowList>
      </section>

      <section aria-labelledby="hub-also" className="flex max-w-3xl flex-col gap-3">
        <Typography variant="title" as="h2" id="hub-also">
          {t('hub.alsoTitle')}
        </Typography>
        <WorkRowList label={t('hub.alsoTitle')}>
          {ALSO.map((row) => (
            <WorkRow
              key={row.key}
              link={(props) => <Link href={row.href} {...props} />}
              title={t(`hub.also.${row.key}.name`)}
              meta={
                <>
                  <span>{t(`hub.also.${row.key}.entry`)}</span>
                  <code className="text-content-tertiary break-all">{row.href}</code>
                </>
              }
            />
          ))}
        </WorkRowList>
      </section>

      <section aria-labelledby="hub-states" className="flex max-w-3xl flex-col gap-3">
        <Typography variant="title" as="h2" id="hub-states">
          {t('hub.statesTitle')}
        </Typography>
        <WorkRowList label={t('hub.statesTitle')}>
          {STATES.map((row) => (
            <WorkRow
              key={row.key}
              link={(props) => <Link href={row.href} {...props} />}
              title={t(`hub.states.${row.key}`)}
              meta={<code className="text-content-tertiary break-all">{row.href}</code>}
            />
          ))}
        </WorkRowList>
        <div className="flex flex-col gap-3">
          <Typography variant="fieldTitle" as="h3">
            {t('hub.demosTitle')}
          </Typography>
          <Typography variant="meta" as="p">
            {t('hub.demosHelp')}
          </Typography>
          <div className="flex flex-col items-start gap-1">
            <Button variant="secondary" onClick={staleTitle}>
              {t('hub.demos.stale')}
            </Button>
            <Typography variant="meta" as="p">
              {t('hub.demos.staleHelp')}
            </Typography>
          </div>
          <div className="flex flex-col items-start gap-1">
            <Button
              variant="secondary"
              pending={create.isPending}
              onClick={() => void addressTemplate()}
            >
              {t('hub.demos.address')}
            </Button>
            <Typography variant="meta" as="p">
              {t('hub.demos.addressHelp')}
            </Typography>
          </div>
        </div>
      </section>

      <section aria-labelledby="hub-axes" className="flex max-w-3xl flex-col gap-3">
        <Typography variant="title" as="h2" id="hub-axes">
          {t('hub.axesTitle')}
        </Typography>
        <ul className="flex flex-col gap-1.5">
          {AXES.map((axis) => (
            <Typography key={axis} variant="body" as="li">
              {t(`hub.axes.${axis}`)}
            </Typography>
          ))}
        </ul>
        <Typography variant="title" as="h2" className="mt-4">
          {t('hub.sceneTitle')}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary max-w-measure">
          {t('hub.scene')}
        </Typography>
      </section>
    </main>
  )
}
