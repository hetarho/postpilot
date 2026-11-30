import { THUMBNAIL_MARKET_PREVIEW } from '@/shared/config'

/** The owner's writing kit: the things that make a post high quality AND theirs. Every figure
 *  here is read from the account's own data — a voice's own readiness meter, the lists of
 *  templates, guidelines and memories, the write stage's chosen model — and nothing is a made-up
 *  progress number. A list counts as ready from its first entry; only the voice has a real
 *  in-between, its readiness meter (VOICE-9). */

/** Every piece there may be, 썸네일 among them. */
const ALL_KIT_KEYS = ['voice', 'template', 'thumbnail', 'guideline', 'ai', 'memory'] as const
export type KitKey = (typeof ALL_KIT_KEYS)[number]

/** Around the picture clockwise from the top, which is also the order they are read in as a
 *  column. 말투 and 기억 — what makes a post the owner's own — sit side by side at the top left;
 *  템플릿, 지침 and the AI — what makes it good — fill the rest of the circle. With the thumbnail
 *  and market prototype on, 썸네일 (the reusable requests the image AI draws a 대표 이미지 from, a
 *  kit piece of the same order as the template) stands beside 템플릿: six pieces, not five. */
export const KIT_KEYS: readonly KitKey[] = THUMBNAIL_MARKET_PREVIEW
  ? ALL_KIT_KEYS
  : ['voice', 'template', 'guideline', 'ai', 'memory']
/** `failed`: the piece's data could not be read, so nothing is claimed about it either way. */
export type KitState = 'loading' | 'failed' | 'empty' | 'partial' | 'ready'

export const KIT_HREF: Record<KitKey, string> = {
  voice: '/voices',
  template: '/templates',
  thumbnail: '/thumbnails',
  guideline: '/guidelines',
  ai: '/ai-models',
  memory: '/memories',
}

/** Where on its screen a piece is made ready, when that is not the screen's top: the writing AI
 *  is chosen under AI 토너먼트's 지금 쓰는 AI, below the comparisons that open the tab. */
export const KIT_HASH: Partial<Record<KitKey, string>> = { ai: 'ai-in-use' }

/** The pieces whose default 홈 changes in place, from a dropdown beside the piece's name: the 기본
 *  말투 (VOICE-12), the template the next new post starts on (remembered on this browser, see
 *  `lastTemplate` in entities/template), the 기본 지침 in use (GUIDE-43) and the write stage's model.
 *  기억 has no default (MEM-29), so it is only the way to its screen. */
export const KIT_DEFAULT_KEYS = [
  'voice',
  'template',
  'guideline',
  'ai',
] as const satisfies readonly KitKey[]
export type KitDefaultKey = (typeof KIT_DEFAULT_KEYS)[number]
export function hasKitDefault(key: KitKey): key is KitDefaultKey {
  return (KIT_DEFAULT_KEYS as readonly KitKey[]).includes(key)
}

/** Where 홈's 다음 opens when it can go straight to the making: a template has one way to be
 *  made — the conversation — so its next step starts it rather than the list it will join. */
export const KIT_NEXT_HREF: Partial<Record<KitKey, string>> = {
  template: '/templates/new',
  thumbnail: '/thumbnails/new',
}

/** What an element's one fact line names. Never a figure the account does not hold. */
export type KitFact =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'none' }
  /** `isDefault`: whether new posts are written in it (POST-101); with no 기본 a post starts on
   *  말투 없음, so a made voice that is not the 기본 is never named as the one posts use. */
  | { kind: 'voice'; name: string; percent: number; made: boolean; isDefault: boolean }
  | { kind: 'count'; count: number; lead?: string }
  /** The template the next new post starts on, once one has been specified: null is 없음. */
  | { kind: 'template'; count: number; name: string | null }
  | { kind: 'defaultsOnly'; count: number }
  | { kind: 'model'; label: string }
  | { kind: 'unavailable' }

export interface KitElement {
  key: KitKey
  href: string
  state: KitState
  /** How much of the ring is drawn, 0–1: a voice's own meter, otherwise all or nothing. */
  fill: number
  fact: KitFact
}

const LOADING = (key: KitKey): KitElement => ({
  key,
  href: KIT_HREF[key],
  state: 'loading',
  fill: 0,
  fact: { kind: 'loading' },
})

/** A piece whose list could not be read: neither ready nor missing, and never the next step. */
export const failedElement = (key: KitKey): KitElement => ({
  key,
  href: KIT_HREF[key],
  state: 'failed',
  fill: 0,
  fact: { kind: 'failed' },
})

interface VoiceLike {
  name: string
  made: boolean
  readinessPercent: number
  isDefault: boolean
}

/** 말투: the voice a new post is written in — the default, else the most nearly made one. Ready
 *  once that voice is made (it has a published analysis); until then its own readiness meter. */
