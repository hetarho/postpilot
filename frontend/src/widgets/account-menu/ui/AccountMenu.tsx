import type { ComponentType, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from '@tanstack/react-router'
import {
  CreditCard,
  LogOut,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { earnedCredits, netCredits, useMarketAccount } from '@/entities/market'
import { useMyPlan, planLabel, hasServerExportAccess, type MyPlan } from '@/entities/plan'
import { formatDateTime } from '@/shared/lib'
import { useLogout, useSession } from '@/entities/session'
import {
  AppFailureMessage,
  Badge,
  Button,
  Meter,
  Notice,
  Popover,
  Typography,
  typographyStyles,
} from '@/shared/ui'

/** The header's one session control: an avatar that opens the account material — who is signed
 *  in and on which tier, the balance behind it, the way to account, plans, billing and (for the
 *  operator) administration, and logout. Collapsing these into a popover keeps the 320px header
 *  to three quiet controls without hiding any session fact more than one tap away.
 *
 *  The panel is a component of its own so it MOUNTS when the popover opens: the balance query
 *  gains an observer at that moment, which is what makes "refreshed when opened" fall out of the
 *  query rather than out of a timer. The shell already reads the same cache entry for the header
 *  figure, so opening adds no request when that read is fresh. */
export function AccountMenu({
  onLoggedOut,
  preferences,
}: {
  onLoggedOut: () => void
  /** The interface preferences, composed by the shell. They live in this panel at every width:
   *  everything about the session is behind the one avatar. The shell passes them in because both
   *  are widgets and a widget does not reach across to another one. */
  preferences?: ReactNode
}) {
  const { t } = useTranslation('auth')

  return (
    <Popover
      label={t('account.label')}
      triggerLabel={
        // The session model has no profile picture, so the header uses one stable profile glyph
        // instead of turning an arbitrary account-id character into an avatar.
        <UserRound aria-hidden="true" className="size-5" />
      }
      triggerClassName="size-10 rounded-full px-0 pointer-coarse:size-11"
      placement="below"
    >
      {(close) => (
        <AccountPanel close={close} onLoggedOut={onLoggedOut} preferences={preferences} />
      )}
    </Popover>
  )
}

/** One destination row in the panel: an icon, its label, and the row's own hover plane.
 *
 *  The rows are what makes this read as a menu rather than a page: the whole strip is the
 *  target, so a row no longer needs a column of empty space around a 14px word to be pressable;
 *  it rests at the 36px menu-row floor under a mouse and 44px under a thumb (THEME-23). `-mx-3` widens the strip 12px into the panel's padding on each side so the label
 *  stays aligned with the identity block above while the plane under the pointer reaches almost
 *  to the panel's edge, the way a menu row does. Type comes from the `label` role and colour from
 *  the link tokens (THEME-19, THEME-33). */
const rowStyles = typographyStyles({
  variant: 'label',
  className:
    'text-link-fg hover:text-link-fg-hover hover:bg-row-bg-hover active:bg-row-bg-active -mx-3 flex min-h-9 items-center gap-3 rounded-md px-3 pointer-coarse:min-h-11',
})

function MenuRow({
  to,
  icon: Icon,
  close,
  children,
}: {
  to: string
  icon: ComponentType<{ className?: string }>
  close: () => void
  children: ReactNode
}) {
  // The avatar sits above every screen, so each place it opens returns to the screen it was opened
  // over — the shell reads `entry` as that way back (THEME-58).
  const here = useLocation({ select: (location) => location.href })
  return (
    <Link to={to} search={{ entry: here }} onClick={close} className={rowStyles}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </Link>
  )
}

/** Everything behind the avatar, in three groups a hairline apart: identity and balance, the
 *  destinations, and the one action.
 *
 *  Logout runs here, but where a SUCCESSFUL logout lands stays the shell's decision via
 *  `onLoggedOut` — the shell owns the session cache drop and the navigation, and awaiting the
 *  mutation first is what keeps the guard from reading a stale session. A FAILED logout leaves
 *  the cookie valid, so the popover stays open and says so where the user is already looking
 *  (THEME-24) instead of pretending the session ended. */
function AccountPanel({
  close,
  onLoggedOut,
  preferences,
}: {
  close: () => void
  onLoggedOut: () => void
  preferences?: ReactNode
}) {
  const { t } = useTranslation(['auth', 'billing', 'common', 'plans'])
  const { user } = useSession()
  const { myPlan, isPending, isError } = useMyPlan()
  const logout = useLogout()

  const onLogout = async () => {
    try {
      await logout.mutateAsync({})
    } catch {
      return
    }
    onLoggedOut()
  }

  return (
    <div className="divide-divider grid grid-cols-[minmax(0,1fr)] divide-y">
      <section className="grid grid-cols-[minmax(0,1fr)] gap-3 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="grid min-w-0 gap-0.5">
            <Typography variant="meta" as="p">
              {t('account.signedInAs', { ns: 'auth' })}
            </Typography>
            <Typography variant="label" as="p" mono className="text-content-primary break-words">
              {user?.id}
            </Typography>
          </div>
          {/* The tier, in the panel's top-right corner: the operator reads as the operator before
              anything else, and every other account sees its plan where a status chip belongs
              rather than halfway down a list. The name comes from GetMyPlan like every other
              figure here. */}
          {myPlan && <Badge tone="accent">{planLabel(myPlan.plan)}</Badge>}
        </div>
        <CreditSummary myPlan={myPlan} isPending={isPending} isError={isError} />
      </section>

      <nav
        aria-label={t('links.more', { ns: 'auth' })}
        className="grid grid-cols-[minmax(0,1fr)] gap-0.5 py-2"
      >
        <MenuRow to="/settings" icon={SlidersHorizontal} close={close}>
          {t('settings', { ns: 'nav' })}
        </MenuRow>
        <MenuRow to="/account" icon={Settings} close={close}>
          {t('accountSettings.heading', { ns: 'auth' })}
        </MenuRow>
        {/* The ladder is worth reaching from every tier, including the operator's: hiding the one
            link to it behind "has a meter" was why `/plans` went unreachable for a master account
            (QUOTA-27). */}
        <MenuRow to="/plans" icon={Sparkles} close={close}>
          {t('balance.viewPlans', { ns: 'plans' })}
        </MenuRow>
        <MenuRow to="/billing" icon={CreditCard} close={close}>
          {t('nav', { ns: 'billing' })}
        </MenuRow>
        {myPlan?.plan === 'master' && (
          <MenuRow to="/admin" icon={ShieldCheck} close={close}>
            {t('admin.nav', { ns: 'plans' })}
          </MenuRow>
        )}
      </nav>

      {/* Between where the session GOES and the one action that ends it: a preference is neither,
          and putting it last would sit it under a destructive control. The theme and the language
          live here at every width — the header holds the brand and this avatar, nothing else. */}
      {preferences && <section className="py-3">{preferences}</section>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 pt-2">
        {/* The same row shape as the destinations above — widened into the padding, icon first —
            so the one action reads as the menu's last row rather than as a form's submit. */}
        <Button
          variant="ghost"
          className="-mx-3 min-h-9 justify-start gap-3 px-3 pointer-coarse:min-h-11"
          onClick={() => void onLogout()}
          pending={logout.isPending}
        >
          <LogOut aria-hidden="true" className="size-4 shrink-0" />
          {t('action.logout', { ns: 'common' })}
        </Button>
        {logout.failure && (
          <Notice tone="danger" role="alert">
            <AppFailureMessage failure={logout.failure} />
            <span>{t('logout.failed', { ns: 'auth' })}</span>
          </Notice>
        )}
      </div>
    </div>
  )
}

/** Which label names a lot. A lookup rather than a ternary because there are four kinds
 *  (QUOTA-12, QUOTA-58) and a ternary would silently call a purchase a bonus. */
const LOT_LABEL = {
  daily: 'Daily',
  monthly: 'Monthly',
  bonus: 'Bonus',
  purchased: 'Purchased',
  voucher: 'Voucher',
  compensation: 'Compensation',
} as const

/** The balance and the lots behind it.
 *
 *  Every number comes from GetMyPlan: the grant table and the charge formula are server-owned
 *  product rules, so a figure hardcoded here would be a second source of truth that silently
 *  goes stale. The meter's own label names the block — a heading above it said the same two
 *  words a second time, one row apart. */
function CreditSummary({
  myPlan,
  isPending,
  isError,
}: {
  myPlan: MyPlan | undefined
  isPending: boolean
  isError: boolean
}) {
  const { t } = useTranslation('plans')
  const { t: tMarket } = useTranslation('market')
  // What the shelf moved: credits from sales are a lot of their own, spent like the rest.
  const { user } = useSession()
  const { ledger } = useMarketAccount(user?.id ?? '')

  if (isPending)
    return (
      <Typography variant="body" className="text-content-tertiary">
        {t('balance.loading')}
      </Typography>
    )
  if (isError || !myPlan)
    return (
      <Typography variant="body" role="status" className="text-content-tertiary">
        {t('balance.loadFailed')}
      </Typography>
    )

  const { balance } = myPlan
  // An unlimited account is stated, not drawn: `Meter` with no ceiling renders the label and the
  // figure with no bar, because an empty track next to "unlimited" reads as "none left".
  if (balance.unlimited)
    return (
      <Meter label={t('balance.heading')} value={0} max={0} valueText={t('balance.unlimited')} />
    )

  const credits = netCredits(balance.credits, ledger)
  const sales = earnedCredits(ledger)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      {/* The meter fills against everything the account was GRANTED, not against the monthly
          figure alone: a signup bonus makes the balance larger than one month's grant, and a bar
          that read 100/50 would be nonsense. */}
      <Meter
        label={t('balance.heading')}
        value={credits}
        max={Math.max(credits, balance.lots.reduce((total, lot) => total + lot.granted, 0) + sales)}
        valueText={t('balance.credits', { count: credits })}
        note={undefined}
      />
      {myPlan.plan === 'free' && <Typography variant="meta">{t('balance.freeAccess')}</Typography>}
      {myPlan.plan !== 'free' && (
        <dl className={typographyStyles({ variant: 'meta', className: 'grid gap-1' })}>
          <div className="flex flex-wrap justify-between gap-x-2">
            <dt>{t('balance.dailyAllowance')}</dt>
            <dd>
              {t('balance.ofGrant', {
                remaining: balance.lots
                  .filter((lot) => lot.kind === 'daily')
                  .reduce((n, lot) => n + lot.remaining, 0),
                granted: balance.dailyGrant,
              })}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-2">
            <dt>{t('balance.monthlyBonus')}</dt>
            <dd>
              {t('balance.ofGrant', {
                remaining: balance.lots
                  .filter((lot) => lot.kind === 'monthly')
                  .reduce((n, lot) => n + lot.remaining, 0),
                granted: balance.monthlyBonus,
              })}
            </dd>
          </div>
          {balance.dailyResetsAt && (
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt>{t('balance.dailyReset')}</dt>
              <dd>{formatDateTime(balance.dailyResetsAt)}</dd>
            </div>
          )}
          {balance.bonusResetsAt && (
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt>{t('balance.monthlyReset')}</dt>
              <dd>{formatDateTime(balance.bonusResetsAt)}</dd>
            </div>
          )}
        </dl>
      )}
      {hasServerExportAccess(myPlan) && myPlan.serverExportWindow && (
        <Typography variant="meta">
          {t('balance.exports', {
            remaining: myPlan.serverExportWindow.remaining,
            allowance: myPlan.serverExportWindow.allowance,
            at: formatDateTime(myPlan.serverExportWindow.endsAt),
          })}
        </Typography>
      )}
      {!hasServerExportAccess(myPlan) && (
        <Typography variant="meta">{t('balance.browserRendering')}</Typography>
      )}
      {/* The lots behind the total, in the order they will be spent. A single number cannot say
          that half the balance lapses at the month boundary and half does not, which is the one
          thing a bonus holder needs to know. */}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
        {balance.lots.map((lot, index) => (
          <li key={`${lot.kind}-${index}`} className="flex items-baseline justify-between gap-2">
            <Typography variant="meta">
              {t(`balance.lot${LOT_LABEL[lot.kind]}`)}
              {' · '}
              {lot.expiresAt
                ? t('balance.lotExpires', { at: formatDateTime(lot.expiresAt) })
                : t('balance.lotNoExpiry')}
            </Typography>
            <Typography variant="meta">
              {t('balance.ofGrant', { remaining: lot.remaining, granted: lot.granted })}
            </Typography>
          </li>
        ))}
        {sales > 0 && (
          <li className="flex items-baseline justify-between gap-2">
            <Typography variant="meta">
              {tMarket('ledger.sales')}
              {' · '}
              {tMarket('ledger.noExpiry')}
            </Typography>
            <Typography variant="meta">{t('balance.credits', { count: sales })}</Typography>
          </li>
        )}
      </ul>
    </div>
  )
}
