import { CollagePreview, useCollageText } from '@/entities/collage/@x/market'
import { useTranslation } from 'react-i18next'
import type { MarketItem } from '../model/types'
import { TemplateStructurePreview } from './TemplateStructurePreview'

/** An item's structure, drawn as what it is: a collage as its cells, a post template as its
 *  page. `mini` is the list row's diagram. Never a photo: none travels with a shared form. */
export function MarketItemStructure({
  item,
  mini = false,
  className,
}: {
  item: Pick<MarketItem, 'kind' | 'name' | 'collage' | 'template'>
  mini?: boolean
  className?: string
}) {
  const { t } = useTranslation(['market', 'covers'])
  const collageText = useCollageText()
  if (item.kind === 'collage' && item.collage)
    return (
      <CollagePreview
        structure={item.collage}
        titlePlaceholder={mini ? undefined : t('collage.titleSlot', { ns: 'covers' })}
        label={collageText.structureLabel(item.name, item.collage)}
        className={className}
      />
    )
  if (item.template)
    return (
      <TemplateStructurePreview
        structure={item.template}
        mini={mini}
        label={t('template.aria', {
          name: item.name,
          slots: item.template.slots.map((slot) => slot.name).join(' · '),
        })}
        className={className}
      />
    )
  return null
}
