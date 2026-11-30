import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `thumbnails` namespace (ARCH-16): the comparison hub of option 1. */
export const i18n = {
  namespace: 'thumbnails',
  ko: {
    hub: {
      eyebrow: '외부 기획 비교 · 안1',
      title: '사진 그대로, 한 번 만든 틀',
      concept:
        '사진은 손대지 않고 앱이 글자를 얹습니다. AI는 틀의 둘레 장식을 한 번만 그리고, 마켓은 구조와 배치를 무료로 주고받는 조용한 자료실입니다.',
      axesTitle: '고른 축',
      axes: {
        material: '재료 · 내 사진 + 글자 레이아웃 (틀에 속한 AI 둘레 장식 선택)',
        place: '위치 · ⑤ 완성 단계',
        frame: '틀 성격 · 고정 레이아웃 틀',
        market: '마켓 · 단순 자료실',
        importing: '가져오기 · 그대로 사본 (공개본은 고정 문구·사진·장식이 빠진 구조와 배치)',
        money: '돈 · 무료 (판매 없음)',
      },
      sceneTitle: '장면',
      scene:
        '성수동 카페 협찬 글을 마무리하던 지연 씨가 ⑤ 완성에서 “대표 이미지 만들기”를 누릅니다. ‘카페 기록’ 템플릿에 연결해 둔 ‘연두 손그림’ 틀이 이미 적용돼 있어, 라테 사진을 고르고 제목을 두 줄로 줄여 저장합니다. 크레딧은 쓰지 않았습니다.',
      screensTitle: '화면',
      screens: '안1의 화면',
      open: '열기',
      entry: '들어오는 길: {{path}}',
      screen: {
        frame: { name: '틀 만들기', entry: '홈 > 썸네일 > 새 틀 만들기 (또는 틀 누르기)' },
        post: { name: '대표 이미지 편집', entry: '⑤ 완성 > 대표 이미지 만들기 또는 다시 편집' },
        finish: { name: '완성 (기존 화면 변경)', entry: '글 > 성수동 라테 한 잔 > ⑤ 완성' },
        market: { name: '마켓', entry: '하단 탭 마켓' },
        item: { name: '항목 상세', entry: '마켓 > 카페 기록 구조' },
        share: { name: '공개 전 점검', entry: '템플릿 > 카페 기록 > 마켓에 공유하기' },
      },
      alsoTitle: '함께 바뀐 화면',
      also: {
        home: {
          name: '홈 · 글쓰기 키트 여섯 조각',
          entry: '템플릿과 썸네일이 연결돼 있으면 두 조각 사이에 짧은 선',
        },
        thumbnails: { name: '썸네일 틀 목록', entry: '홈 > 썸네일 조각' },
        frameEdit: { name: '틀 편집 (연두 손그림)', entry: '썸네일 > 연두 손그림' },
        frameItem: { name: '썸네일 틀 항목', entry: '마켓 > 사진 크게' },
        tournament: {
          name: 'AI 토너먼트 · 썸네일 장식 단계',
          entry: '하단 탭 토너먼트 > 지금 쓰는 AI',
        },
        template: { name: '템플릿 · 마켓에 공유하기', entry: '홈 > 템플릿 > 카페 기록' },
      },
      statesTitle: '상태 보기',
      states: {
        marketEmpty: '마켓 빈 상태',
        thumbnailsEmpty: '썸네일 틀 빈 상태',
        frameShare: '썸네일 틀 공개 전 점검',
      },
      demosTitle: '시연 준비',
      demosHelp: '새로고침하면 처음 상태로 돌아가요.',
      demos: {
        stale: '제목이 바뀐 대표 이미지로 완성 화면 보기',
        staleHelp: '예전 제목으로 만든 대표 이미지를 넣고 ⑤ 완성을 열어요.',
        address: '주소가 남은 템플릿으로 공개 전 점검 보기',
        addressHelp: '주소·전화번호가 든 주제가 있는 템플릿을 하나 만들고 점검 화면을 열어요.',
        addressTemplate: '성수 카페 투어',
      },
    },
  },
  en: {
    hub: {
      eyebrow: 'Outside plans compared · Option 1',
      title: 'Your photo as it is, a frame made once',
      concept:
        'The photo is left alone and the app writes the words on it. AI draws a frame’s decoration once, and the market is a quiet free library of structures and layouts.',
      axesTitle: 'Chosen axes',
      axes: {
        material:
          'Material · your photo + a text layout (an optional AI decoration that belongs to the frame)',
        place: 'Where · step ⑤ Finish',
        frame: 'Frame · a fixed layout',
        market: 'Market · a plain library',
        importing:
          'Taking · a plain copy (the public copy is the structure and layout without fixed text, photos or decoration)',
        money: 'Money · free (nothing sold)',
      },
      sceneTitle: 'Scene',
      scene:
        'Finishing a sponsored Seongsu café post, Jiyeon presses “Make a cover image” on ⑤ Finish. The “Lime hand-drawn” frame linked to the “Café notes” template is already on, so she picks the latte photo, trims the title to two lines and saves. No credits used.',
      screensTitle: 'Screens',
      screens: 'Screens of option 1',
      open: 'Open',
      entry: 'Way in: {{path}}',
      screen: {
        frame: { name: 'Make a frame', entry: 'Home > Thumbnail > New frame (or press a frame)' },
        post: {
          name: 'Edit the cover image',
          entry: '⑤ Finish > Make a cover image or Edit again',
        },
        finish: {
          name: 'Finish (existing screen changed)',
          entry: 'Posts > Seongsu latte > ⑤ Finish',
        },
        market: { name: 'Market', entry: 'The Market tab' },
        item: { name: 'Item detail', entry: 'Market > Café notes structure' },
        share: {
          name: 'Check before sharing',
          entry: 'Templates > Café notes > Share to the market',
        },
      },
      alsoTitle: 'Screens changed with it',
      also: {
        home: {
          name: 'Home · six-piece writing kit',
          entry: 'A short line joins template and thumbnail when linked',
        },
        thumbnails: { name: 'Thumbnail frames', entry: 'Home > Thumbnail piece' },
        frameEdit: { name: 'Edit frame (Lime hand-drawn)', entry: 'Thumbnail > Lime hand-drawn' },
        frameItem: { name: 'Thumbnail frame item', entry: 'Market > Photo large' },
        tournament: { name: 'AI Arena · cover decoration stage', entry: 'Arena tab > AI in use' },
        template: {
          name: 'Template · Share to the market',
          entry: 'Home > Templates > Café notes',
        },
      },
      statesTitle: 'States',
      states: {
        marketEmpty: 'Empty market',
        thumbnailsEmpty: 'No thumbnail frames',
        frameShare: 'Check a frame before sharing',
      },
      demosTitle: 'Demo set-up',
      demosHelp: 'A reload starts over.',
      demos: {
        stale: 'See Finish with a cover made from an older title',
        staleHelp: 'Adds a cover made with an earlier title and opens ⑤ Finish.',
        address: 'See the check with an address left in a template',
        addressHelp:
          'Makes a template whose topics hold an address and a phone number, then opens the check.',
        addressTemplate: 'Seongsu café tour',
      },
    },
  },
} as const satisfies I18nFragment
