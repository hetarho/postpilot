import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { Ellipsis, X } from 'lucide-react'
import { GuidelineDirectory } from '@/widgets/guideline-directory'
import {
  isPublished,
  postReturnDestination,
  rememberPostEntry,
  readPostReturnContext,
  retainMintedPostEntry,
  markPostHistoryReturn,
  type PostDraft,
  type PostTemplateAnswer,
  POST_LIST_PATH,
} from '@/entities/post'
import { useSession } from '@/entities/session'
import { noTemplateLabel, rememberLastTemplate, useTemplates } from '@/entities/template'
import type { Voice } from '@/entities/voice'
import {
  discardContentQueue,
  flushContentQueue,
  useCaretHandoff,
} from '@/features/edit-post-content'
import { DeletePostButton } from '@/features/delete-post'
import { InspectWritingRequestAction } from '@/features/inspect-writing-request'
import { discardDraftQueue, useAutosave } from '@/features/save-draft'
import { useBriefMirror, type GenerationMode } from '@/features/generate-post'
import {
  TemplateAnswerFields,
  answerFields,
  firstEnabledAnswer,
  missingRequiredAnswers,
  toAnswerPatch,
  withAnswer,
} from '@/features/fill-template-answers'
import {
  ActionMenu,
  GuideProgress,
  Button,
  Sheet,
  WorkspaceHeader,
  ChoiceButton,
  type PopoverHandle,
  pageStyles,
  Typography,
} from '@/shared/ui'
import { editorNavigationCopy } from '../config/i18n'
import {
  GUIDE_STEPS,
  guideSteps,
  initialGuideStep,
  peekGuideStep,
  stashGuideStep,
  takeGuideStep,
  stashGuidelinesRequest,
  peekGuidelinesRequest,
  takeGuidelinesRequest,
  type GuideStep,
} from '../model/guide'
import { laterStep, rememberStep, rememberedStep } from '../model/stepMemory'
import { editorSteps, stepForPost, type EditorStep } from '../model/steps'
import { useDraftAssignments } from '../model/useDraftAssignments'
import { useDraftSteps } from '../model/useDraftSteps'
import { useEditorJob } from '../model/useEditorJob'
import { EditorPhotos } from './EditorPhotos'
import { EditorProgressBar, EditorStatusLine } from './EditorStatus'
import { useEditorChoices } from './EditorDockHeader'
import { EditorGuide } from './EditorGuide'
import { EditorReview } from './EditorReview'
import { EditorVoiceWarning } from './EditorVoiceWarning'
import { LifecycleSteps } from './LifecycleSteps'
import { MemoField } from './MemoField'
import { TitleField } from './TitleField'
import { CampaignMaterial } from './CampaignMaterial'
import { CampaignTracker } from './CampaignTracker'

interface DraftEditorProps {
  /** The saved post being edited, or undefined for a draft the server has not created
   *  yet (`/posts/new`). */
  post?: PostDraft
  /** The account's 기본, which a draft with no post yet starts in — resolved by the route before
   *  this mounts, so the picker is seeded once with the right answer; undefined when there is
   *  none, which starts the draft on 말투 없음 (POST-101). Ignored for an existing post, whose
   *  voice is its own. */
  defaultVoice?: Pick<Voice, 'id' | 'made'>
  /** A template the wizard opened from ①'s 템플릿 picker just saved (TMPL-32): assigned once
   *  through the ordinary assignment, then dropped from the address. */
  handedTemplate?: string
  /** The template the owner last specified (`lastTemplate`, already checked against the
   *  directory, '' for 없음), which a draft with no post yet starts on unless the wizard handed
   *  one. Still only a starting point: the 템플릿 step changes it like any other. */
  lastTemplate?: string
}

/** Title + memo, autosaved, plus the post's lifecycle presented as three steps. The screen the
 *  whole input side of the product hangs off (PRD F-2).
 *
 *  The steps are PANELS, not routes: one mounted editor per slug, so a step change cannot remount
 *  the component and strand a queued save (tech/draft-autosave). Title, memo, photos and the mint
 *  plumbing therefore stay outside the panels — they are the post's identity, not one step's work. */
