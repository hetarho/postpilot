import { create } from '@bufbuild/protobuf'
import {
  BlockSchema,
  BlockType,
  GalleryLayout,
  PostContentSchema,
  type Block,
  type PostContent,
} from '@/shared/api'
import type { StructurePart } from './structure'

/** A place of the structure that the post had nothing left for, drawn as the place itself. */
export type EmptySlot =
  | { kind: 'photo'; count: number }
  | { kind: 'write'; topic: string }
  | { kind: 'ask'; label: string }
  | { kind: 'blank' }

/** What one of the owner's posts brings to a structure: its photos' file names and its
 *  paragraphs, each in the post's own order. */
export interface PreviewMaterial {
  title: string
  photos: readonly string[]
  paragraphs: readonly string[]
}

export interface StructurePreview {
  /** The post as the structure lays it out, in the shape every post renderer reads. */
  content: PostContent
  /** For each block, the empty place it stands for; undefined where the post filled it. */
  empty: readonly (EmptySlot | undefined)[]
}

/** A repeat never runs away on a structure whose group takes nothing. */
const MAX_ROUNDS = 12

interface Demand {
  photos: number
  texts: number
}

/** What a run of places takes in one pass: each photo place its count, each AI or question
 *  place one paragraph; a repeat counted once. */
function demand(parts: readonly StructurePart[]): Demand {
  return parts.reduce<Demand>(
    (sum, part) => {
      if (part.kind === 'photo') return { ...sum, photos: sum.photos + part.count }
      if (part.kind === 'write' || part.kind === 'ask') return { ...sum, texts: sum.texts + 1 }
      if (part.kind === 'repeat') {
        const inner = demand(part.parts)
        return { photos: sum.photos + inner.photos, texts: sum.texts + inner.texts }
      }
      return sum
    },
    { photos: 0, texts: 0 },
  )
}

/** The paragraphs a post's content holds, in order: its text blocks, nothing else. */
export function postParagraphs(content: PostContent | undefined): string[] {
  return (content?.blocks ?? [])
    .filter((block) => block.type === BlockType.TEXT && block.content.trim() !== '')
    .map((block) => block.content)
}

/** One of the owner's posts laid out in a shared structure — deterministic, no AI: the places
 *  are walked in order, a photo place takes the post's next photos, an AI or question place its
 *  next paragraph, and a repeating group goes round again while the post still has material for
 *  it beyond what the places after the group need. A place left with nothing is kept, empty, so
 *  the structure stays visible; what the structure has no place for is left out. */
export function previewInStructure(
  parts: readonly StructurePart[],
  material: PreviewMaterial,
): StructurePreview {
  const blocks: Block[] = []
  const empty: (EmptySlot | undefined)[] = []
  const cursor = { photo: 0, text: 0 }
  const push = (block: Block, slot?: EmptySlot) => {
    blocks.push(block)
    empty.push(slot)
  }

  const walk = (run: readonly StructurePart[], reserve: Demand) => {
    run.forEach((part, index) => {
      switch (part.kind) {
        case 'photo': {
          const taken = material.photos.slice(cursor.photo, cursor.photo + part.count)
          cursor.photo += taken.length
          if (taken.length === 0)
            push(create(BlockSchema, { type: BlockType.IMAGE, file: '' }), part)
          else if (taken.length === 1)
            push(create(BlockSchema, { type: BlockType.IMAGE, file: taken[0] }))
          else
            push(
              create(BlockSchema, {
                type: BlockType.GALLERY,
                files: taken,
                layout: GalleryLayout.COLLAGE,
              }),
            )
          break
        }
        case 'write':
        case 'ask': {
          const text = material.paragraphs[cursor.text]
          if (text === undefined)
            push(create(BlockSchema, { type: BlockType.TEXT, content: '' }), part)
          else {
            cursor.text += 1
            push(create(BlockSchema, { type: BlockType.TEXT, content: text }))
          }
          break
        }
        case 'blank':
          push(create(BlockSchema, { type: BlockType.TEXT, content: '' }), part)
          break
        case 'repeat': {
          const after = demand(run.slice(index + 1))
          const tail = { photos: reserve.photos + after.photos, texts: reserve.texts + after.texts }
          const takes = demand(part.parts)
          const more = () =>
            (takes.photos > 0 || takes.texts > 0) &&
            (takes.photos === 0 || material.photos.length - cursor.photo > tail.photos) &&
            (takes.texts === 0 || material.paragraphs.length - cursor.text > tail.texts)
          let rounds = 0
          do {
            walk(part.parts, tail)
            rounds += 1
          } while (rounds < MAX_ROUNDS && more())
          break
        }
      }
    })
  }

  walk(parts, { photos: 0, texts: 0 })
  return {
    content: create(PostContentSchema, { title: material.title, blocks }),
    empty,
  }
}
