import i18next from 'i18next'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import {
  BlockList,
  blockWith,
  copyPostContent,
  newBlock,
  PHOTO_GROUP_MAX,
  postContentWith,
  type OriginTextRenderer,
  type PostDraft,
} from '@/entities/post'
import { BlockType, GalleryLayout, type Block, type PostContent } from '@/shared/api'
import { blockPhotos } from '@/shared/lib'
import {
  Button,
  Editable,
  FieldLabel,
  FieldMessage,
  Listbox,
  SegmentedControl,
  SortableList,
  Textarea,
  TextField,
  Typography,
} from '@/shared/ui'
import { useContentAutosave } from '../model/useContentAutosave'

export interface BlockEditorHandle {
  flush: () => Promise<bigint>
  content: () => PostContent
}

/** The page composes review actions; editing keeps ownership of its current draft and queue. */
export interface ContentReviewRender {
  content: PostContent
  pending: boolean
  children: (fields: {
    renderTextField?: OriginTextRenderer
    renderAltField?: OriginTextRenderer
  }) => ReactNode
}

/** The draft, read first. `BlockList` renders it as prose — the reading view POST-55 specifies —
 *  and each block carries one edit control that swaps just that block for the controls it has
 *  always had.
 *
 *  Edit mode writes THROUGH to the content, so the autosave keeps running on every keystroke
 *  exactly as it did when every block was a permanent form: an edit in progress is never text the
 *  app is holding hostage. 취소 restores the value the block had when its editor opened, which is
 *  the snapshot `BlockEditRow` captures on mount. */
export const BlockEditor = forwardRef<
  BlockEditorHandle,
  {
    post: PostDraft
    onContentChange?: (content: PostContent) => void
    /** Rendered directly above the article, under the heading and its save status — where ②
     *  shows this post's own measurements (POST-83). */
    beforeArticle?: ReactNode
    /** Rendered right under the title, summary and tags, from the content as it is being edited —
     *  where ④ shows the post's 대표 이미지, whose words follow the title. */
    afterHeader?: (content: PostContent) => ReactNode
    renderReview?: (review: ContentReviewRender) => ReactNode
  }
>(function BlockEditor({ post, onContentChange, beforeArticle, afterHeader, renderReview }, ref) {
  const { t } = useTranslation('posts')
  const [content, setContent] = useState(() => copyPostContent(post.content!))
  const valid = useMemo(
    () =>
      validContent(
        content,
        post.images.map((image) => image.filename),
        post.videos.map((video) => video.filename),
      ),
    [content, post.images, post.videos],
  )
  // A photo deleted after the text was written leaves its IMAGE block or its place in a group
  // naming nothing: that is not an empty block, and the finalize says how many such places remain
  // — one per photo, a group counting each of its own (POST-13).
  const detachedPhotos = useMemo(() => {
    const attached = new Set(post.images.map((image) => image.filename))
    return content.blocks.flatMap(blockPhotos).filter((file) => file !== '' && !attached.has(file))
      .length
  }, [content, post.images])
  const autosave = useContentAutosave({
    slug: post.slug,
    revision: post.contentRevision,
    machineBaselineRevision: post.machineBaselineRevision,
    content,
    valid,
  })
  useEffect(() => onContentChange?.(content), [content, onContentChange])
  useImperativeHandle(ref, () => ({ flush: autosave.flush, content: () => content }), [
    autosave.flush,
    content,
  ])

  const updateBlock = (index: number, value: Block) => {
    const next = copyPostContent(content)
    next.blocks[index] = value
    setContent(next)
  }
  const removeBlock = (index: number) => {
    if (content.blocks.length === 1) return
    const next = copyPostContent(content)
    next.blocks.splice(index, 1)
    setContent(next)
  }
  const moveBlock = (index: number, direction: -1 | 1) => {
    const destination = index + direction
    if (destination < 0 || destination >= content.blocks.length) return
    const next = copyPostContent(content)
    ;[next.blocks[index], next.blocks[destination]] = [next.blocks[destination], next.blocks[index]]
    setContent(next)
  }

  const article = ({
    renderTextField,
    renderAltField,
  }: Parameters<ContentReviewRender['children']>[0] = {}) => (
    <BlockList
      content={content}
      images={post.images}
      videos={post.videos}
      renderTextField={renderTextField}
      renderAltField={renderAltField}
      renderHeader={(rendered) => (
        <>
          <Editable
            editLabel={t('edit.titleSummaryTags')}
            edit={(exit) => (
              <>
                <HeaderFields content={content} onChange={setContent} onDone={exit} />
                {renderTextField && <div className="mt-4">{rendered}</div>}
              </>
            )}
          >
            {rendered}
          </Editable>
          {afterHeader?.(content)}
        </>
      )}
      renderBlock={(block, index, rendered) => (
        <BlockEditRow
          block={block}
          index={index}
          blockCount={content.blocks.length}
          filenames={post.images.map((image) => image.filename)}
          videoFilenames={post.videos.map((video) => video.filename)}
          onChange={(value) => updateBlock(index, value)}
          onMove={(direction) => moveBlock(index, direction)}
          onRemove={() => removeBlock(index)}
          showReview={Boolean(renderTextField)}
        >
          {rendered}
        </BlockEditRow>
      )}
    />
  )
  return (
    <section aria-labelledby="content-editor-heading" className="mt-6 sm:mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Typography variant="title" id="content-editor-heading">
          {t('edit.refine')}
        </Typography>
        <Typography variant="body" role="status" className="text-content-tertiary">
          {saveLabel(autosave.state)}
        </Typography>
      </div>
      {autosave.state === 'conflict' && (
        <FieldMessage className="mt-2">{t('edit.conflict')}</FieldMessage>
      )}
      {!valid && (
        <FieldMessage className="mt-2">
          {detachedPhotos > 0
            ? t('edit.photoMissing', { count: detachedPhotos })
            : t('edit.emptyBlock')}
        </FieldMessage>
      )}

      {beforeArticle}
      {renderReview
        ? renderReview({
            content,
            pending: ['error', 'conflict'].includes(autosave.state),
            children: article,
          })
        : article()}

      <Button
        variant="secondary"
        className="mt-4 w-full sm:w-auto"
        onClick={() => {
          const next = copyPostContent(content)
          next.blocks.push(freshBlock(BlockType.TEXT))
          setContent(next)
        }}
      >
        {t('edit.addParagraph')}
      </Button>
    </section>
  )
})

