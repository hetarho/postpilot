import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Ellipsis } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  ClipProjectForm,
  focusedClipField,
  newClipDraftKey,
  stashClipMintHandoff,
  useClipDraftSave,
  type ClipPreparationScreen,
} from '@/features/edit-clip-project'
import { ClipSourcePicker, useClipSourceUpload } from '@/features/upload-clip-sources'
import { ActionMenu, Button, GuideProgress } from '@/shared/ui'
import { canEnterClipFlowStep, clipFlowSteps, isPreparationScreen } from '../model/steps'
import { ClipPreparationGuide } from './ClipPreparationGuide'
import { ClipStatusLine } from './ClipStatus'
import { ClipTopRow } from './ClipTopRow'

/** `/clips/new`: an unminted project running ①'s guide (CLIP-130, CLIP-225). It has no lifecycle
 *  yet, so its row's stations stay unreached and its ⋯ menu's delete row stands disabled saying
 *  nothing is saved yet (CLIP-36, CLIP-37), and no action creates it: its first saved
 *  change — a choice, an answer, typed text or a picked source — mints the 9:16 project in the
 *  project, and the address becomes `/clips/<id>` with the guide screen
 *  in use and the caret handed to the workspace that address mounts (CLIP-37, POST-11). */
export function NewClipWorkspace({
  ownerId,
  initialTemplateId,
  initialGuide,
  returnTo,
}: {
  ownerId: string
  /** The video template the new-clip offer's wizard just saved (CLIP-223). */
  initialTemplateId?: string
  /** Back from the template wizard: 템플릿 (CLIP-225). */
  initialGuide?: ClipPreparationScreen
  returnTo: { href: string; label: string; onReturn?: () => void | Promise<void> }
}) {
  const { t } = useTranslation('clips')
  const navigate = useNavigate()
  const [draftKey] = useState(newClipDraftKey)
  const save = useClipDraftSave(draftKey)
  const [guide, setGuide] = useState<ClipPreparationScreen>(initialGuide ?? 'kind')
  // The mint resolves after the owner may have moved on: it hands over the screen in use NOW.
  const guideNow = useRef(guide)
  useEffect(() => {
    guideNow.current = guide
  }, [guide])
  const root = useRef<HTMLDivElement>(null)
  const reasonId = useId()
  // The same one row the minted workspace runs, its stations after ① never reached (CLIP-36).
  const [campaign, setCampaign] = useState(true)
  const flowSteps = clipFlowSteps(campaign, (screen) => t(`guide.${screen}`))
  const flowCurrent = isPreparationScreen(campaign, guide) ? guide : 'sources'
  // A required template answer still empty holds 내용's 다음 and every jump past it (CLIP-225).
  const [heldContent, setHeldContent] = useState<string>()
  // No session runs here: a pick mints first and uploads to the minted id (CLIP-130).
  const upload = useClipSourceUpload('', undefined, false)
  const minted = useRef(false)
  // A mint answering after the owner left this page navigates nowhere: the address it would
  // replace is no longer the one on screen. The project keeps its frozen creation origin.
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const onMinted = (id: string) => {
    if (minted.current || !alive.current) return
    minted.current = true
    stashClipMintHandoff({
      clipId: id,
      screen: guideNow.current,
      caret: focusedClipField(root.current),
    })
    // Replace: Back returns to where the creation started, never to an unminted page (POST-11).
    void navigate({
      to: '/clips/$clipId',
      params: { clipId: id },
      replace: true,
    })
  }
  return (
    <div ref={root} className="flex flex-1 flex-col">
      {/* The status region is mounted before there is a project to have a status: a live region
          inserted already holding its message announces nothing. */}
      <ClipTopRow
        returnTo={returnTo}
        status={
          <ClipStatusLine
            project={undefined}
            job={undefined}
            upload={{ phase: 'idle' }}
            correction="clean"
            save={save}
            className="order-last w-full"
          />
        }
        actions={
          <>
            {/* The same ⋯ row as a minted project's; nothing is saved yet, so its row says so. */}
            <ActionMenu
              label={t('project.menu')}
              triggerVariant="ghost"
              triggerGlyph={<Ellipsis aria-hidden="true" className="size-5" />}
              items={[
                {
                  id: 'delete',
                  label: t('project.deleteRow'),
                  disabledReason: t('project.deleteUnsaved'),
                  onSelect: () => undefined,
                },
              ]}
            />
            {save.failing && (
              // A refused or failed mint keeps every field; the owner sends it again from here.
              <Button variant="ghost" onClick={() => void save.flush(true).catch(() => undefined)}>
                {t('project.retry')}
              </Button>
            )}
          </>
        }
      />
      <GuideProgress
        steps={flowSteps}
        current={flowCurrent}
        onSelect={(value) => {
          if (!isPreparationScreen(campaign, value)) return
          setGuide(value)
          window.scrollTo(0, 0)
        }}
        canEnter={(value) =>
          canEnterClipFlowStep(flowSteps, flowCurrent, value, {
            minted: false,
            held: { content: heldContent },
          })
        }
        ariaLabel={t('steps.aria')}
        className="mt-2"
      />
      <ClipProjectForm
        ownerId={ownerId}
        initialTemplateId={initialTemplateId}
        unmintedKey={draftKey}
        onMinted={onMinted}
        layout={(content) => (
          <ClipPreparationGuide
            screen={guide}
            onSelect={setGuide}
            rowTotal={flowSteps.length}
            onCampaign={setCampaign}
            missing={content.missingRequired}
            onHeld={setHeldContent}
            reasonId={reasonId}
            campaign={content.campaign}
            requirements={content.requirements}
            noteEmpty={content.noteEmpty}
            screens={{
              ...content.screens,
              sources: (
                <>
                  {content.screens.sources}
                  <ClipSourcePicker upload={upload} ensureProject={content.mint} />
                </>
              ),
            }}
            rows={content.rows}
            models={null}
            refusal={content.refusal}
            // Nothing is entered yet: the way to make it possible is to pick footage (POST-123).
            correction={{ screen: 'sources', label: t('guide.noSources') }}
          />
        )}
      />
    </div>
  )
}
