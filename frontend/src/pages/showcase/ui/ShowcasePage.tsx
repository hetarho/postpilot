import { ArrowUpRight } from 'lucide-react'
import {
  ListGroup,
  Typography,
  pageStyles,
  typographyStyles,
  useNavigationContext,
  type NavigationLinkProps,
} from '@/shared/ui'
import { SHOWCASE_FLOWS, SHOWCASE_SCREENS } from '../config/screens'

/** `/showcase` — the comparison hub's first screen for this variant: its name and idea, the axes it
 *  chose, then every screen it adds or changes with the way a user reaches it and a direct link.
 *  A prototype page; it is not part of the product's navigation. */
export function ShowcasePage() {
  // The shell's link moves inside the app, so what was made on one screen is still there on the
  // next; the addresses carry their own query (`?step=`, `?empty=1`).
  const Link = useNavigationContext()?.Link ?? NativeLink
  return (
    <main className={pageStyles({ width: 'wide', className: 'flex flex-1 flex-col pt-4 sm:pt-8' })}>
      <header className="flex max-w-3xl flex-col gap-2">
        <Typography variant="eyebrow" as="p">
          썸네일 · 마켓 비교 — 안 3
        </Typography>
        <Typography variant="largeTitle" as="h1">
          그림 표지와 만드는 법
        </Typography>
        <Typography variant="body" as="p" className="text-content-secondary">
          사진 대신 AI가 그린 그림을 표지로 씁니다. 실제 제품·가게·사람은 그리지 않고, 제목 글자는
          앱이 얹습니다. 마켓(둘러보기)에서는 완성품이 아니라 만드는 법을 무료로 나누고, 받는 사람은
          자기 크레딧으로 새로 그립니다.
        </Typography>
        <ul
          className={typographyStyles({
            variant: 'meta',
            className: 'mt-1 flex flex-wrap gap-x-3 gap-y-1',
          })}
        >
          <li>재료: 완전 생성</li>
          <li>위치: ① 내용에서 가제 뒤 · ⑤에서 제목 확인</li>
          <li>틀: 스타일·분위기 설명</li>
          <li>마켓: 만드는 법 공유</li>
          <li>가져오기: 사본 없이 새로 만듦</li>
          <li>돈: 무료 (그리는 크레딧만)</li>
        </ul>
      </header>

      <ListGroup heading="화면 목록" className="mt-8 max-w-3xl">
        {SHOWCASE_SCREENS.map((screen) => (
          <li key={screen.id} className="flex flex-col gap-2 px-4 py-4">
            <span className="flex items-baseline gap-2">
              <span
                className={typographyStyles({
                  variant: 'label',
                  className: 'text-badge-accent-fg shrink-0',
                })}
              >
                {screen.id}
              </span>
              <Typography variant="fieldTitle" as="span">
                {screen.name}
              </Typography>
            </span>
            <Typography variant="meta" as="p">
              들어오는 길: {screen.path}
            </Typography>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              {screen.links.map((link) => {
                const Anchor = link.reload ? NativeLink : Link
                return (
                  <Anchor
                    key={link.href}
                    href={link.href}
                    className={typographyStyles({
                      variant: 'label',
                      className:
                        'text-content-primary inline-flex min-h-11 items-center gap-1 underline underline-offset-4',
                    })}
                  >
                    {link.label}
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </Anchor>
                )
              })}
            </span>
          </li>
        ))}
      </ListGroup>

      <section aria-labelledby="showcase-flows" className="mt-8 max-w-3xl">
        <Typography variant="groupLabel" as="h2" id="showcase-flows" className="px-4">
          이어지는 흐름
        </Typography>
        <ol className="mt-2 flex list-decimal flex-col gap-2 pl-9">
          {SHOWCASE_FLOWS.map((flow) => (
            <li key={flow}>
              <Typography variant="body" as="span">
                {flow}
              </Typography>
            </li>
          ))}
        </ol>
        <Typography variant="meta" as="p" className="mt-4 px-4">
          AI 실행은 1~2초 뒤 코드로 만든 추상 그림을 돌려주는 가짜이고, 크레딧 숫자도 가짜예요. 새로
          만든 스타일·표지·공개본은 이 탭의 메모리에만 있어 새로고침하면 시드로 돌아가요.
        </Typography>
      </section>
    </main>
  )
}

function NativeLink(props: NavigationLinkProps) {
  return <a {...props} />
}
