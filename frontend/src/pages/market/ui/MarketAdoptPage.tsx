import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { PartyPopper } from 'lucide-react'
import {
  phraseDecided,
  updateReceived,
  useNetCredits,
  useReceivedTemplate,
  type ReceivedTemplate,
} from '@/entities/market'
import { useMyPlan } from '@/entities/plan'
import { useSession } from '@/entities/session'
import {
  AdoptNameStep,
  AdoptPhrasesStep,
  AdoptQuestionsStep,
  adoptStepReady,
  useSaveAdopted,
} from '@/features/adopt-market-template'
import { StageModelRow } from '@/features/configure-model-pair'
import {
  Notice,
  StepBar,
  StepBarActions,
  StepBarBack,
  StepBarCta,
  StepBarReason,
  StepScreen,
  TitleRow,
  Typography,
  buttonStyles,
  pageStyles,
  typographyStyles,
} from '@/shared/ui'

const STEPS = [1, 2, 3] as const
const STEP_KEYS = { 1: 'one', 2: 'two', 3: 'three' } as const

/** `/market/adopt/$copyId` — 내 것으로 바꾸기 (2-5): a received template becomes the owner's own in
 *  three steps — the empty phrase places, then the questions and photo places, then its name —
 *  and only then is it saved as a template a post can use. Every choice is kept as it is made, so
 *  나중에 이어서 leaves and comes back to the same place. */
export function MarketAdoptPage() {
  const { t } = useTranslation('market')
  const { copyId = '' } = useParams({ strict: false }) as { copyId?: string }
  const { user } = useSession()
  const copy = useReceivedTemplate(user?.id ?? '', copyId)
  if (!copy)
    return (
      <main className={pageStyles({ width: 'prose', className: 'pt-4 sm:pt-8' })}>
        <TitleRow variant="title">
          <Typography variant="title" as="h1">
            {t('page.title')}
          </Typography>
        </TitleRow>
        <Notice tone="danger" role="alert" className="mt-6">
          {t('adoptPage.notFound')}
        </Notice>
      </main>
    )
  return copy.templateId ? <AdoptDone copy={copy} /> : <AdoptFlow copy={copy} />
}

function AdoptFlow({ copy }: { copy: ReceivedTemplate }) {
  const { t } = useTranslation('market')
  const reasonId = useId()
  const navigate = useNavigate()
  const { user } = useSession()
  const { myPlan } = useMyPlan()
  const ownerId = user?.id ?? ''
  const balance = useNetCredits(ownerId, myPlan?.balance.credits)
  const save = useSaveAdopted(user?.id ?? '')
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const step = copy.step
  const ready = adoptStepReady(copy, step)
  // Step 1 says how far the places are decided; the top of the step already says why it waits.
  const reason = ready
    ? ''
    : step === 1
      ? t('adopt.count', {
          done: copy.phrases.filter(phraseDecided).length,
          total: copy.phrases.length,
        })
      : t('adopt.nameRequired')
  const go = (next: ReceivedTemplate['step']) => {
    setDirection(next > step ? 'forward' : 'back')
    updateReceived(ownerId, copy.id, { step: next })
  }
  return (
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col pt-4 pb-0 sm:pt-8',
      })}
    >
      <TitleRow variant="title">
        <span className="flex flex-col">
          <Typography variant="meta" as="span">
            {copy.itemName}
          </Typography>
          <Typography variant="title" as="h1">
            {t('adopt.step', { step })} {t(`adopt.steps.${STEP_KEYS[step]}`)}
          </Typography>
        </span>
      </TitleRow>
      <ol aria-label={t('adoptPage.progress')} className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {STEPS.map((each) => (
          <li
            key={each}
            aria-current={each === step ? 'step' : undefined}
            className={typographyStyles({
              variant: 'meta',
              className: each === step ? 'text-link-fg-current' : undefined,
            })}
          >
            {t('adopt.step', { step: each })} {t(`adopt.steps.${STEP_KEYS[each]}`)}
          </li>
        ))}
      </ol>
      <StepScreen
        key={step}
        direction={direction}
        title={t(`adopt.steps.${STEP_KEYS[step]}`)}
        className="mt-6 pb-8 [&>h2]:sr-only"
      >
        {step === 1 && (
          <AdoptPhrasesStep
            copy={copy}
            balance={balance}
            modelRow={<StageModelRow stage="write" />}
          />
        )}
        {step === 2 && <AdoptQuestionsStep copy={copy} />}
        {step === 3 && <AdoptNameStep copy={copy} />}
        {save.failed && (
          <Notice tone="danger" role="alert" className="mt-4">
            {t('adopt.saveFailed')}
          </Notice>
        )}
      </StepScreen>
      <StepBar>
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions
          back={
            step > 1 ? (
              <StepBarBack label={t('adopt.back')} onClick={() => go((step - 1) as 1 | 2)} />
            ) : undefined
          }
        >
          <Link to="/templates" className={buttonStyles({ variant: 'secondary' })}>
            {t('adopt.later')}
          </Link>
          {step < 3 ? (
            <StepBarCta
              forward
              disabled={!ready}
              aria-describedby={reason ? reasonId : undefined}
              onClick={() => go((step + 1) as 2 | 3)}
            >
              {t('adopt.next')}
            </StepBarCta>
          ) : (
            <StepBarCta
              disabled={!ready}
              pending={save.pending}
              aria-describedby={reason ? reasonId : undefined}
              onClick={async () => {
                const templateId = await save.save(copy).catch(() => '')
                if (templateId)
                  void navigate({ to: '/market/adopt/$copyId', params: { copyId: copy.id } })
              }}
            >
              {t('adopt.save')}
            </StepBarCta>
          )}
        </StepBarActions>
      </StepBar>
    </main>
  )
}

/** The copy is now one of the owner's templates: the ways on — write with it, open it, or go back
 *  to the shelf. */
function AdoptDone({ copy }: { copy: ReceivedTemplate }) {
  const { t } = useTranslation('market')
  return (
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col gap-5 pt-4 sm:pt-8',
      })}
    >
      <TitleRow variant="title">
        <Typography variant="meta" as="span">
          {copy.itemName}
        </Typography>
      </TitleRow>
      <div className="mt-4 flex items-center gap-4">
        <span
          aria-hidden="true"
          className="bg-badge-accent-bg text-badge-accent-fg flex size-14 shrink-0 items-center justify-center rounded-full"
        >
          <PartyPopper className="size-7" />
        </span>
        <Typography variant="stepTitle" as="h1">
          {t('adopt.savedTitle', { name: copy.finalName })}
        </Typography>
      </div>
      <Typography variant="body" as="p" className="text-content-secondary">
        {t('adopt.savedBody')}
      </Typography>
      <div className="flex flex-wrap gap-2">
        <Link
          to="/posts/new"
          search={{ template: copy.templateId }}
          className={buttonStyles({ variant: 'cta' })}
        >
          {t('adopt.write')}
        </Link>
        <Link
          to="/templates/$templateId"
          params={{ templateId: copy.templateId ?? '' }}
          className={buttonStyles({ variant: 'secondary' })}
        >
          {t('adopt.open')}
        </Link>
        <Link to="/market" className={buttonStyles({ variant: 'ghost' })}>
          {t('adopt.market')}
        </Link>
      </div>
    </main>
  )
}
