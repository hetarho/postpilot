import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import {
  CollagePreview,
  CollageStructureFields,
  deleteCollageTemplate,
  saveCollageTemplate,
  useCollageTemplate,
  useCollageText,
  type CollageTemplate,
} from '@/entities/collage'
import {
  Button,
  Dialog,
  FieldLabel,
  Notice,
  PageFrame,
  StepBar,
  StepBarActions,
  StepBarCta,
  StepBarReason,
  TextField,
  TitleRow,
  Typography,
  buttonStyles,
} from '@/shared/ui'

let fresh = 0
function blankTemplate(): Omit<CollageTemplate, 'id'> & { id?: string } {
  fresh += 1
  return {
    name: '',
    purpose: '',
    layout: 'two',
    ratio: 'square',
    cells: [
      { id: `new-${fresh}-a`, name: '', question: '' },
      { id: `new-${fresh}-b`, name: '', question: '' },
    ],
    divider: { width: 'medium', color: 'paper' },
    title: { place: 'bottom', font: 'gothic', color: 'ink' },
    titleRule: '',
    decorNote: '',
  }
}

/** 5-1's 새 조합 만들기 and 조합 편집: one collage template's name and structure — cells, their
 *  names, questions and order, the divider, the title's place, face, colour and rule, the 구분
 *  장식 note — over a live miniature of what a cover on it will look like. A template carries
 *  no photo and no title, and is tied to no post template. */
export function CollageTemplatePage() {
  const { templateId } = useParams({ strict: false }) as { templateId?: string }
  const stored = useCollageTemplate(templateId)
  if (templateId && !stored) return <MissingTemplate />
  return <TemplateForm key={templateId ?? 'new'} initial={stored ?? blankTemplate()} />
}

function MissingTemplate() {
  const { t } = useTranslation('covers')
  return (
    <PageFrame width="prose">
      <Notice tone="danger" role="alert" className="mt-4">
        {t('editor.notFound')}
      </Notice>
    </PageFrame>
  )
}

function TemplateForm({ initial }: { initial: Omit<CollageTemplate, 'id'> & { id?: string } }) {
  const { t } = useTranslation('covers')
  const navigate = useNavigate()
  const text = useCollageText()
  const nameId = useId()
  const reasonId = useId()
  const [draft, setDraft] = useState(initial)
  const [deleting, setDeleting] = useState(false)
  const existing = initial.id
  const reason = !draft.name.trim()
    ? t('editor.nameRequired')
    : draft.cells.some((cell) => !cell.name.trim())
      ? t('editor.cellNameRequired')
      : undefined
  return (
    <PageFrame width="prose" className="flex flex-1 flex-col pb-0 sm:pb-0">
      <TitleRow>
        <Typography variant="largeTitle" as="h1">
          {existing ? t('editor.editTitle') : t('editor.newTitle')}
        </Typography>
      </TitleRow>
      {draft.origin && (
        <Typography variant="meta" as="p" className="mt-1">
          {t('editor.origin', { name: draft.origin.name, nickname: draft.origin.nickname })}
        </Typography>
      )}
      <div className="mx-auto mt-6 w-full max-w-xs">
        <CollagePreview
          structure={draft}
          titlePlaceholder={t('collage.titleSlot')}
          label={text.structureLabel(draft.name || t('editor.newTitle'), draft)}
        />
      </div>
      <div className="mt-8 flex flex-col gap-2">
        <FieldLabel htmlFor={nameId}>{t('editor.name')}</FieldLabel>
        <TextField
          id={nameId}
          value={draft.name}
          maxLength={20}
          placeholder={t('editor.namePlaceholder')}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </div>
      <div className="mt-8">
        <CollageStructureFields
          value={draft}
          onChange={(next) => setDraft({ ...draft, ...next })}
        />
      </div>
      {existing && (
        <div className="mt-10 flex flex-wrap items-center gap-2">
          <Link
            to="/thumbnails/$templateId/share"
            params={{ templateId: existing }}
            className={buttonStyles({ variant: 'secondary' })}
          >
            {t('thumbnails.share')}
          </Link>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            {t('editor.delete')}
          </Button>
          <Dialog
            open={deleting}
            title={t('editor.deleteTitle', { name: initial.name })}
            confirmLabel={t('editor.delete')}
            onConfirm={() => {
              deleteCollageTemplate(existing)
              void navigate({ to: '/thumbnails' })
            }}
            onClose={() => setDeleting(false)}
          >
            {t('editor.deleteBody')}
          </Dialog>
        </div>
      )}
      <StepBar ariaLabel={t('editor.barAria')}>
        {reason && <StepBarReason id={reasonId}>{reason}</StepBarReason>}
        <StepBarActions>
          <StepBarCta
            disabled={!!reason}
            aria-describedby={reason ? reasonId : undefined}
            onClick={() => {
              const id = saveCollageTemplate(draft)
              void navigate({ to: '/thumbnails', search: { saved: id } })
            }}
          >
            {t('editor.save')}
          </StepBarCta>
        </StepBarActions>
      </StepBar>
    </PageFrame>
  )
}
