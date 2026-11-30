import { useTranslation } from 'react-i18next'
import type { StructureChange } from '@/entities/collage/@x/market'
import type { MarketKind } from '../model/types'

/** 바뀐 점, in words: one short phrase per structural change, a collage's in cells and a post
 *  template's in 자리. */
export function useChangeText() {
  const { t } = useTranslation(['market', 'covers'])
  const one = (change: StructureChange, kind: MarketKind): string => {
    switch (change.kind) {
      case 'cells':
        return t('changes.cells', { from: change.from, to: change.to })
      case 'layout':
        return t('changes.layout', {
          to: t(`collage.layouts.${change.to}`, { ns: 'covers' }),
        })
      case 'names':
        return t(kind === 'template' ? 'changes.slotNames' : 'changes.names', {
          count: change.count,
        })
      case 'questions':
        return t('changes.questions', { count: change.count })
      case 'order':
        return t(kind === 'template' ? 'changes.slotOrder' : 'changes.order')
      case 'titlePlace':
        return t(`changes.titlePlace.${change.to}`)
      case 'ratio':
        return t('changes.ratio', { to: t(`collage.ratios.${change.to}`, { ns: 'covers' }) })
      case 'divider':
        return t('changes.divider')
      case 'titleRule':
        return t('changes.titleRule')
      case 'slots':
        return t('changes.slots', { from: change.from, to: change.to })
      case 'repeat':
        return t('changes.repeat', { count: change.count })
    }
  }
  const all = (changes: readonly StructureChange[], kind: MarketKind) =>
    changes.map((change) => one(change, kind))
  return { one, all }
}
