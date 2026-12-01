import { runThumbnail, THUMBNAIL_DELAY_MS } from './generation'
import { THUMBNAIL_MODELS, thumbnailStore } from './template-store'

afterEach(() => vi.useRealTimers())

const PHOTO = { key: 'upload-1', url: 'blob:http://localhost/upload-1' }

async function run() {
  vi.useFakeTimers()
  const pending = runThumbnail({
    request: '팝아트 스타일로 굵은 윤곽선과 망점을 넣고 제목을 크게 써 주세요.',
    photo: PHOTO,
    text: '성수동 라테 한 잔',
    conditions: ['음료가 크게 보이게'],
    model: THUMBNAIL_MODELS[0]!,
  })
  await vi.advanceTimersByTimeAsync(THUMBNAIL_DELAY_MS)
  return pending
}

it('hands the chosen photo back as it is, never a ready-made picture', async () => {
  const result = await run()
  expect(result.image).toBe(PHOTO.url)
  expect(result.photo).toBe(PHOTO.key)
})

it('sends the request with the words and conditions, and settles under its ceiling', async () => {
  const before = thumbnailStore.snapshot().spent
  const result = await run()
  expect(result.prompt).toContain('팝아트 스타일로')
  expect(result.prompt).toContain('글자: “성수동 라테 한 잔”')
  expect(result.prompt).toContain('광고주 조건: 음료가 크게 보이게')
  expect(result.usedCredits + result.returnedCredits).toBe(result.maxCredits)
  expect(thumbnailStore.snapshot().spent).toBe(before + result.usedCredits)
})