function BlockEditRow({
  block,
  index,
  blockCount,
  filenames,
  videoFilenames,
  onChange,
  onMove,
  onRemove,
  showReview = false,
  children,
}: {
  block: Block
  index: number
  blockCount: number
  filenames: string[]
  videoFilenames: string[]
  onChange: (block: Block) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  showReview?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation('posts')
  return (
    <Editable
      editLabel={t('edit.blockEdit', { index: index + 1 })}
      edit={(exit) => (
        <>
          <BlockControls
            block={block}
            index={index}
            blockCount={blockCount}
            filenames={filenames}
            videoFilenames={videoFilenames}
            onChange={onChange}
            onMove={onMove}
            onRemove={onRemove}
            onDone={exit}
          />
          {showReview && <div className="mt-4">{children}</div>}
        </>
      )}
    >
      {children}
    </Editable>
  )
}

function BlockControls({
  block,
  index,
  blockCount,
  filenames,
  videoFilenames,
  onChange,
  onMove,
  onRemove,
  onDone,
}: {
  block: Block
  index: number
  blockCount: number
  filenames: string[]
  videoFilenames: string[]
  onChange: (block: Block) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  onDone: () => void
}) {
  const { t } = useTranslation(['posts', 'common'])
  // Captured on mount — the moment the block entered edit mode — because the edits write through
  // to the content as they are typed. This ref IS the saved value 취소 restores.
  const opened = useRef(block)
  return (
    <article className="bg-card-well rounded-lg p-4">
      <div className="flex flex-wrap items-center gap-2">
        <FieldLabel
          id={`block-type-label-${index}`}
          htmlFor={`block-type-${index}`}
          className="sr-only"
        >
          {t('edit.blockType', { ns: 'posts', index: index + 1 })}
        </FieldLabel>
        {/* A `Listbox`, not a `SegmentedControl`: five Korean type names measure past 320px inside
            a card that already carries the move/delete row, and the fifth option only exists when
            the post has photos — so the switch would change width as well as content (THEME-29). */}
        <Listbox<BlockType>
          id={`block-type-${index}`}
          aria-labelledby={`block-type-label-${index}`}
          value={block.type}
          options={[
            { value: BlockType.TEXT, label: t('edit.blockTypeOption.text', { ns: 'posts' }) },
            { value: BlockType.HEADING, label: t('edit.blockTypeOption.heading', { ns: 'posts' }) },
            { value: BlockType.QUOTE, label: t('edit.blockTypeOption.quote', { ns: 'posts' }) },
            { value: BlockType.LIST, label: t('edit.blockTypeOption.list', { ns: 'posts' }) },
            ...(filenames.length > 0
              ? [
                  {
                    value: BlockType.IMAGE,
                    label: t('edit.blockTypeOption.image', { ns: 'posts' }),
                  },
                ]
              : []),
            // A group holds at least two photos (POST-106), so a post with one has no group to make.
            ...(filenames.length > 1
              ? [
                  {
                    value: BlockType.GALLERY,
                    label: t('edit.blockTypeOption.gallery', { ns: 'posts' }),
                  },
                ]
              : []),
            // Offered only when the post actually has a clip: a VIDEO block names an attached
            // video, and the save refuses one that names nothing (VIDEO-2).
            ...(videoFilenames.length > 0
              ? [
                  {
                    value: BlockType.VIDEO,
                    label: t('edit.blockTypeOption.video', { ns: 'posts' }),
                  },
                ]
              : []),
          ]}
          onChange={(type) => onChange(convertBlock(block, type, filenames, videoFilenames))}
          className="w-auto min-w-32"
        />
        <span className="ml-auto flex gap-1">
          {/* Leaving edit mode is part of moving, for the same reason as deleting: the rows are
              keyed by position, so a mount-time snapshot left open over the block that shifted into
              this slot would overwrite THAT block on 취소. */}
          <Button
            variant="ghost"
            aria-label={t('edit.moveUp', { ns: 'posts', index: index + 1 })}
            disabled={index === 0}
            onClick={() => {
              onMove(-1)
              onDone()
            }}
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            aria-label={t('edit.moveDown', { ns: 'posts', index: index + 1 })}
            disabled={index === blockCount - 1}
            onClick={() => {
              onMove(1)
              onDone()
            }}
          >
            ↓
          </Button>
          {/* Leaving edit mode is part of deleting: the rows are keyed by position, so without it
              the open editor would stay mounted over whichever block shifted up into this slot. */}
          <Button
            variant="ghost"
            disabled={blockCount === 1}
            onClick={() => {
              onRemove()
              onDone()
            }}
          >
            {t('action.delete', { ns: 'common' })}
          </Button>
        </span>
      </div>
      <BlockFields
        block={block}
        index={index}
        filenames={filenames}
        videoFilenames={videoFilenames}
        onChange={onChange}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onDone}>
          {t('action.save', { ns: 'common' })}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            onChange(opened.current)
            onDone()
          }}
        >
          {t('action.cancel', { ns: 'common' })}
        </Button>
      </div>
    </article>
  )
}

