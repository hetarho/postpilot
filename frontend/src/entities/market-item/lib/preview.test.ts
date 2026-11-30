import { create } from '@bufbuild/protobuf'
import { BlockSchema, BlockType, GalleryLayout, PostContentSchema } from '@/shared/api'
import { BLANK_TEXT } from '../model/types'
import { postParagraphs, previewInStructure } from './preview'
import { structureParts } from './structure'

const CAFE = structureParts(
  [
    '<slot kind="photo"/>',
    BLANK_TEXT,
    '<write>첫인상</write>',
    '<repeat each="photo">',
    '<slot kind="photo" count="2"/>',
    '<write>메뉴 소개</write>',
    '</repeat>',
    '<ask label="총평 별점">별점은?</ask>',
  ].join('\n'),
)

const material = (photos: number, paragraphs: number) => ({
  title: '성수동 라테 한 잔',
  photos: Array.from({ length: photos }, (_, index) => `IMG_${index + 1}.jpg`),
  paragraphs: Array.from({ length: paragraphs }, (_, index) => `문단 ${index + 1}`),
})

/** Each block as one short word: a photo's files, a paragraph, or the empty place it stands for. */
function shape(photos: number, paragraphs: number) {
  const { content, empty } = previewInStructure(CAFE, material(photos, paragraphs))
  return content.blocks.map((block, index) => {
    const slot = empty[index]
    if (slot) return `(${slot.kind})`
    if (block.type === BlockType.GALLERY) return block.files.join('+')
    return block.type === BlockType.IMAGE ? block.file : block.content
  })
}

it('fills the places in order and repeats the group while photos and paragraphs remain', () => {
  // 5 photos, 7 paragraphs: one cover photo, two rounds of two, the 총평 keeps its paragraph.
  expect(shape(5, 7)).toEqual([
    'IMG_1.jpg',
    '(blank)',
    '문단 1',
    'IMG_2.jpg+IMG_3.jpg',
    '문단 2',
    'IMG_4.jpg+IMG_5.jpg',
    '문단 3',
    '문단 4',
  ])
})

it('shows a place the post has nothing for as that place, empty', () => {
  expect(shape(0, 0)).toEqual(['(photo)', '(blank)', '(write)', '(photo)', '(write)', '(ask)'])
  // A short post fills what it can; the repeat still shows once.
  expect(shape(2, 1)).toEqual(['IMG_1.jpg', '(blank)', '문단 1', 'IMG_2.jpg', '(write)', '(ask)'])
})

it('keeps the empty place’s label and lays out two photos as one collage', () => {
  const { content, empty } = previewInStructure(CAFE, material(3, 0))
  expect(content.title).toBe('성수동 라테 한 잔')
  expect(empty[2]).toEqual({ kind: 'write', topic: '첫인상' })
  expect(empty.at(-1)).toEqual({ kind: 'ask', label: '총평 별점' })
  expect(content.blocks[3]).toMatchObject({
    type: BlockType.GALLERY,
    files: ['IMG_2.jpg', 'IMG_3.jpg'],
    layout: GalleryLayout.COLLAGE,
  })
})

it('reads a post’s paragraphs from its text blocks alone', () => {
  const content = create(PostContentSchema, {
    title: '제목',
    blocks: [
      create(BlockSchema, { type: BlockType.TEXT, content: '첫 문단' }),
      create(BlockSchema, { type: BlockType.HEADING, level: 2, content: '소제목' }),
      create(BlockSchema, { type: BlockType.IMAGE, file: 'a.jpg' }),
      create(BlockSchema, { type: BlockType.TEXT, content: '  ' }),
      create(BlockSchema, { type: BlockType.TEXT, content: '둘째 문단' }),
    ],
  })
  expect(postParagraphs(content)).toEqual(['첫 문단', '둘째 문단'])
  expect(postParagraphs(undefined)).toEqual([])
})