export function DraftEditor({
  post,
  defaultVoice,
  handedTemplate,
  lastTemplate = '',
}: DraftEditorProps) {
  const { t, i18n } = useTranslation('posts')
  const navigate = useNavigate()
  const { user } = useSession()
  const ownerId = user?.id ?? ''
  const copy = editorNavigationCopy[i18n.resolvedLanguage?.startsWith('ko') ? 'ko' : 'en']
  const returnTo = useMemo(() => postReturnDestination(ownerId, post?.slug), [ownerId, post?.slug])
  const returnLabel = returnTo.path === '/my' ? copy.mine : copy.home
  useLayoutEffect(() => {
    if (!post && !readPostReturnContext(ownerId))
      rememberPostEntry(ownerId, {
        path: POST_LIST_PATH,
        section: 'post',
        filters: {},
        scrollY: 0,
        targetId: 'new',
      })
  }, [ownerId, post])
  // Both fields are textareas: a Korean title fits ~14 characters across a 360px screen at the
  // display size, and a single-line input would scroll the rest of it out of a field that has no
  // well to show it scrolled (THEME-8 — the title is one of the largest things on the
  // screen, so it wraps instead).
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const memoRef = useRef<HTMLTextAreaElement>(null)
  const firstAnswerRef = useRef<HTMLTextAreaElement>(null)
  const caretFields = useMemo(() => ({ title: titleRef, memo: memoRef }), [])
  const caret = useCaretHandoff(post?.slug, caretFields)

  const assignments = useDraftAssignments(
    post,
    defaultVoice,
    post ? '' : handedTemplate || lastTemplate,
  )
  const { voiceId, templateId, targetLanguage } = assignments

  // Which writing screen is up. It crosses the mint's remount through a stash,
  // the way the caret does, so the first saved input never throws the owner elsewhere. A new draft
  // the template wizard handed a template to opens on 템플릿 with it chosen — the wizard was opened
  // from the new post's offer, and 템플릿 is where the owner sees what they made (TMPL-32).
  const [guide, setGuide] = useState<GuideStep>(
    () =>
      peekGuideStep(post?.slug) ?? (!post && handedTemplate ? 'template' : initialGuideStep(post)),
  )
  const [resumeGuidelines] = useState(() =>
    post?.slug ? peekGuidelinesRequest(ownerId, post.slug) : false,
  )
  const [guidelinesOpen, setGuidelinesOpen] = useState(resumeGuidelines)
  const guidelineOpening = useRef<'idle' | 'flushing' | 'minted'>('idle')
  const guidelinesButton = useRef<HTMLButtonElement>(null)
  const guidelinesOpenRef = useRef(guidelinesOpen)
  const guideRef = useRef(guide)
  useLayoutEffect(() => {
    takeGuideStep(post?.slug)
  }, [post?.slug])
  useEffect(() => {
    guideRef.current = guide
    guidelinesOpenRef.current = guidelinesOpen
  }, [guide, guidelinesOpen])
  useLayoutEffect(() => {
    if (resumeGuidelines && post?.slug && takeGuidelinesRequest(ownerId, post.slug)) {
      guidelinesButton.current?.focus({ preventScroll: true })
    }
  }, [resumeGuidelines, ownerId, post?.slug])
  useEffect(
    () => () => {
      if (post?.slug && guidelinesOpenRef.current) stashGuideStep(post.slug, guideRef.current)
    },
    [post?.slug],
  )

  // ①'s text and its lock are the autosave's (POST-86); the page only lays the SELECTED template's
  // fields over it (POST-62).
  const { templates } = useTemplates(ownerId)
  const selectedTemplate = templates.find((candidate) => candidate.id === templateId)
  const answerPatch = useCallback(
    (answers: readonly PostTemplateAnswer[]) =>
      toAnswerPatch(answerFields(selectedTemplate, answers)),
    [selectedTemplate],
  )
  // The slug a save minted before its address swap reaches `post`, for a return that reads it.
  const mintedSlug = useRef<string | undefined>(undefined)
  const autosave = useAutosave({
    post,
    answerPatch,
    voiceId,
    templateId,
    targetLanguage,
    onMinted: (slug) => {
      mintedSlug.current = slug
      caret.stash(slug)
      stashGuideStep(slug, guideRef.current)
      retainMintedPostEntry(ownerId, slug)
      // Replace the unminted address without changing its creation/history context. The scroll
      // stays: the mint is an edit’s side effect, and a router reset would move the input
      // away from the owner.
      if (
        (guidelineOpening.current === 'flushing' || guidelinesOpen) &&
        guideRef.current === 'review'
      ) {
        guidelineOpening.current = 'minted'
        stashGuidelinesRequest(ownerId, slug)
      }
      void navigate({ to: '/posts/$slug', params: { slug }, replace: true, resetScroll: false })
    },
  })
  // A template the wizard handed back is assigned once, through the same assignment the picker
  // uses, and then dropped from the address so a reload or Back cannot assign it again (TMPL-32).
  // An unsaved draft already started on it (useDraftAssignments).
  const handled = useRef(false)
  const { assignTemplate } = autosave
  const postSlug = post?.slug
  const postTemplateId = post?.template.id
  useEffect(() => {
    if (!handedTemplate || handled.current) return
    handled.current = true
    // Made from the 템플릿 question and put on this post, it is the one last specified.
    rememberLastTemplate(ownerId, handedTemplate)
    if (postSlug) {
      if (postTemplateId !== handedTemplate)
        void assignTemplate(handedTemplate).catch(() => undefined)
      void navigate({
        to: '/posts/$slug',
        params: { slug: postSlug },
        search: {},
        replace: true,
        resetScroll: false,
      })
    } else void navigate({ to: '/posts/new', search: {}, replace: true, resetScroll: false })
  }, [handedTemplate, postSlug, postTemplateId, assignTemplate, navigate, ownerId])
  // The patch carries every field the template declares, so reading it back gives the same fields.
  const fields = useMemo(
    () => answerFields(selectedTemplate, autosave.answers),
    [selectedTemplate, autosave.answers],
  )
  const published = post ? isPublished(post) : false

  // The durable job is watched HERE, not inside the step panels: the page-top status region
  // reports it and the panels act on it, and one poll has to serve both ([I5]).
  const jobView = useEditorJob(post)
  // ②'s run card has a bar of its own; while it is in view the page-top one fades out (POST-45).
  const [writingCardShown, setWritingCardShown] = useState(false)
  const [inspectionSlot, setInspectionSlot] = useState<HTMLSpanElement | null>(null)

  // The step lives here, above the fields, because the bar that switches it is the first thing
  // on the screen — the post's lifecycle is what you navigate before you read anything else.
  const { step, select: setStep } = useDraftSteps({
    status: post?.status ?? '',
    hasObservations: Boolean(post?.observations.length),
    hasStoryline: Boolean(post?.storyline),
    remembered: rememberedStep(ownerId, post?.slug),
  })
  useEffect(() => {
    if (postSlug) rememberStep(ownerId, postSlug, step)
  }, [ownerId, postSlug, step])
  // ONE row of steps from the first question to the finished post (종류 … 확인 · 관찰 · 스토리라인 ·
  // 다듬기 · 완성), drawn the way every guided flow draws its steps (GuideProgress): ① 생성's
  // questions are its first screens, and the lifecycle's stations follow them.
  const furthest = laterStep(
    post
      ? stepForPost({
          status: post.status,
          hasObservations: post.observations.length > 0,
          hasStoryline: Boolean(post.storyline),
        })
      : 'generate',
    rememberedStep(ownerId, post?.slug),
  )
  const writingSteps: readonly { value: string; label: string }[] = editorSteps().filter(
    (each) => each.value !== 'generate',
  )
  const flowSteps = [...guideSteps(autosave.campaign.on), ...writingSteps]
  const flowCurrent: string = step === 'generate' ? guide : step
  const isGuideStep = (value: string): value is GuideStep =>
    (GUIDE_STEPS as readonly string[]).includes(value)
  const selectFlowStep = (value: string) => {
    if (isGuideStep(value)) {
      if (step !== 'generate') setStep('generate')
      setGuide(value)
    } else setStep(value as EditorStep)
    window.scrollTo(0, 0)
  }
  // A screen whose answers a later one needs holds its 다음 and every jump past it: 내용 while a
  // template's required field is empty, rather than a refusal only at 생성.
  const missingAnswers = missingRequiredAnswers(fields)
  const guideHeld: Partial<Record<GuideStep, string>> =
    missingAnswers.length > 0
      ? { details: t('editor.answers.requiredSummary', { fields: missingAnswers.join(', ') }) }
      : {}
  const canEnterFlowStep = (value: string) => {
    const from = flowSteps.findIndex((each) => each.value === flowCurrent)
    const to = flowSteps.findIndex((each) => each.value === value)
    if (!isGuideStep(value) && !post) return false
    return !flowSteps
      .slice(Math.max(0, from), to)
      .some((each) => isGuideStep(each.value) && guideHeld[each.value])
  }
  // 요청 기술 보기 and 글 삭제하기 sit in the top row's ⋯ menu; each row raises its action once.
  const [inspectionSignal, setInspectionSignal] = useState(0)
  const [deleteSignal, setDeleteSignal] = useState(0)
  const previousStep = useRef(step)
  useLayoutEffect(() => {
    if (previousStep.current !== 'finish' && step === 'finish') window.scrollTo(0, 0)
    previousStep.current = step
  }, [step])
  const [showRequiredErrors, setShowRequiredErrors] = useState(false)
  const checkRequiredAnswers = () => {
    if (missingRequiredAnswers(fields).length === 0) return true
    setShowRequiredErrors(true)
    setStep('generate')
    setGuide('details')
    // The field lives on ①'s 내용 screen, which may have to mount again first.
    window.setTimeout(() => {
      document.querySelector<HTMLTextAreaElement>('[data-required-answer-missing="true"]')?.focus()
    }, 0)
    return false
  }

  // The brief widget SETS the target length and the tag count while the generate action SENDS
  // them from another layer, so the screen they both hang off owns the values.
  const brief = useBriefMirror(post)
  const inspectionContext = JSON.stringify([
    autosave.title,
    autosave.memo,
    autosave.answers,
    autosave.storyline,
    voiceId,
    templateId,
    targetLanguage,
    brief.targetLength,
    brief.tagCount,
  ])
  const inspectionSourcePending = Boolean(
    post &&
    (autosave.title !== post.title ||
      autosave.memo !== post.memo ||
      JSON.stringify(toAnswerPatch(fields)) !==
        JSON.stringify(toAnswerPatch(answerFields(selectedTemplate, post.templateAnswers))) ||
      JSON.stringify(autosave.storyline) !== JSON.stringify(post.storyline?.paragraphs) ||
      voiceId !== (post.voice?.id ?? '') ||
      templateId !== post.template.id ||
      targetLanguage !== post.targetLanguage ||
      brief.targetLength !== post.targetLength ||
      brief.tagCount !== post.tagCount),
  )
  const briefRef = useRef<PopoverHandle>(null)
  // The run a press of 생성 or A/B 비교 was refused for, while the brief that press opened is up:
  // the brief marks what that run is missing. The count restarts the marked fields' shake.
  const [briefRefusal, setBriefRefusal] = useState<{ mode: GenerationMode; count: number }>()
  // The brief lives on 확인. A press refused anywhere else first brings that screen up, then
  // opens the brief once it has mounted.
  const [briefPending, setBriefPending] = useState(false)
  const openBriefFor = (mode: GenerationMode) => {
    setBriefRefusal((previous) => ({ mode, count: (previous?.count ?? 0) + 1 }))
    if (step === 'generate' && guide === 'review' && briefRef.current) briefRef.current.open()
    else {
      setStep('generate')
      setGuide('review')
      setBriefPending(true)
    }
  }
  useEffect(() => {
    if (!briefPending || !briefRef.current) return
    setBriefPending(false)
    briefRef.current.open()
  }, [briefPending, guide, step])

  const titleField = (
    <TitleField
      value={autosave.title}
      onChange={autosave.setTitle}
      fieldRef={titleRef}
      nextRef={firstEnabledAnswer(fields) ? firstAnswerRef : titleRef}
      readOnly={published}
    />
  )
  const memoField = (
    <MemoField
      value={autosave.memo}
      onChange={autosave.setMemo}
      fieldRef={memoRef}
      readOnly={published}
    />
  )
  const answerFieldsPanel = (
    <TemplateAnswerFields
      fields={fields}
      showRequiredErrors={showRequiredErrors}
      firstFieldRef={firstAnswerRef}
      disabled={published}
      onChange={(label, change) =>
        autosave.setAnswers(toAnswerPatch(withAnswer(fields, label, change)))
      }
    />
  )
  // Both exits to a voice (growing one, opening one just made) save first and carry the post as
  // the voice's ←. A refused flush does not leave: the save status explains it. Never mints a draft.
  const leaveForVoice = (voiceId: string, extra: { learn?: 'chat' }) => {
    void autosave
      .flush()
      .then(async () => {
        if (post) await flushContentQueue(post.slug)
        // The slug the flush left the draft with, or `new` while nothing was ever saved.
        await navigate({
          to: '/voices/$voiceId/materials',
          params: { voiceId },
          search: { ...extra, post: post?.slug ?? mintedSlug.current ?? 'new' },
        })
      })
      .catch(() => {
        /* The draft/content save status retains and explains a refusal. */
      })
  }
  const choices = useEditorChoices({
    briefRef,
    post,
    ownerId,
    voiceId,
    templateId,
    targetLanguage,
    targetLength: brief.targetLength,
    tagCount: brief.tagCount,
    onVoiceSelect: post ? autosave.reassign : assignments.setVoiceId,
    onGrowVoice: (voiceId) => leaveForVoice(voiceId, { learn: 'chat' }),
    // A voice made from here opens with this post as its ←, like one continued from it.
    onVoiceCreated: (voiceId) => leaveForVoice(voiceId, {}),
    // The template specified here is the one the next new post starts on, 없음 included; a
    // refused assignment specified nothing.
    onTemplateSelect: (templateId: string) => {
      if (!post) {
        assignments.setTemplateId(templateId)
        rememberLastTemplate(ownerId, templateId)
        return
      }
      return autosave
        .assignTemplate(templateId)
        .then(() => rememberLastTemplate(ownerId, templateId))
    },
    onTemplateCreate: () => {
      void autosave
        .flush()
        .then(async () => {
          const slug = await autosave.ensureSlug()
          // Back from the wizard, or saved there, the owner returns to the screen they left —
          // the template question, now with the new template to pick — not to the summary a
          // returning draft otherwise opens on.
          stashGuideStep(slug, 'template')
          await navigate({ to: '/templates/new', search: { post: slug } })
        })
        .catch(() => {
          /* The autosave status explains a save refusal. */
        })
    },
    onTargetLanguageSelect: post ? autosave.assignTargetLanguage : assignments.setTargetLanguage,
    onBriefSaved: (set) => {
      brief.setTargetLength(set.targetLength)
      brief.setTagCount(set.tagCount)
    },
    refusal: briefRefusal,
    onBriefClosed: () => setBriefRefusal(undefined),
    writingTest: {
      href: post ? `/tests?sourcePost=${encodeURIComponent(post.slug)}` : '/tests',
      onOpen: async () => {
        await autosave.flush()
        const slug = await autosave.ensureSlug()
        await flushContentQueue(slug)
        await navigate({ href: `/tests?sourcePost=${encodeURIComponent(slug)}` })
      },
    },
  })

  const openGuidelines = async () => {
    if (guidelineOpening.current !== 'idle') return
    guidelineOpening.current = 'flushing'
    try {
      await autosave.flush()
      if (guidelineOpening.current === 'flushing') {
        guidelineOpening.current = 'idle'
        if (guideRef.current === 'review') setGuidelinesOpen(true)
      }
    } catch {
      guidelineOpening.current = 'idle'
      // The autosave status retains and explains a save refusal.
    }
  }

  // Each writing screen holds one task; the summary links back to every input.
  const guideScreens: Record<GuideStep, ReactNode> = {
    kind: (
      <div role="group" aria-label={t('guide.questions.kind')} className="mt-6 space-y-3">
        <ChoiceButton
          title={t('guide.sponsored')}
          description={t('guide.sponsoredHelp')}
          selected={autosave.campaign.on}
          disabled={published}
          onClick={() => autosave.setCampaign({ ...autosave.campaign, on: true })}
        />
        <ChoiceButton
          title={t('guide.selfPaid')}
          description={t('guide.selfPaidHelp')}
          selected={!autosave.campaign.on}
          disabled={published}
          onClick={() => autosave.setCampaign({ ...autosave.campaign, on: false })}
        />
      </div>
    ),
    requirements: (
      <CampaignMaterial
        guide={autosave.campaign.guide}
        refusal={autosave.campaignRefusal}
        readOnly={published}
        onChange={(guide) => autosave.setCampaign({ ...autosave.campaign, guide })}
      />
    ),
    story: (
      <div className="mt-6">
        <Typography variant="body" as="p" className="mb-4">
          {t('guide.memoHelp')}
        </Typography>
        {memoField}
      </div>
    ),
    template: (
      <div className="mt-6">
        <Typography variant="body" as="p" className="mb-4">
          {t('guide.templateHelp')}
        </Typography>
        {choices.template}
      </div>
    ),
    photos: (
      <div className="mt-4">
        <EditorPhotos post={post} ensureSlug={autosave.ensureSlug} />
      </div>
    ),
    details: (
      <div className="mt-2 flex flex-col">
        {titleField}
        <Typography variant="meta" as="p" className="mt-2">
          {t('guide.titleHelp')}
        </Typography>
        {fields.length > 0 ? (
          <>
            <Typography variant="label" as="p" className="mt-5">
              {selectedTemplate?.name}
            </Typography>
            {answerFieldsPanel}
          </>
        ) : (
          <Typography variant="body" as="p" className="mt-6">
            {t(templateId ? 'guide.noFields' : 'guide.withoutTemplateFields')}
          </Typography>
        )}
      </div>
    ),
    review: (
      <EditorReview
        post={post}
        ownerId={ownerId}
        sponsored={autosave.campaign.on}
        memo={autosave.memo}
        title={autosave.title}
        templateName={selectedTemplate?.name || post?.template.name || noTemplateLabel()}
        voice={choices.voice}
        voiceWarning={
          post ? (
            <EditorVoiceWarning ownerId={ownerId} voice={post.voice} postSlug={post.slug} />
          ) : undefined
        }
        brief={choices.brief}
        onGo={setGuide}
        onOpenGuidelines={() => void openGuidelines()}
        guidelinesButtonRef={guidelinesButton}
      />
    ),
  }
  const renderGuide = (slots?: { actions: (back: ReactNode) => ReactNode; notice: ReactNode }) => (
    <EditorGuide
      step={guide}
      held={guideHeld}
      flowTotal={flowSteps.length}
      sponsored={autosave.campaign.on}
      closingHasText={Boolean(autosave.memo.trim())}
      tracker={
        autosave.campaign.on && guide !== 'kind' && guide !== 'requirements' ? (
          <CampaignTracker
            guide={autosave.campaign.guide}
            photoCount={post?.images.length ?? 0}
            title={autosave.title}
            memo={autosave.memo}
            answers={fields}
            step={guide}
            onEdit={() => setGuide('requirements')}
          />
        ) : undefined
      }
      onStepChange={setGuide}
      screens={guideScreens}
      actions={slots?.actions}
      notice={guide === 'review' ? slots?.notice : undefined}
    />
  )

  return (
    // Guide: the whole flow sits in one comfortable centred column, phone and desk alike, and the
    // guided bar meets the screen's bottom edge (no page padding under it).
    <main
      className={pageStyles({
        width: 'prose',
        className: 'flex flex-1 flex-col pt-3 pb-0 sm:pt-6 sm:pb-0',
      })}
    >
      {/* First child of the flow on template: a sticky box can only be pinned by the box it sits
          in, and this one has to hold the page's top edge while a draft thousands of pixels tall
          scrolls past it. It adds no layout height. */}
      <EditorProgressBar job={jobView.job} muted={writingCardShown} />
      {/* The 가제 is an editable field on the 내용 screen; this mirrors its value into the document
          outline on every screen, without a second field or tab stop. */}
      <Typography variant="display" className="sr-only">
        {autosave.title.trim() || t('editor.titlePlaceholder')}
      </Typography>
      <WorkspaceHeader
        returnTo={{
          href: returnTo.href,
          label: returnLabel,
          onReturn: () =>
            autosave
              .flush()
              .then(async () => {
                if (post) markPostHistoryReturn(ownerId, post.slug)
                await navigate({ href: returnTo.href })
                window.requestAnimationFrame(() => window.scrollTo(0, returnTo.scrollY))
              })
              .catch(() => {
                /* The autosave's status region exposes the refusal. */
              }),
        }}
        contextTitle={copy.location}
        actions={
          <>
            <ActionMenu
              label={t('editor.more')}
              triggerVariant="ghost"
              triggerGlyph={<Ellipsis aria-hidden="true" className="size-5" />}
              items={[
                {
                  id: 'inspect',
                  label: t('open', { ns: 'requestInspection' }),
                  onSelect: () => setInspectionSignal((count) => count + 1),
                },
                {
                  id: 'delete',
                  label: t('editor.delete.trigger'),
                  disabledReason: post ? undefined : t('editor.deleteUnsaved'),
                  onSelect: () => setDeleteSignal((count) => count + 1),
                },
              ]}
            />
            {post ? (
              <>
                {/* 요청 기술 보기 is drawn here by the lifecycle that knows its target. */}
                <span ref={setInspectionSlot} className="contents" />
                <DeletePostButton
                  post={post}
                  returnTo={returnTo}
                  openSignal={deleteSignal}
                  onDeleted={() => {
                    discardDraftQueue(post.slug)
                    discardContentQueue(post.slug)
                    markPostHistoryReturn(ownerId, post.slug)
                  }}
                />
              </>
            ) : (
              // There is no request to read until the draft is saved; the sheet says so.
              ownerId && (
                <InspectWritingRequestAction
                  target={null}
                  blockedReason={t('unsavedSource', { ns: 'requestInspection' })}
                  openSignal={inspectionSignal}
                />
              )
            )}
          </>
        }
        status={
          <EditorStatusLine
            job={jobView.job}
            saveState={autosave.state}
            status={post?.status ?? ''}
            photoCount={post?.images.length ?? 0}
            videoCount={post?.videos.length ?? 0}
            className="order-last w-full overflow-visible px-1 break-words text-clip whitespace-normal sm:text-right"
          />
        }
      />

      <GuideProgress
        steps={flowSteps}
        current={flowCurrent}
        onSelect={selectFlowStep}
        reached={furthest === 'generate' ? undefined : furthest}
        canEnter={canEnterFlowStep}
        ariaLabel={t('editor.stepAria')}
        className="mt-2"
      />
      {post ? (
        <LifecycleSteps
          post={post}
          ownerId={ownerId}
          step={step}
          onStepChange={setStep}
          renderGuide={renderGuide}
          onOpenBrief={openBriefFor}
          targetLength={brief.targetLength}
          onTitleFinalized={autosave.setTitle}
          beforeStart={autosave.flush}
          clipMaterial={{ title: autosave.title, memo: autosave.memo }}
          checkRequiredAnswers={checkRequiredAnswers}
          jobView={jobView}
          storyline={{
            paragraphs: autosave.storyline,
            onChange: autosave.setStoryline,
            saveState: autosave.state,
          }}
          observations={{
            edits: autosave.observationEdits,
            onEdit: autosave.setObservationEdit,
          }}
          onRunCardShown={setWritingCardShown}
          campaign={{
            on: autosave.campaign.on,
            guide: autosave.campaign.guide,
            ticks: autosave.campaign.ticks,
            readOnly: published,
            onTicksChange: (ticks) => autosave.setCampaign({ ...autosave.campaign, ticks }),
          }}
          inspection={{ contextKey: inspectionContext, sourcePending: inspectionSourcePending }}
          inspectionSlot={inspectionSlot}
          inspectionSignal={inspectionSignal}
        />
      ) : (
        // No lifecycle yet: the same guided screens, with no 생성 until the first save has made a
        // post to start a run on.
        <div className="flex flex-1 flex-col">{renderGuide()}</div>
      )}
      {choices.sheet}
      <Sheet
        open={guidelinesOpen}
        label={t('guide.summary.guidelines')}
        onClose={() => setGuidelinesOpen(false)}
        size="wide"
        header={
          <div className="flex items-center justify-between gap-3">
            <Typography as="h2" variant="title">
              {t('guide.summary.guidelines')}
            </Typography>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('action.close', { ns: 'common' })}
              onClick={() => setGuidelinesOpen(false)}
            >
              <X aria-hidden="true" className="size-5" />
            </Button>
          </div>
        }
      >
        <GuidelineDirectory kind="post" embedded />
      </Sheet>
    </main>
  )
}
