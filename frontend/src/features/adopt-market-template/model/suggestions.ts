/** The suggestion run's ceiling and what it settles at: one credit a place at most, one returned
 *  when more than one place was asked for. A stand-in for the run's own accounting. */
export function suggestionCost(places: number) {
  const max = Math.max(1, places)
  const used = places > 1 ? places - 1 : max
  return { max, used, returned: max - used }
}

const LINES: Record<string, string> = {
  첫인상: '문을 열자 바다 냄새가 먼저 들어왔어요',
  '방 소개': '방은 이렇게 생겼어요',
  총평: '한 줄로 말하면, 또 오고 싶은 곳이에요',
  '첫 모금': '첫 모금은 생각보다 고소했어요',
  '한 줄 총평': '한 줄로 남기면 이래요',
  '곁들인 메뉴': '같이 시킨 것도 적어 둘게요',
  '첫 주': '첫 주에는 이런 느낌이었어요',
}

/** The line suggested for the place before `before`. */
export function suggestedLine(before: string): string {
  return LINES[before] ?? `이제 ${before} 이야기를 해 볼게요`
}

/** How long the run takes here. */
export const SUGGESTION_DELAY_MS = 1500
