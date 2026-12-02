import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useAnswerVoicePrompt, useVoicePhotoUpload, type VoicePrompt } from '@/entities/voice'
import type { ResizedJpeg } from '@/shared/lib'
import {
  AttachmentPicker,
  Attachments,
  Button,
  ChatComposer,
  FieldLabel,
  FieldMessage,
  Textarea,
  Typography,
  type AttachmentItem,
  type AttachmentsLabels,
} from '@/shared/ui'
import { preparePhoto, putPhoto } from '../api/photo'

type PhotoState =
  | { phase: 'none' }
  | { phase: 'converting' }
  | { phase: 'ready'; photo: ResizedJpeg; preview: string }
  | { phase: 'failed' }

/** One prompt's answer form, also opened from 검증 (VOICE-43). A rewrite starts with the saved
 *  answer and photo; the quiz closes from here, while 검증 returns to its prompt picker. */
export function VoiceAnswerComposer({
  ownerId,
  voiceId,
  prompt,
  experienceId,
  presentation = 'chat',
  initialBody = '',
  bodyValue,
  onBodyChange,
  currentPhoto,
  focusOnMount = false,
  disabled: externallyDisabled = false,
  onSubmitStart,
  onFailure,
  onEdit,
  onBack,
  backLabel,
  backDisabled = false,
  hideBack = false,
  secondaryActions,
  onDone,
}: {
  ownerId: string
  voiceId: string
  prompt: VoicePrompt
  /** The experience a thread question is answered about (VOICE-78). */
  experienceId?: string
  presentation?: 'form' | 'chat'
  initialBody?: string
  /** Session-owned text survives Back without keeping every question form mounted. */
  bodyValue?: string
  onBodyChange?: (body: string) => void
  currentPhoto?: { url: string; width: number; height: number }
  focusOnMount?: boolean
  disabled?: boolean
  /** A session synchronously reserves this submission before any upload or RPC. */
  onSubmitStart?: () => boolean
  onFailure?: () => void
  /** Any change to the answer or its photo. */
  onEdit?: () => void
  onBack: () => void
  backLabel?: string
  backDisabled?: boolean
  hideBack?: boolean
  secondaryActions?: ReactNode
  onDone: (body: string) => void
}) {
  const { t } = useTranslation(['voices', 'common'])
  const id = useId()
  const answerField = useRef<HTMLTextAreaElement>(null)
  const [localBody, setBody] = useState(initialBody)
  const body = bodyValue ?? localBody
  const [photo, setPhoto] = useState<PhotoState>({ phase: 'none' })
  const [uploading, setUploading] = useState(false)
  const [uploadFailed, setUploadFailed] = useState(false)
  const [confirmationFailed, setConfirmationFailed] = useState(false)
  const answer = useAnswerVoicePrompt(ownerId, voiceId)
  const uploads = useVoicePhotoUpload(voiceId)
  const submitLock = useRef(false)
  const latestPick = useRef(0)

  // The preview is an object URL of the converted copy; it is released with the form.
  const preview = photo.phase === 'ready' ? photo.preview : ''
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])
  // A conversion that ends after the form is gone or a newer pick began is dropped; bumping the
  // token on unmount makes that the same check.
  useEffect(() => {
    const picks = latestPick
    return () => void (picks.current += 1)
  }, [])

  // The list row or the form that opened this one is gone, so focus would fall to the page. A
  // rewrite puts the cursor after the answer, where more sentences go.
  useEffect(() => {
    const field = answerField.current
    if (!focusOnMount || !field || window.matchMedia?.('(pointer: coarse)').matches) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [focusOnMount])

  const pick = async (file: File | undefined) => {
    if (!file) return
    onEdit?.()
    const token = ++latestPick.current
    setPhoto({ phase: 'converting' })
    try {
      const converted = await preparePhoto(file)
      if (token !== latestPick.current) return
      setPhoto({ phase: 'ready', photo: converted, preview: URL.createObjectURL(converted.blob) })
    } catch {
      if (token === latestPick.current) setPhoto({ phase: 'failed' })
    }
  }

  const pending = uploading || answer.isPending || externallyDisabled
  const keepsPhoto = prompt.photo && currentPhoto !== undefined && photo.phase === 'none'
  const needsPhoto = prompt.photo && photo.phase !== 'ready' && !keepsPhoto
  const rewrite = initialBody !== ''
  const disabled = body.trim() === '' || needsPhoto || pending

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (disabled || submitLock.current || onSubmitStart?.() === false) return
    submitLock.current = true
    setUploadFailed(false)
    setConfirmationFailed(false)
    try {
      let uploaded: { uploadId: string; width: number; height: number } | undefined
      if (prompt.photo && photo.phase === 'ready') {
        setUploading(true)
        try {
          const handshake = await uploads.create(prompt.key)
          await putPhoto(handshake.putUrl, handshake.contentType, photo.photo.blob)
          uploaded = {
            uploadId: handshake.uploadId,
            width: photo.photo.width,
            height: photo.photo.height,
          }
        } catch {
          setUploadFailed(true)
          onFailure?.()
          return
        } finally {
          setUploading(false)
        }
      }
      const response = await answer.answer({
        promptKey: prompt.key,
        body,
        experienceId,
        photo: uploaded,
      })
      if (!response.sample?.id || response.sample.promptKey !== prompt.key) {
        setConfirmationFailed(true)
        onFailure?.()
        return
      }
      onDone(body.trim())
    } catch {
      onFailure?.()
      // The mutation's message renders under the answer.
    } finally {
      submitLock.current = false
    }
  }

  // The answer's one photo through the shared slot's one-photo shape: the pick on its way or
  // ready stands first, the saved photo after it.
  const photoAlt = t('prompts.photoAlt', { ns: 'voices' })
  const photoItems = useMemo<AttachmentItem[]>(() => {
    const items: AttachmentItem[] = []
    if (photo.phase === 'converting')
      items.push({
        id: 'converting',
        kind: 'photo',
        name: photoAlt,
        state: 'pending',
        status: t('prompts.converting', { ns: 'voices' }),
      })
    if (photo.phase === 'ready')
      items.push({
        id: 'ready',
        kind: 'photo',
        name: photoAlt,
        previewUrl: photo.preview,
        width: photo.photo.width,
        height: photo.photo.height,
        state: 'saved',
      })
    if (currentPhoto && photo.phase !== 'ready' && photo.phase !== 'failed')
      items.push({
        id: 'current',
        kind: 'photo',
        name: photoAlt,
        previewUrl: currentPhoto.url,
        width: currentPhoto.width,
        height: currentPhoto.height,
        state: 'saved',
      })
    return items
  }, [photo, currentPhoto, photoAlt, t])
  // A one-photo slot has nothing to open, choose, turn or move; those words stay unused.
  const photoLabels: AttachmentsLabels = {
    list: photoAlt,
    open: () => photoAlt,
    choose: () => photoAlt,
    chosen: photoAlt,
    move: () => photoAlt,
    moveCancel: () => photoAlt,
    moveHere: photoAlt,
    moveBefore: () => photoAlt,
    moveLast: photoAlt,
    rotate: () => photoAlt,
    remove: () => photoAlt,
    dismiss: photoAlt,
    failedCount: () => photoAlt,
    empty: t('prompts.photoEmpty', { ns: 'voices' }),
  }
  const photoControl = prompt.photo && (
    <Attachments
      single
      items={photoItems}
      labels={photoLabels}
      add={
        <AttachmentPicker
          multiple={false}
          accept="image/*,.heic,.heif"
          disabled={pending}
          label={t(
            photo.phase === 'ready' || keepsPhoto ? 'prompts.changePhoto' : 'prompts.pickPhoto',
            {
              ns: 'voices',
            },
          )}
          cameraLabel={t('prompts.camera', { ns: 'voices' })}
          onFiles={(files) => void pick(files[0])}
        />
      }
      notices={
        <>
          {photo.phase === 'converting' && (
            <span role="status" className="sr-only">
              {t('prompts.converting', { ns: 'voices' })}
            </span>
          )}
          {photo.phase === 'failed' && (
            <FieldMessage>{t('prompts.convertFailed', { ns: 'voices' })}</FieldMessage>
          )}
        </>
      }
    />
  )
  const feedback = (
    <>
      {' '}
      {uploadFailed && (
        <FieldMessage className="mt-2">{t('prompts.uploadFailed', { ns: 'voices' })}</FieldMessage>
      )}
      {answer.isError && <FieldMessage className="mt-2">{answer.errorMessage}</FieldMessage>}
      {confirmationFailed && (
        <FieldMessage className="mt-2">{t('prompts.confirmFailed', { ns: 'voices' })}</FieldMessage>
      )}
    </>
  )
  const navigationActions = (
    <>
      {' '}
      {!hideBack && (
        <Button
          className="min-h-11 min-w-11"
          variant="ghost"
          disabled={pending || backDisabled}
          onClick={onBack}
        >
          {backLabel ?? t('prompts.back', { ns: 'voices' })}
        </Button>
      )}
      {secondaryActions}
    </>
  )
  const change = (value: string) => {
    onEdit?.()
    setBody(value)
    onBodyChange?.(value)
  }
  if (presentation === 'chat')
    return (
      <ChatComposer
        value={body}
        onChange={change}
        onSubmit={(event) => void submit(event)}
        label={t('prompts.answer', { ns: 'voices' })}
        sendLabel={t(rewrite ? 'prompts.chat.resend' : 'prompts.chat.send', { ns: 'voices' })}
        textareaRef={answerField}
        pending={pending}
        disabled={disabled}
        invalid={answer.isError}
        attachment={photoControl}
        feedback={feedback}
        actions={navigationActions}
      />
    )

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-3 space-y-3 md:mt-4 md:space-y-4">
      <Typography variant="title" as="h3" className="break-words">
        {prompt.text}
      </Typography>
      {prompt.scene && (
        <Typography variant="body" className="text-content-secondary break-words">
          {prompt.scene}
        </Typography>
      )}
      {prompt.hint && (
        <Typography variant="body" className="text-content-secondary break-words">
          {prompt.hint}
        </Typography>
      )}
      {photoControl}
      <div>
        <FieldLabel htmlFor={`${id}-answer`}>{t('prompts.answer', { ns: 'voices' })}</FieldLabel>
        <Textarea
          ref={answerField}
          id={`${id}-answer`}
          value={body}
          disabled={pending}
          onChange={(event) => {
            onEdit?.()
            setBody(event.target.value)
            onBodyChange?.(event.target.value)
          }}
          rows={4}
          autoGrow
          aria-invalid={answer.isError || undefined}
          className="max-h-field mt-1"
        />
        {feedback}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {navigationActions}
        <Button type="submit" variant="cta" disabled={disabled} pending={pending}>
          {rewrite ? t('prompts.rewrite', { ns: 'voices' }) : t('prompts.submit', { ns: 'voices' })}
        </Button>
      </div>
    </form>
  )
}
