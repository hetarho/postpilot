import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearch } from '@tanstack/react-router'
import {
  CoverArt,
  linkableRatio,
  updateCoverRun,
  useCoverFrame,
  useCoverRun,
  useLatestCoverRun,
  usePostCover,
} from '@/entities/cover'
import { usePost } from '@/entities/post'
import { useSession } from '@/entities/session'
import { TickList } from '@/features/check-advertiser-guide'
import {
  CoverFileActions,
  CoverSettlement,
  linkCover,
  perImageCredits,
  rerollDecor,
  saveDecorToFrame,
  useCoverPhotoUrl,
} from '@/features/make-cover'
import {
  Button,
  FieldLabel,
  ListEmptyState,
  Notice,
  PageFrame,
  SegmentedControl,
  StepBar,
  StepBarActions,
  TextField,
  Typography,
  buttonStyles,
} from '@/shared/ui'

/** 4-2 결과: the run's images, one chosen. The decoration alone can be drawn again on one image's
 *  ceiling; the title and the logo are the app's and change for free. A sponsored post adds the
 *  owner's own 광고주 조건 to tick. The chosen decoration can be kept in the frame — the next cover
 *  from it then needs no AI — and the cover is saved as a file or linked to its post. */
export function CoverResultPage() {
  const search = useSearch({ strict: false }) as { run?: string }
  const { t } = useTranslation(['covers', 'common'])
  const latest = useLatestCoverRun()
  const named = useCoverRun(search.run)
  const run = search.run ? named : latest
  const frame = useCoverFrame(run?.frameId)
  const { post } = usePost(run?.postSlug ?? '', { enabled: !!run?.postSlug })
  const linked = usePostCover(run?.postSlug)
  const photoHref = useCoverPhotoUrl(run?.photo)
  const { user } = useSession()
  const titleId = useId()

  if (!run || !frame)
    return (
      <PageFrame width="prose">
        <ListEmptyState>
          <span className="grid justify-items-center gap-3">
            <span>{t('result.none')}</span>
            <Link to="/thumbnails/studio" className={buttonStyles({ variant: 'secondary' })}>
              {t('result.toStudio')}
            </Link>
          </span>
        </ListEmptyState>
      </PageFrame>
    )

  const running = run.status === 'running'
  const result = run.results[run.selected]
  const logo = run.logo ? user?.id : undefined
  const art = (variant: number) => ({
    look: frame.look,
    variant,
    ratio: run.ratio,
    follow: run.follow,
    title: run.title,
    photoHref,
    logo,
  })
  const linkable = !!run.postSlug && linkableRatio(run.ratio)
  const isLinked = !!linked && linked.runId === run.id && linked.variant === result?.variant

  return (
    <PageFrame
      width="prose"
      className="flex flex-1 flex-col pb-0"
      title={
        <Typography variant="title" as="h1" className="text-right">
          {t('result.title', { count: run.count })}
        </Typography>
      }
    >
      <div className="flex flex-col gap-6 pb-6">
        {running || !result ? (
          <div className="grid gap-3">
            <div className="loading-skeleton bg-surface-recessed aspect-[4/3] w-full rounded-lg" />
            <Typography variant="body" as="p" role="status">
              {t('result.running')}
            </Typography>
            <Typography variant="meta" as="p">
              {t('result.runningHelp')}
            </Typography>
          </div>
        ) : (
          <>
            <div className="relative">
              <CoverArt
                {...art(result.variant)}
                label={t('result.label', { index: run.selected + 1 })}
                className={run.reroll?.status === 'running' ? 'opacity-50' : undefined}
              />
              {run.reroll?.status === 'running' && (
                <Typography
                  variant="label"
                  as="p"
                  role="status"
                  className="bg-surface-raised absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full px-4 py-2 shadow-sm"
                >
                  {t('result.rerolling')}
                </Typography>
              )}
            </div>
            {run.results.length > 1 && (
              <SegmentedControl
                value={String(run.selected)}
                onChange={(value) => updateCoverRun(run.id, () => ({ selected: Number(value) }))}
                options={run.results.map((each, index) => ({
                  value: String(index),
                  label: t('result.option', { index: index + 1 }),
                  preview: (
                    <CoverArt
                      {...art(each.variant)}
                      title={undefined}
                      label=""
                      className="pointer-events-none w-14 rounded-md shadow-none"
                    />
                  ),
                }))}
                ariaLabel={t('result.pick')}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {run.status === 'done' && (
                <Button
                  variant="secondary"
                  disabled={run.reroll?.status === 'running'}
                  onClick={() => rerollDecor(run.id)}
                >
                  {t('result.reroll', { count: perImageCredits(run.model.id) })}
                </Button>
              )}
              <Button
                variant="secondary"
                aria-pressed={run.logo}
                onClick={() => updateCoverRun(run.id, (current) => ({ logo: !current.logo }))}
              >
                {t(run.logo ? 'result.logoOff' : 'result.logo')}
              </Button>
            </div>
            <div className="grid gap-2">
              <FieldLabel htmlFor={titleId}>{t('studio.titleField')}</FieldLabel>
              <TextField
                id={titleId}
                value={run.title}
                onChange={(event) => updateCoverRun(run.id, () => ({ title: event.target.value }))}
              />
            </div>
          </>
        )}

        {post?.campaign && (
          <TickList
            legend={t('result.conditions')}
            help={t('result.conditionsHelp')}
            lines={run.conditions}
            onToggle={(line, ticked) =>
              updateCoverRun(run.id, (current) => ({
                conditions: current.conditions.map((each) =>
                  each.line === line ? { ...each, ticked } : each,
                ),
              }))
            }
            add={{
              label: t('result.addCondition'),
              placeholder: t('result.conditionPlaceholder'),
              submitLabel: t('result.addConditionSubmit'),
              onAdd: (line) =>
                updateCoverRun(run.id, (current) => ({
                  conditions: current.conditions.some((each) => each.line === line)
                    ? current.conditions
                    : [...current.conditions, { line, ticked: false }],
                })),
            }}
          />
        )}

        <CoverSettlement run={run} />

        {!running && result && (
          <div className="grid gap-2">
            {run.savedToFrame && frame.savedDecor?.variant === result.variant ? (
              <Notice tone="success" role="status">
                {t('result.decorSaved', { name: frame.name })}
              </Notice>
            ) : (
              <>
                <Button
                  variant="secondary"
                  className="w-fit"
                  onClick={() => saveDecorToFrame(run.id)}
                >
                  {t('result.saveDecor')}
                </Button>
                <Typography variant="meta" as="p">
                  {t('result.saveDecorHelp')}
                </Typography>
              </>
            )}
            {run.ratio === '9:16' && (
              <Typography variant="meta" as="p">
                {t('result.tallFileOnly')}
              </Typography>
            )}
            {!run.postSlug && (
              <Typography variant="meta" as="p">
                {t('result.noPostLink')}
              </Typography>
            )}
          </div>
        )}
      </div>

      <StepBar ariaLabel={t('result.actions')} className="mt-auto">
        {isLinked && run.postSlug && (
          <Notice tone="success" role="status">
            <span className="flex flex-wrap items-center gap-x-3">
              <span>{t('result.linked', { title: post?.title ?? '' })}</span>
              <Link
                to="/posts/$slug"
                params={{ slug: run.postSlug }}
                className="text-notice-success-fg underline"
              >
                {t('result.openPost')}
              </Link>
            </span>
          </Notice>
        )}
        <StepBarActions className="items-start">
          {result && !running && (
            <CoverFileActions
              art={art(result.variant)}
              filename={`${run.postSlug ?? 'cover'}-${run.ratio.replace(':', 'x')}.png`}
              className="min-w-0"
            />
          )}
          <Button
            variant="cta"
            size="hero"
            className="min-w-0 flex-1"
            disabled={!linkable || running || !result || isLinked}
            onClick={() => linkCover(run.id, post?.title ?? '')}
          >
            {isLinked ? t('result.linkedShort') : t('result.link')}
          </Button>
        </StepBarActions>
      </StepBar>
    </PageFrame>
  )
}