function HeaderFields({
  content,
  onChange,
  onDone,
}: {
  content: PostContent
  onChange: (content: PostContent) => void
  onDone: () => void
}) {
  const { t } = useTranslation(['posts', 'common'])
  // Only the three fields this editor owns. Snapshotting the whole PostContent would make 취소
  // revert block edits made while the header happened to be open — the two editors are independent.
  const opened = useRef({ title: content.title, summary: content.summary, tags: [...content.tags] })
  return (
    <div className="bg-card-well mt-6 grid gap-4 rounded-lg p-4 sm:mt-12">
      <div>
        <FieldLabel htmlFor="generated-title">{t('edit.bodyTitle', { ns: 'posts' })}</FieldLabel>
        <TextField
          id="generated-title"
          value={content.title}
          onChange={(event) => onChange(postContentWith(content, { title: event.target.value }))}
          className="mt-1"
        />
      </div>
      <div>
        <FieldLabel htmlFor="generated-summary">{t('edit.summary', { ns: 'posts' })}</FieldLabel>
        <Textarea
          id="generated-summary"
          rows={3}
          autoGrow
          value={content.summary}
          onChange={(event) => onChange(postContentWith(content, { summary: event.target.value }))}
          className="max-h-field mt-1"
        />
      </div>
      <div>
        <FieldLabel htmlFor="generated-tags">{t('tags', { ns: 'posts' })}</FieldLabel>
        <TextField
          id="generated-tags"
          value={content.tags.join(', ')}
          onChange={(event) =>
            onChange(
              postContentWith(content, {
                tags: event.target.value
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              }),
            )
          }
          placeholder={t('edit.tagPlaceholder', { ns: 'posts' })}
          className="mt-1"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onDone}>
          {t('action.save', { ns: 'common' })}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            onChange(postContentWith(content, { ...opened.current }))
            onDone()
          }}
        >
          {t('action.cancel', { ns: 'common' })}
        </Button>
      </div>
    </div>
  )
}

