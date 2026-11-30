// The demo account's 대표 이미지 as the A/B variant thumbnail-marketplace/b opens on them (never
// shipped): one confirmed cover and one waiting on its advertiser's condition. The store reads it as
// its starting state; any other account (every unit test's) starts empty.
import type { CoverDraft, PostCover } from './types'

/** The demo account's id. */
export const DEMO_OWNER = 'haru'

const SEONGSU_COVER: CoverDraft = {
  photo: 'IMG_4115.jpg',
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  styleId: 'style-center',
  textMode: 'own',
  ownText: '성수동 라테 한 잔',
}

/** The demo account's covers: 성수동 라테's confirmed, 애월 숙소's with the advertiser's condition
 *  written and not yet ticked. */
export const DEMO_COVERS: Record<string, PostCover> = {
  'seongsu-latte': {
    slug: 'seongsu-latte',
    draft: SEONGSU_COVER,
    conditions: [{ id: 'seongsu-latte-1', text: '라테가 보이게', checked: true }],
    confirmed: SEONGSU_COVER,
    saved: false,
    setOnNaver: false,
  },
  'aewol-stay': {
    slug: 'aewol-stay',
    // Filled on first read from the post's own first photo and its template's style.
    draft: {
      photo: '',
      offsetX: 0,
      offsetY: 0,
      zoom: 1,
      styleId: '',
      textMode: 'title',
      ownText: '',
    },
    conditions: [{ id: 'aewol-stay-1', text: '숙소 전경이 보이게', checked: false }],
    saved: false,
    setOnNaver: false,
  },
}
