import {
  LAYOUT_CELL_COUNT,
  type CollageCell,
  type CollageLayout,
  type CollageStructure,
  type PostCover,
} from './types'

let nextCell = 0
/** A fresh cell id: unique in this session, which is all a template's cells need. */
export function newCellId(): string {
  nextCell += 1
  return `cell-${Date.now().toString(36)}-${nextCell}`
}

/** The structure with `layout`'s number of cells: the cells kept in order, new ones appended
 *  empty, the surplus dropped from the end. */
export function withLayout(structure: CollageStructure, layout: CollageLayout): CollageStructure {
  const count = LAYOUT_CELL_COUNT[layout]
  const cells: CollageCell[] = structure.cells.slice(0, count)
  while (cells.length < count) cells.push({ id: newCellId(), name: '', question: '' })
  return { ...structure, layout, cells }
}

export function moveCell<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** One structural difference between a template and the one it was made from — what the market
 *  shows as 바뀐 점, and what a copy must have at least one of before it is saved. A name alone is
 *  not one. */
export type StructureChange =
  | { kind: 'cells'; from: number; to: number }
  | { kind: 'layout'; from: CollageLayout; to: CollageLayout }
  | { kind: 'names'; count: number }
  | { kind: 'questions'; count: number }
  | { kind: 'order' }
  | { kind: 'titlePlace'; to: CollageStructure['title']['place'] }
  | { kind: 'ratio'; to: CollageStructure['ratio'] }
  | { kind: 'divider' }
  | { kind: 'titleRule' }
  /** A post template's own: its slots, their order, questions and repeats. */
  | { kind: 'slots'; from: number; to: number }
  | { kind: 'repeat'; count: number }

/** What changed from `before` to `after`, cell by cell where a cell kept its id. */
export function structureChanges(
  before: CollageStructure,
  after: CollageStructure,
): StructureChange[] {
  const changes: StructureChange[] = []
  if (before.cells.length !== after.cells.length)
    changes.push({ kind: 'cells', from: before.cells.length, to: after.cells.length })
  else if (before.layout !== after.layout)
    changes.push({ kind: 'layout', from: before.layout, to: after.layout })
  const kept = after.cells.filter((cell) => before.cells.some((old) => old.id === cell.id))
  const old = (cell: CollageCell) => before.cells.find((candidate) => candidate.id === cell.id)!
  const names = kept.filter((cell) => old(cell).name.trim() !== cell.name.trim()).length
  if (names > 0) changes.push({ kind: 'names', count: names })
  const questions = kept.filter((cell) => old(cell).question.trim() !== cell.question.trim()).length
  if (questions > 0) changes.push({ kind: 'questions', count: questions })
  const beforeOrder = before.cells
    .map((cell) => cell.id)
    .filter((id) => kept.some((cell) => cell.id === id))
  if (kept.map((cell) => cell.id).join() !== beforeOrder.join()) changes.push({ kind: 'order' })
  if (before.title.place !== after.title.place)
    changes.push({ kind: 'titlePlace', to: after.title.place })
  if (before.ratio !== after.ratio) changes.push({ kind: 'ratio', to: after.ratio })
  if (before.divider.width !== after.divider.width || before.divider.color !== after.divider.color)
    changes.push({ kind: 'divider' })
  if (before.titleRule.trim() !== after.titleRule.trim()) changes.push({ kind: 'titleRule' })
  return changes
}

export function pickStructure(structure: CollageStructure): CollageStructure {
  const { layout, cells, ratio, divider, title, titleRule, decorNote } = structure
  return {
    layout,
    cells: cells.map((cell) => ({ ...cell })),
    ratio,
    divider: { ...divider },
    title: { ...title },
    titleRule,
    decorNote,
  }
}

/** The cover's cells as they stand in its slots, each with the photo it shows. Cells the
 *  template no longer has drop out; new ones join at the end with no photo. */
export function coverSlots(
  cover: Pick<PostCover, 'order' | 'photos'>,
  structure: CollageStructure,
): { cell: CollageCell; photo: string | undefined }[] {
  const ordered = [
    ...cover.order
      .map((id) => structure.cells.find((cell) => cell.id === id))
      .filter((cell): cell is CollageCell => cell !== undefined),
    ...structure.cells.filter((cell) => !cover.order.includes(cell.id)),
  ]
  return ordered.map((cell) => ({ cell, photo: cover.photos[cell.id] }))
}

/** A first cover for `structure`: its cells in order, the post's photos one per cell. */
export function startCover(
  slug: string,
  templateId: string,
  structure: CollageStructure,
  photos: readonly string[],
  postTitle: string,
): PostCover {
  return {
    slug,
    templateId,
    order: structure.cells.map((cell) => cell.id),
    photos: Object.fromEntries(
      structure.cells.flatMap((cell, index) => (photos[index] ? [[cell.id, photos[index]]] : [])),
    ),
    title: postTitle,
    postTitleAtChoice: postTitle,
    followsPostTitle: true,
    decor: { kind: 'none' },
    decorsMade: [],
  }
}

/** The cover moved onto another template: the photos kept slot by slot. */
export function retargetCover(
  cover: PostCover,
  templateId: string,
  structure: CollageStructure,
  photos: readonly string[],
): PostCover {
  const kept = cover.order.map((id) => cover.photos[id]).filter((photo): photo is string => !!photo)
  const pool = [...kept, ...photos.filter((photo) => !kept.includes(photo))]
  return {
    ...cover,
    templateId,
    order: structure.cells.map((cell) => cell.id),
    photos: Object.fromEntries(
      structure.cells.flatMap((cell, index) => (pool[index] ? [[cell.id, pool[index]]] : [])),
    ),
  }
}

/** The title the cover shows now: a title that was the 가제 follows the 가제 (no AI). */
export function coverTitle(
  cover: PostCover,
  postTitle: string,
): {
  title: string
  /** The 가제 changed since the cover was chosen, and the cover took the new one. */
  followed: boolean
} {
  const current = postTitle.trim()
  if (cover.followsPostTitle && current && current !== cover.postTitleAtChoice.trim())
    return { title: current, followed: true }
  return { title: cover.title, followed: false }
}

/** Each slot's photo URL, in slot order, read from the post's own photos by filename. */
export function coverPhotoUrls(
  cover: Pick<PostCover, 'order' | 'photos'>,
  structure: CollageStructure,
  images: readonly { filename: string; viewUrl: string }[],
): (string | undefined)[] {
  return coverSlots(cover, structure).map(
    (slot) => images.find((image) => image.filename === slot.photo)?.viewUrl,
  )
}
