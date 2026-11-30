import { useTranslation } from 'react-i18next'
import { useImageConditions } from '@/entities/thumbnail-template'

/** The owner's own 대표 이미지 conditions as rows of ⑤'s 체험단 checklist: written and ticked on the
 *  대표 이미지 screen, read here. */
export function useThumbnailChecklistNotes(slug: string) {
  const { t } = useTranslation('thumbnails')
  return useImageConditions(slug).map((condition) => ({
    key: `thumbnail:${condition.id}`,
    label: t('finish.condition', { text: condition.text }),
    status: condition.checked ? t('finish.conditionMet') : t('finish.conditionOpen'),
    met: condition.checked,
  }))
}
