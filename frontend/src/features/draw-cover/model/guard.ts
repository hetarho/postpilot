/** Words that ask for something real to be drawn — a product, a shop, a person, a mark. The cover
 *  is drawn from colours, lines and texture only, so a request naming one is refused before it
 *  reaches the AI rather than drawn and regretted. A word list, not a judgement: it reads what was
 *  typed, and says which word it stopped on. */
const REAL_THINGS = [
  '사람',
  '얼굴',
  '인물',
  '여자',
  '남자',
  '아이',
  '모델',
  '가게',
  '매장',
  '카페 외관',
  '간판',
  '건물',
  '로고',
  '상표',
  '브랜드',
  '제품',
  '상품',
  '병',
  '패키지',
  '포장',
  '용기',
  '세럼',
  '사진처럼',
  '실사',
  '글자',
  '문구',
]

export function realThingRequested(text: string): string | undefined {
  const value = text.replace(/\s+/g, ' ')
  // The word that comes first in what was typed, the longer one where two start together, so
  // '세럼 병' is refused on 세럼 rather than on 병.
  return REAL_THINGS.filter((word) => value.includes(word)).sort(
    (a, b) => value.indexOf(a) - value.indexOf(b) || b.length - a.length,
  )[0]
}
