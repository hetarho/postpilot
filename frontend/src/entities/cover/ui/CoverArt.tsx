import { createElement, useId, useMemo, type ReactNode } from 'react'
import { twMerge } from '@/shared/lib'
import { coverScene, type CoverSceneInput, type SvgNode } from '../model/scene'

/** SVG's attribute names as React spells them. */
function reactName(name: string): string {
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

function draw(item: SvgNode, key: number): ReactNode {
  const props: Record<string, string | number> = { key }
  for (const [name, value] of Object.entries(item.attrs)) props[reactName(name)] = value
  return createElement(
    item.tag,
    props,
    item.text ?? item.children?.map((child, index) => draw(child, index)),
  )
}

/** One cover as it will be saved: the decoration, the owner's photo as it is and the title the
 *  app sets. A reference design is the same drawing with no photo and no words (`photoHref` and
 *  `title` absent), so a frame looks the same in every place it is shown. */
export function CoverArt({
  label,
  className,
  ...input
}: Omit<CoverSceneInput, 'idPrefix'> & {
  /** What the picture is, for a screen reader. */
  label: string
  className?: string
}) {
  const prefix = `cover${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const { look, variant, ratio, follow, title, photoHref, logo } = input
  const scene = useMemo(
    () => coverScene({ look, variant, ratio, follow, title, photoHref, logo, idPrefix: prefix }),
    [look, variant, ratio, follow, title, photoHref, logo, prefix],
  )
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      className={twMerge('block h-auto w-full rounded-lg shadow-sm', className)}
    >
      {scene.nodes.map((item, index) => draw(item, index))}
    </svg>
  )
}
