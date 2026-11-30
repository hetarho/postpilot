import { useTranslation } from 'react-i18next'
import type { CollageStructure } from '../model/types'

/** The words a template's structure is read with: its layout and its cells, in order. */
export function useCollageText() {
  const { t } = useTranslation('covers')
  const layout = (structure: Pick<CollageStructure, 'layout'>) =>
    t(`collage.layouts.${structure.layout}`)
  const cells = (structure: Pick<CollageStructure, 'cells'>) =>
    structure.cells
      .map((cell, index) => cell.name.trim() || t('collage.cellLabel', { number: index + 1 }))
      .join(' · ')
  const structureLabel = (name: string, structure: CollageStructure) =>
    t('collage.structureAria', { name, layout: layout(structure), cells: cells(structure) })
  return { layout, cells, structureLabel }
}