function BlockFields({
  block,
  index,
  filenames,
  videoFilenames,
  onChange,
}: {
  block: Block
  index: number
  filenames: string[]
  videoFilenames: string[]
  onChange: (block: Block) => void
}) {
  const { t } = useTranslation('posts')
  if (block.type === BlockType.GALLERY) {
    return <GalleryFields block={block} index={index} filenames={filenames} onChange={onChange} />
  }
  if (block.type === BlockType.IMAGE || block.type === BlockType.VIDEO) {
    // A VIDEO block carries the IMAGE fields and none of its own (VIDEO-2), so the same three
    // controls edit it — only the list it picks from differs.
    const isVideo = block.type === BlockType.VIDEO
    const names = isVideo ? videoFilenames : filenames
    return (
      <div className="mt-3 grid gap-3">
        <FieldLabel id={`block-image-label-${index}`} htmlFor={`block-image-${index}`}>
          {isVideo ? t('edit.attachedVideo') : t('edit.attachedPhoto')}
        </FieldLabel>
        <Listbox
          id={`block-image-${index}`}
          aria-labelledby={`block-image-label-${index}`}
          value={block.file}
          options={names.map((filename) => ({ value: filename, label: filename }))}
          onChange={(file) => onChange(blockWith(block, { file }))}
        />
        <TextField
          aria-label={t('edit.altText')}
          value={block.alt}
          onChange={(event) => onChange(blockWith(block, { alt: event.target.value }))}
          placeholder={t('edit.photoDescription')}
        />
        <TextField
          aria-label={t('edit.caption')}
          value={block.caption}
          onChange={(event) => onChange(blockWith(block, { caption: event.target.value }))}
          placeholder={t('edit.captionPlaceholder')}
        />
      </div>
    )
  }
  if (block.type === BlockType.LIST) {
    return (
      <Textarea
        aria-label={t('edit.listLabel', { index: index + 1 })}
        rows={3}
        autoGrow
        value={block.items.join('\n')}
        onChange={(event) => onChange(blockWith(block, { items: event.target.value.split('\n') }))}
        className="mt-3"
      />
    )
  }
  return (
    <div className="mt-3 grid gap-3">
      {block.type === BlockType.HEADING && (
        <Listbox<number>
          aria-label={t('edit.headingLevel')}
          value={block.level}
          options={[1, 2, 3, 4, 5, 6].map((level) => ({
            value: level,
            label: t('edit.headingOption', { level }),
          }))}
          onChange={(level) => onChange(blockWith(block, { level }))}
        />
      )}
      <Textarea
        aria-label={t('edit.blockContent', { index: index + 1 })}
        rows={block.type === BlockType.HEADING ? 1 : 3}
        autoGrow
        value={block.content}
        onChange={(event) => onChange(blockWith(block, { content: event.target.value }))}
      />
    </div>
  )
}

/** A photo group's card (POST-106): its layout, its photos as an ordered list that can be moved,
 *  removed down to two and added to up to PHOTO_GROUP_MAX, and the group's one alt and caption. */
function GalleryFields({
  block,
  index,
  filenames,
  onChange,
}: {
  block: Block
  index: number
  filenames: string[]
  onChange: (block: Block) => void
}) {
  const { t } = useTranslation('posts')
  const remaining = filenames.filter((filename) => !block.files.includes(filename))
  const layout = block.layout === GalleryLayout.SLIDE ? 'slide' : 'collage'
  const setFiles = (files: string[]) => onChange(blockWith(block, { files }))
  return (
    <div className="mt-3 grid gap-3">
      <SegmentedControl
        ariaLabel={t('edit.group.layout')}
        value={layout}
        options={[
          { value: 'collage', label: t('photoGroup.collage') },
          { value: 'slide', label: t('photoGroup.slide') },
        ]}
        onChange={(value) =>
          onChange(
            blockWith(block, {
              layout: value === 'slide' ? GalleryLayout.SLIDE : GalleryLayout.COLLAGE,
            }),
          )
        }
      />
      <FieldLabel id={`block-group-photos-${index}`}>{t('edit.group.photos')}</FieldLabel>
      <SortableList
        density="compact"
        labels={{ drag: t('edit.group.drag'), up: t('edit.group.up'), down: t('edit.group.down') }}
        onReorder={(from, to) => {
          const files = [...block.files]
          const [moved] = files.splice(from, 1)
          files.splice(to, 0, moved!)
          setFiles(files)
        }}
        items={block.files.map((file, position) => ({
          id: `${file}:${position}`,
          content: (
            <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <Typography variant="body" as="span" className="min-w-0 break-all">
                {file}
              </Typography>
              <Button
                variant="ghost"
                aria-label={t('edit.group.remove', { filename: file })}
                // A group holds at least two photos; to stand one alone, turn it into a 사진.
                disabled={block.files.length <= 2}
                onClick={() => setFiles(block.files.filter((_, at) => at !== position))}
              >
                ✕
              </Button>
            </span>
          ),
        }))}
      />
      <Listbox<string>
        aria-label={t('edit.group.add')}
        value=""
        placeholder={t('edit.group.add')}
        options={remaining.map((filename) => ({ value: filename, label: filename }))}
        disabled={remaining.length === 0 || block.files.length >= PHOTO_GROUP_MAX}
        onChange={(filename) => setFiles([...block.files, filename])}
      />
      <TextField
        aria-label={t('edit.altText')}
        value={block.alt}
        onChange={(event) => onChange(blockWith(block, { alt: event.target.value }))}
        placeholder={t('edit.photoDescription')}
      />
      <TextField
        aria-label={t('edit.caption')}
        value={block.caption}
        onChange={(event) => onChange(blockWith(block, { caption: event.target.value }))}
        placeholder={t('edit.captionPlaceholder')}
      />
    </div>
  )
}

