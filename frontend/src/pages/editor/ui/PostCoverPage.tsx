import { useTranslation } from 'react-i18next'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { displayTitle, usePost } from '@/entities/post'
import { StageModelRow } from '@/features/configure-model-pair'
import { CoverDrafts, CoverFinish, CoverPrepare, useCoverModelSource } from '@/features/draw-cover'
import { LoadingState, Notice, Typography, WorkspaceHeader, pageStyles } from '@/shared/ui'
import { coverPageCopy } from '../config/cover-i18n'
import { stashGuideStep } from '../model/guide'
import type { CoverStep, coverSearchSchema } from '../model/cover-search'

const STEPS: readonly CoverStep[] = ['prepare', 'drafts', 'finish']

/** `/posts/$slug/cover` — 안3's 표지: 표지 준비 (3-1), 초안 고르기 (3-2) and 마무리 (3-3), one screen
 *  per step, each with its own way back to the one before it. It is a pushed screen of the
 *  writing flow: opened from ①'s 내용 screen it returns there, opened from ⑤ 완성 it returns
 *  there, and nothing is drawn unless the owner presses a run. */
export function PostCoverPage() {
  const { t, i18n } = useTranslation(['covers', 'common'])
  const copy = coverPageCopy[i18n.resolvedLanguage?.startsWith('ko') ? 'ko' : 'en']
  const navigate = useNavigate()
  const { slug = '' } = useParams({ strict: false })
  const search = useSearch({ strict: false }) as ReturnType<typeof coverSearchSchema>
  const step: CoverStep = search.step ?? 'prepare'
  const fromFinish = search.from === 'finish'
  const { post, isPending, failure } = usePost(slug)
  const coverModel = useCoverModelSource()

  const toEditor = async () => {
    // Back on ①, the editor opens on 내용 — where 표지 준비 was pressed — rather than on the
    // summary a returning draft otherwise opens on.
    if (!fromFinish) stashGuideStep(slug, 'details')
    await navigate({ to: '/posts/$slug', params: { slug } })
  }
  const toStep = (next: CoverStep) =>
    void navigate({
      to: '/posts/$slug/cover',
      params: { slug },
      search: { step: next, from: search.from },
    })
  const previous = STEPS[STEPS.indexOf(step) - 1]
  const back =
    previous && !(fromFinish && step === 'finish')
      ? {
          href: `/posts/${encodeURIComponent(slug)}/cover?step=${previous}`,
          label: copy.steps[previous],
          onReturn: () => toStep(previous),
        }
      : {
          href: `/posts/${encodeURIComponent(slug)}`,
          label: fromFinish ? copy.finish : copy.details,
          onReturn: toEditor,
        }

  if (failure)
    return (
      <main className={pageStyles({ width: 'prose', className: 'pt-3 sm:pt-6' })}>
        <WorkspaceHeader returnTo={back} contextTitle={copy.steps[step]} />
        <Notice tone="danger" role="alert" className="mt-6">
          {copy.notFound}
        </Notice>
      </main>
    )
  // While the post loads its title is not known yet; the screen holds its place.
  if (isPending || !post)
    return (
      <main className={pageStyles({ width: 'prose', className: 'pt-3 sm:pt-6' })}>
        <WorkspaceHeader returnTo={back} contextTitle={copy.steps[step]} />
        <LoadingState
          variant="form"
          label={t('state.loading', { ns: 'common' })}
          className="mt-6"
        />
      </main>
    )

  const workingTitle = post.title
  const title = fromFinish ? post.content?.title || post.title : workingTitle
  const trail = [displayTitle(post), fromFinish ? copy.finish : copy.details, copy.steps[step]]
  return (
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col pt-3 pb-16 sm:pt-6',
      })}
    >
      <WorkspaceHeader returnTo={back} contextTitle={copy.steps[step]} />
      <Typography variant="meta" as="p" className="mt-1 truncate px-1">
        {trail.join(' › ')}
      </Typography>
      <Typography variant="eyebrow" as="p" className="mt-6">
        {copy.position(STEPS.indexOf(step) + 1, STEPS.length)}
      </Typography>
      <Typography variant="stepTitle" as="h1" className="mt-1 mb-6">
        {copy.steps[step]}
      </Typography>
      {step === 'prepare' && (
        <CoverPrepare
          slug={slug}
          title={workingTitle}
          sponsored={post.campaign}
          preferredStyleId={search.style}
          newStyleHref={{
            to: '/thumbnails/new',
            search: { post: slug },
          }}
          modelChoice={<StageModelRow source={coverModel} />}
          onDrawn={() => toStep('drafts')}
          onSkip={() => void toEditor()}
        />
      )}
      {step === 'drafts' && (
        <CoverDrafts
          slug={slug}
          title={workingTitle}
          onFinished={() => toStep('finish')}
          onPrepare={() => toStep('prepare')}
        />
      )}
      {step === 'finish' && (
        <CoverFinish
          slug={slug}
          title={title}
          fromFinish={fromFinish}
          onContinue={() => void toEditor()}
          onDrafts={() => toStep('drafts')}
        />
      )}
    </main>
  )
}
