/** The variant's screen list as the comparison hub shows it: each screen's number, name, the way
 *  a user reaches it, and the addresses that open it directly (with a data state where it has
 *  one). Prototype guidance, not product copy: it names the seeded posts on purpose. */
export interface ShowcaseScreen {
  id: string
  name: string
  path: string
  /** `reload`: a data state read when the page first loads (`?mock=`), so the link reloads. */
  links: readonly { label: string; href: string; reload?: boolean }[]
}

export const SHOWCASE_SCREENS: readonly ShowcaseScreen[] = [
  {
    id: '3-1',
    name: '표지 준비',
    path: '글 › 주말 정리 기록 › ① 생성의 내용 화면 › 가제 아래 “표지 준비”',
    links: [
      { label: '표지 준비 (주말 정리 기록)', href: '/posts/weekend-tidy/cover' },
      { label: '내용 화면에서 시작', href: '/posts/weekend-tidy' },
      { label: '협찬 글의 안내 (애월 숙소)', href: '/posts/aewol-stay/cover' },
    ],
  },
  {
    id: '3-2',
    name: '초안 고르기',
    path: '표지 준비 › “초안 4장 그리기”',
    links: [
      { label: '미리 그려 둔 초안 (제주 돌담집)', href: '/posts/jeju-house/cover?step=drafts' },
    ],
  },
  {
    id: '3-3',
    name: '표지 마무리',
    path: '초안 고르기 › “초안 N로 완성”, 또는 ⑤ 완성 › “표지 다시 열기”',
    links: [
      {
        label: '⑤에서 다시 연 마무리 · 제목 바뀜 (성수동 라테)',
        href: '/posts/seongsu-latte/cover?step=finish&from=finish',
      },
    ],
  },
  {
    id: '⑤',
    name: '완성 화면의 표지 영역',
    path: '글 › 성수동 라테 한 잔 › ⑤ 완성',
    links: [{ label: '⑤ 완성 (표지 있음)', href: '/posts/seongsu-latte' }],
  },
  {
    id: '3-4',
    name: '둘러보기',
    path: '하단 탭 “둘러보기”',
    links: [
      { label: '표지 스타일', href: '/explore' },
      { label: '글 템플릿', href: '/explore?kind=template' },
      { label: '빈 상태', href: '/explore?empty=1' },
    ],
  },
  {
    id: '3-5',
    name: '만드는 법 상세',
    path: '둘러보기 › 항목',
    links: [
      { label: '표지 스타일 · 종이와 선', href: '/explore/recipe-paper-line' },
      { label: '글 템플릿 · 메뉴판처럼 쓰는 맛집 기록', href: '/explore/recipe-tmpl-menu' },
    ],
  },
  {
    id: '3-6',
    name: '만드는 법 올리기',
    path: '홈 › 썸네일 › 스타일 › 메뉴 “만드는 법 올리기” (템플릿은 템플릿 화면의 같은 버튼)',
    links: [
      { label: '스타일 · 종이와 선', href: '/thumbnails/style-paper-line/share' },
      { label: '템플릿 · 카페 기록', href: '/templates/tmpl-cafe/share' },
    ],
  },
  {
    id: '스타일',
    name: '스타일 편집',
    path: '홈 › 썸네일 › 스타일',
    links: [
      { label: '종이와 선', href: '/thumbnails/style-paper-line' },
      { label: '만드는 법으로 새 스타일', href: '/thumbnails/new?recipe=recipe-headline' },
    ],
  },
  {
    id: '썸네일',
    name: '썸네일 (내 스타일)',
    path: '홈 › 썸네일 조각',
    links: [
      { label: '내 스타일', href: '/thumbnails' },
      { label: '빈 상태', href: '/thumbnails?empty=1' },
    ],
  },
  {
    id: '홈',
    name: '홈 그림 (조각 6개)',
    path: '하단 탭 “홈”',
    links: [
      { label: '홈', href: '/' },
      { label: '빈 키트 (새로 불러옴)', href: '/?mock=empty', reload: true },
    ],
  },
  {
    id: 'AI',
    name: 'AI 선택의 “표지 그리기” 행',
    path: '하단 탭 “AI 선택” › 지금 쓰는 AI',
    links: [{ label: '지금 쓰는 AI', href: '/ai-models#ai-in-use' }],
  },
  {
    id: '템플릿',
    name: '참고해서 내 템플릿 만들기',
    path: '둘러보기 › 글 템플릿 › “참고해서 내 템플릿 만들기”',
    links: [
      { label: '구성 메모를 참고 자료로 연 대화', href: '/templates/new?recipe=recipe-tmpl-menu' },
    ],
  },
]

export const SHOWCASE_FLOWS: readonly string[] = [
  '표지: 글 › 주말 정리 기록 › 내용 › 표지 준비 › 초안 4장 그리기 › 초안 고르기 › 완성 › 글자 고치기 · 이미지 저장 › 이 표지로 계속 쓰기',
  '받기: 둘러보기 › 종이와 선 › 이 방법으로 내 스타일 만들기 › 색·느낌 고쳐 저장 › 썸네일에 보임 › 글의 표지 준비에서 고르기',
  '올리기: 썸네일 › 스타일 › 메뉴 › 만드는 법 올리기 › 느낌 읽고 고치기 · 분류 · 확인 두 개 › 공개하기 › 둘러보기에 보임',
]
