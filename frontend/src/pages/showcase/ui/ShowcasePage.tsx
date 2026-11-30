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
import { SHOWCASE, SHOWCASE_FLOWS, SHOWCASE_SCREENS } from '../config/screens'

/** `/showcase` — the comparison hub for this variant: what it is in one line, and every screen it
 *  adds or changes with the address that opens it and the way an owner gets there. */
function NativeLink(props: NavigationLinkProps) {
  return <a {...props} />
}

export function ShowcasePage() {
  // The hub's addresses carry their own query, so they go through the shell's href link.
  const Link = useNavigationContext()?.Link ?? NativeLink
  return (
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col gap-8 pt-4 pb-10 sm:pt-8',
      })}
    >
      <header className="flex flex-col gap-2">
        <Typography variant="eyebrow" as="p">
          thumbnail-marketplace · b
        </Typography>
        <Typography variant="largeTitle" as="h1">
          {SHOWCASE.name}
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {SHOWCASE.concept}
        </Typography>
        <Typography variant="meta" as="p">
          {SHOWCASE.axes}
        </Typography>
      </header>

      <ListGroup heading="화면">
        {SHOWCASE_SCREENS.map((screen) => (
          <li key={`${screen.number}-${screen.href}`} className="flex flex-col">
            <Link href={screen.href} className={listRowStyles({ className: 'items-start' })}>
              <Badge tone="accent" className="mt-0.5 shrink-0">
                {screen.number}
              </Badge>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={typographyStyles({ variant: 'fieldTitle' })}>{screen.name}</span>
                <span className={typographyStyles({ variant: 'meta', className: 'break-all' })}>
                  {screen.href}
                </span>
                <span
                  className={typographyStyles({
                    variant: 'meta',
                    className: 'text-content-secondary',
                  })}
                >
                  {screen.way}
                </span>
              </span>
            </Link>
            {screen.states && (
              <span className="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-3 pl-16">
                {screen.states.map((state) => (
                  <Link
                    key={state.href}
                    href={state.href}
                    className={typographyStyles({
                      variant: 'label',
                      className: 'text-link-fg-current underline underline-offset-2',
                    })}
                  >
                    {state.label}
                  </Link>
                ))}
              </span>
            )}
          </li>
        ))}
      </ListGroup>

      <ListGroup heading="이어지는 흐름">
        {SHOWCASE_FLOWS.map((flow) => (
          <li key={flow.name}>
            <Link href={flow.href} className={listRowStyles({ className: 'items-start' })}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className={typographyStyles({ variant: 'fieldTitle' })}>{flow.name}</span>
                <span
                  className={typographyStyles({
                    variant: 'meta',
                    className: 'text-content-secondary',
                  })}
                >
                  {flow.steps}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ListGroup>

      <section className="flex flex-col gap-2">
        <Typography variant="label" as="h2">
          장면
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          {SHOWCASE.scene}
        </Typography>
      </section>
    </main>
  )
}