/** The type picker's change (POST-106). A 사진 turned into a group keeps its photo first and adds
 *  the next attached photo; a group turned into a 사진 keeps its first photo with the alt and the
 *  caption; every other change starts the new type fresh, as it always has. */
function convertBlock(
  block: Block,
  type: BlockType,
  filenames: string[],
  videoFilenames: string[],
): Block {
  if (block.type === BlockType.IMAGE && type === BlockType.GALLERY && block.file !== '') {
    const next = filenames.find((filename) => filename !== block.file)
    return newBlock({
      type,
      files: next ? [block.file, next] : [block.file],
      layout: GalleryLayout.COLLAGE,
      alt: block.alt,
      caption: block.caption,
    })
  }
  if (block.type === BlockType.GALLERY && type === BlockType.IMAGE && block.files.length > 0) {
    return newBlock({ type, file: block.files[0], alt: block.alt, caption: block.caption })
  }
  return freshBlock(type, filenames, videoFilenames[0])
}

function freshBlock(type: BlockType, images: string[] = [], firstVideo?: string): Block {
  switch (type) {
    case BlockType.HEADING:
      return newBlock({
        type,
        level: 2,
        content: i18next.t('edit.newBlock.heading', { ns: 'posts' }),
      })
    case BlockType.QUOTE:
      return newBlock({
        type,
        content: i18next.t('edit.newBlock.quote', { ns: 'posts' }),
      })
    case BlockType.LIST:
      return newBlock({
        type,
        items: [i18next.t('edit.newBlock.list', { ns: 'posts' })],
      })
    case BlockType.IMAGE:
      return newBlock({ type, file: images[0] ?? '' })
    case BlockType.GALLERY:
      return newBlock({ type, files: images.slice(0, 2), layout: GalleryLayout.COLLAGE })
    case BlockType.VIDEO:
      return newBlock({ type, file: firstVideo ?? '' })
    default:
      return newBlock({
        type: BlockType.TEXT,
        content: i18next.t('edit.newBlock.text', { ns: 'posts' }),
      })
  }
}

function validContent(
  content: PostContent,
  filenames: string[],
  videoFilenames: string[],
): boolean {
  if (content.blocks.length === 0) return false
  return content.blocks.every((block) => {
    if (block.type === BlockType.IMAGE) return filenames.includes(block.file)
    // What the server's save refuses, refused here first (POST-106).
    if (block.type === BlockType.GALLERY)
      return (
        block.files.length >= 2 &&
        block.files.length <= PHOTO_GROUP_MAX &&
        new Set(block.files).size === block.files.length &&
        block.files.every((file) => filenames.includes(file)) &&
        (block.layout === GalleryLayout.COLLAGE || block.layout === GalleryLayout.SLIDE)
      )
    // A filename is unique across the two kinds, so a VIDEO block naming a photo is the wrong
    // block type — refused here exactly as the server refuses it.
    if (block.type === BlockType.VIDEO) return videoFilenames.includes(block.file)
    if (block.type === BlockType.LIST)
      return block.items.length > 0 && block.items.every((item) => item.trim() !== '')
    if (block.type === BlockType.HEADING)
      return block.content.trim() !== '' && block.level >= 1 && block.level <= 6
    return (
      (block.type === BlockType.TEXT || block.type === BlockType.QUOTE) &&
      block.content.trim() !== ''
    )
  })
}

function saveLabel(state: ReturnType<typeof useContentAutosave>['state']) {
  switch (state) {
    // Waiting, running and done saves say nothing; only trouble speaks (owner 2026-11-16).
    case 'error':
      return i18next.t('state.saveFailed', { ns: 'common' })
    case 'conflict':
      return i18next.t('state.conflict', { ns: 'common' })
    default:
      return ''
  }
}