export function voiceElement(active: readonly VoiceLike[], pending: boolean): KitElement {
  if (pending) return LOADING('voice')
  const voice =
    active.find((candidate) => candidate.isDefault) ??
    active.find((candidate) => candidate.made) ??
    [...active].sort((a, b) => b.readinessPercent - a.readinessPercent)[0]
  if (!voice)
    return { key: 'voice', href: KIT_HREF.voice, state: 'empty', fill: 0, fact: { kind: 'none' } }
  const percent = voice.made ? 100 : Math.max(0, Math.min(100, Math.round(voice.readinessPercent)))
  return {
    key: 'voice',
    href: KIT_HREF.voice,
    state: voice.made ? 'ready' : 'partial',
    fill: percent / 100,
    fact: {
      kind: 'voice',
      name: voice.name,
      percent,
      made: voice.made,
      isDefault: voice.isDefault,
    },
  }
}

/** 템플릿 · 기억: ready from the first one. The template's fact names the one the next new post
 *  starts on once the owner has specified one (`chosen`: its id, or '' for 없음, already checked
 *  against the list); until then, the most used template, so the picture says which shape the
 *  owner actually writes in. */
export function listElement(
  key: 'template' | 'memory',
  items: readonly { id?: string; name?: string; postCount?: number }[],
  pending: boolean,
  chosen?: string,
): KitElement {
  if (pending) return LOADING(key)
  if (items.length === 0)
    return { key, href: KIT_HREF[key], state: 'empty', fill: 0, fact: { kind: 'none' } }
  if (key === 'template' && chosen !== undefined)
    return {
      key,
      href: KIT_HREF[key],
      state: 'ready',
      fill: 1,
      fact: {
        kind: 'template',
        count: items.length,
        name: items.find((item) => chosen && item.id === chosen)?.name ?? null,
      },
    }
  const lead =
    key === 'template'
      ? [...items].sort((a, b) => (b.postCount ?? 0) - (a.postCount ?? 0))[0]?.name
      : undefined
  return {
    key,
    href: KIT_HREF[key],
    state: 'ready',
    fill: 1,
    fact: { kind: 'count', count: items.length, lead },
  }
}

/** 지침: ready once the owner has written one of their own. Until then the product's 기본 지침
 *  still apply, and the fact says so rather than calling the writing rule-less. */
export function guidelineElement(own: number, defaultsInUse: number, pending: boolean): KitElement {
  if (pending) return LOADING('guideline')
  if (own > 0)
    return {
      key: 'guideline',
      href: KIT_HREF.guideline,
      state: 'ready',
      fill: 1,
      fact: { kind: 'count', count: own },
    }
  return {
    key: 'guideline',
    href: KIT_HREF.guideline,
    state: 'empty',
    fill: 0,
    fact: defaultsInUse > 0 ? { kind: 'defaultsOnly', count: defaultsInUse } : { kind: 'none' },
  }
}

/** 글 쓰는 AI: ready while the write stage has a usable model; a saved choice that can no longer
 *  be used asks to be chosen again. */
export function aiElement(
  selectedLabel: string | null,
  unavailable: boolean,
  pending: boolean,
): KitElement {
  if (pending) return LOADING('ai')
  if (selectedLabel)
    return {
      key: 'ai',
      href: KIT_HREF.ai,
      state: 'ready',
      fill: 1,
      fact: { kind: 'model', label: selectedLabel },
    }
  return {
    key: 'ai',
    href: KIT_HREF.ai,
    state: 'empty',
    fill: 0,
    fact: unavailable ? { kind: 'unavailable' } : { kind: 'none' },
  }
}

/** 썸네일: ready from the first thumbnail template, named by the one changed last. A thumbnail is
 *  never required: an empty one only leaves its ring open, and a post is written all the same. */
export function thumbnailElement(
  templates: readonly { name: string; updatedAt: string }[],
  pending = false,
): KitElement {
  if (pending) return LOADING('thumbnail')
  if (templates.length === 0)
    return {
      key: 'thumbnail',
      href: KIT_HREF.thumbnail,
      state: 'empty',
      fill: 0,
      fact: { kind: 'none' },
    }
  const lead = [...templates].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]!.name
  return {
    key: 'thumbnail',
    href: KIT_HREF.thumbnail,
    state: 'ready',
    fill: 1,
    fact: { kind: 'count', count: templates.length, lead },
  }
}

/** Which missing piece to point at first: nothing is written without the AI, then the owner's own
 *  voice, then the shape, the rules, the memories and, last, the optional thumbnail template. */
const NEXT_ORDER: readonly KitKey[] = [
  'ai',
  'voice',
  'template',
  'guideline',
  'memory',
  'thumbnail',
]

export function nextKitStep(elements: readonly KitElement[]): KitElement | undefined {
  for (const key of NEXT_ORDER) {
    const element = elements.find((candidate) => candidate.key === key)
    if (element && (element.state === 'empty' || element.state === 'partial')) return element
  }
  return undefined
}

export function kitSummary(elements: readonly KitElement[]) {
  const loading = elements.some((element) => element.state === 'loading')
  const ready = elements.filter((element) => element.state === 'ready').length
  return {
    loading,
    /** Some piece could not be read: the count would undercount it, so the screen says so. */
    failed: elements.some((element) => element.state === 'failed'),
    ready,
    total: elements.length,
    complete: !loading && ready === elements.length,
    /** The share the picture's halo glows with: the rings' own fills, averaged. */
    fill: elements.reduce((sum, element) => sum + element.fill, 0) / elements.length,
  }
}
