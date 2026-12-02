import { useTranslation } from 'react-i18next'
import { UPLOAD_ALLOWED_EXTENSIONS, UPLOAD_VIDEO_EXTENSIONS } from '../config'
import { AttachmentPicker } from '@/shared/ui'

// One picker takes both kinds (VIDEO-7); the extension gate sorts them afterwards
// (model/filter.ts). `image/*` and `video/*` alongside the extensions: a phone picker keys off
// MIME types and would otherwise hide the camera roll on some devices.
const ACCEPT = [
  ...UPLOAD_ALLOWED_EXTENSIONS.map((extension) => `.${extension}`),
  ...UPLOAD_VIDEO_EXTENSIONS.map((extension) => `.${extension}`),
  'image/*',
  'video/*',
].join(',')
const PHOTO_ACCEPT = [
  ...UPLOAD_ALLOWED_EXTENSIONS.map((extension) => `.${extension}`),
  'image/*',
].join(',')

interface PhotoPickerProps {
  onFiles: (files: File[]) => void
  disabled?: boolean
  /** A surface that takes photos alone offers no clip in the system picker. */
  photosOnly?: boolean
  /** A surface that keeps one photo lets the system picker choose only one. */
  single?: boolean
  /** The gallery button's words where 추가 is not what it does (one kept photo: 올리기 · 바꾸기). */
  label?: string
}

/** The post's add control: the shared slot's picker in the post's words, taking photos and clips
 *  or photos alone. */
export function PhotoPicker({ onFiles, disabled, photosOnly, single, label }: PhotoPickerProps) {
  const { t } = useTranslation('posts')
  return (
    <AttachmentPicker
      onFiles={onFiles}
      disabled={disabled}
      accept={photosOnly ? PHOTO_ACCEPT : ACCEPT}
      multiple={!single}
      label={label ?? t(photosOnly ? 'upload.addPhotos' : 'upload.addPhotosOrVideos')}
      cameraLabel={t('upload.camera')}
    />
  )
}
