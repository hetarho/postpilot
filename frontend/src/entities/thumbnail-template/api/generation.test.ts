import { runThumbnail, THUMBNAIL_DELAY_MS } from './generation'
import { THUMBNAIL_MODELS, thumbnailStore } from './template-store'

afterEach(() => vi.useRealTimers())

async function run(templateId: string, photo: string) {
  const template = thumbnailStore.snapshot().templates.find((each) => each.id === templateId)!
  vi.useFakeTimers()
  const pending = runThumbnail({
    request: template.request,
    examples: template.examples,
    photo,
    text: '성수동 라테 한 잔',
    conditions: ['음료가 크게 보이게'],
    model: THUMBNAIL_MODELS[0]!,
  })
  await vi.advanceTimersByTimeAsync(THUMBNAIL_DELAY_MS)
  return pending
}

it('answers the seongsu demo photo with each of the owner’s templates’ own result', async () => {
  for (const id of ['handwritten-title', 'white-band', 'film-tone'])
    expect((await run(id, 'cafe-exterior')).image).toMatch(
      new RegExp(`examples/${id}--cafe-exterior\\.webp`),
    )
})

it('answers a photo the template has no result for with its first example', async () => {
  expect((await run('white-band', 'cafe-dessert')).image).toMatch(
    /examples\/white-band--stay-exterior\.webp/,
  )
})

it('answers a new request with the library’s result for that photo, words as asked', async () => {
  vi.useFakeTimers()
  const pending = runThumbnail({
    request: '가장자리에 연필 낙서를 더하고 제목을 써 주세요.',
    examples: [],
    photo: 'cafe-exterior',
    text: '성수동 라테 한 잔',
    model: THUMBNAIL_MODELS[0]!,
  })
  await vi.advanceTimersByTimeAsync(THUMBNAIL_DELAY_MS)
  expect((await pending).image).toMatch(/examples\/(handwritten-title|white-band)--cafe-exterior/)
})

it('sends the request with the words and conditions, and settles under its ceiling', async () => {
  const before = thumbnailStore.snapshot().spent
  const result = await run('handwritten-title', 'cafe-latte')
  expect(result.prompt).toContain('글자: “성수동 라테 한 잔”')
  expect(result.prompt).toContain('광고주 조건: 음료가 크게 보이게')
  expect(result.usedCredits + result.returnedCredits).toBe(result.maxCredits)
  expect(thumbnailStore.snapshot().spent).toBe(before + result.usedCredits)
})
