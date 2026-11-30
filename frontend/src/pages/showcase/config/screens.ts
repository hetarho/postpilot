/** The comparison hub's contents: this variant's name, its one-line idea and every screen it adds
 *  or changes, with the address that opens it and the way an owner reaches it in the app. Written
 *  for the A/B comparison only, in the plan's own Korean words. */
export const SHOWCASE = {
  name: '안2 · 다듬기 표지와 진열대',
  concept:
    '④ 다듬기에서 제목을 고치며 대표 이미지도 함께 다듬습니다. 사진은 그대로이고 AI 사진 손질은 TBD입니다. 마켓은 운영팀이 고른 진열이고, 받은 것은 내 표현으로 바꿔야 쓸 수 있습니다.',
  axes: '재료 = 내 사진 + 글자 레이아웃 · 위치 = ④ 다듬기 맨 위 블록 · 틀 = 글자 스타일 · 마켓 = 운영자가 고른 진열 · 가져오기 = 내 것으로 바꾼 뒤 사용 · 돈 = 크레딧 판매(판매자 70% · 플랫폼 30%)',
  scene:
    '제주 애월 독채 숙소 협찬 글을 쓰는 하준 씨가 다듬기에서 제목을 고치자 대표 이미지 글자도 함께 바뀝니다. 블록을 눌러 거실 사진으로 바꾸고 글자 스타일 ‘아래 흰 띠’를 고릅니다. 마켓에서 ‘숙소 후기, 동선 순서대로’ 템플릿을 20 크레딧에 받아 빈 문구 자리 세 곳을 자기 말로 정한 뒤 다음 글에 씁니다.',
} as const

export interface ShowcaseScreen {
  number: string
  name: string
  href: string
  way: string
  states?: readonly { label: string; href: string }[]
}

export const SHOWCASE_SCREENS: readonly ShowcaseScreen[] = [
  {
    number: '2-1',
    name: '다듬기의 대표 이미지 블록과 시트',
    href: '/posts/aewol-stay',
    way: '글 > 제주 애월 독채 숙소 2박 후기 > ④ 다듬기 > 제목 아래 ‘대표 이미지’ 블록을 누름',
  },
  {
    number: '2-1',
    name: '⑤ 완성의 이미지 저장 · 복사',
    href: '/posts/seongsu-latte',
    way: '글 > 성수동 라테 한 잔 > ⑤ 완성 (확정된 대표 이미지). 애월 글은 ④에서 확정한 뒤 ⑤로',
  },
  {
    number: '2-2',
    name: '손질 결과 (TBD · v1 아님)',
    href: '/thumbnails/retouch?post=aewol-stay',
    way: '대표 이미지 시트 > 흐린 ‘사진 손질 · TBD’ 줄 > 손질 결과 화면 미리보기',
  },
  {
    number: '2-3',
    name: '썸네일 스타일',
    href: '/thumbnails/style-white-band',
    way: '홈 > ‘썸네일’ 조각 > 아래 흰 띠, 또는 대표 이미지 시트의 ‘+ 새 스타일’',
    states: [
      { label: '썸네일 목록', href: '/thumbnails' },
      { label: '빈 목록', href: '/thumbnails?empty=1' },
      { label: '새 스타일', href: '/thumbnails/new' },
    ],
  },
  {
    number: '2-4',
    name: '마켓(진열)',
    href: '/market',
    way: '하단 탭 ‘마켓’',
    states: [
      { label: '빈 진열', href: '/market?empty=1' },
      { label: '항목 상세 · 20 크레딧', href: '/market/stay-flow' },
      { label: '항목 상세 · 무료', href: '/market/cafe-cup' },
      { label: '스타일 상세', href: '/market/hand-center' },
    ],
  },
  {
    number: '2-5',
    name: '내 것으로 바꾸기 (3걸음)',
    href: '/market/adopt/received-cafe-cup',
    way: '마켓 > 항목 > 받기 직후, 또는 템플릿 목록의 ‘준비 중’ 항목',
  },
  {
    number: '2-6',
    name: '진열 신청',
    href: '/market/submit?kind=template&id=tmpl-stay&entry=/templates',
    way: '홈 > 템플릿 > 숙소 후기 > ‘진열 신청’, 또는 썸네일 > 항목 메뉴 > ‘진열 신청’',
    states: [
      {
        label: '공개된 스타일의 상태',
        href: '/market/submit?kind=style&id=style-white-band&entry=/thumbnails',
      },
    ],
  },
  {
    number: '홈',
    name: '글쓰기 키트 · 템플릿과 썸네일 쌍 조각',
    href: '/',
    way: '하단 탭 ‘홈’. 다섯 자리 중 템플릿 자리를 두 칸이 나눠 써요',
  },
  {
    number: '계정',
    name: '크레딧 내역의 ‘판매로 받은 크레딧’',
    href: '/settings',
    way: '머리글의 계정 버튼 > 크레딧 내역',
  },
  {
    number: 'TBD',
    name: 'AI 토너먼트의 ‘사진 손질’ 단계 자리',
    href: '/ai-models#ai-in-use',
    way: '하단 탭 ‘AI 토너먼트’ > 지금 쓰는 AI',
  },
]

export const SHOWCASE_FLOWS: readonly { name: string; steps: string; href: string }[] = [
  {
    name: '대표 이미지',
    steps:
      '애월 글 ④ 다듬기 > 제목 고치기(글자가 따라 바뀜) > 블록 > 거실 사진 · 아래 흰 띠 > 광고주 조건 체크 > 대표 이미지로 확정 > 확정하기 > ⑤ 이미지 저장 · 복사 > 네이버에서 대표로 설정했어요',
    href: '/posts/aewol-stay',
  },
  {
    name: '받아서 쓰기',
    steps:
      '마켓 > 이번 진열 > 20 크레딧으로 받기 > 문구 자리 정하기(내 말투로 제안 받기) > 질문과 사진 자리 > 이름 붙이기 > 내 템플릿으로 저장 > 이 템플릿으로 새 글 쓰기',
    href: '/market',
  },
  {
    name: '진열 신청',
    steps:
      '템플릿 > 숙소 후기 > 진열 신청 > 공개본 보기 > 자동 표시 지우기 > 이름 · 가격 > 신청하기 > 검토 중 > 공개됨 (하나라도 그대로 두면 수정 필요)',
    href: '/templates/tmpl-stay',
  },
]
