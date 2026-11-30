import { photoKeyOf, pickExample } from './example'
import type { ThumbnailExample } from './types'

const example = (photo: string, after = `${photo}-after`): ThumbnailExample => ({
  photo,
  before: `${photo}-before`,
  after,
})

describe('photoKeyOf', () => {
  it('names a photo by its file name, whatever folder or extension serves it', () => {
    expect(photoKeyOf('/uploads/cafe-exterior.jpg')).toBe('cafe-exterior')
    expect(photoKeyOf('/media/cafe-exterior.png')).toBe('cafe-exterior')
    expect(photoKeyOf('../assets/photos/stay-living.webp')).toBe('stay-living')
    expect(photoKeyOf('https://storage.test/u/house-sea.jpeg?sig=1#x')).toBe('house-sea')
    expect(photoKeyOf('tidy-vanity')).toBe('tidy-vanity')
  })
})

describe('pickExample — the mock image AI’s answer', () => {
  const template = [example('cafe-latte'), example('cafe-exterior')]
  const library = [example('stay-living', 'library-living'), example('house-sea', 'library-sea')]

  it('returns the template’s example made from the chosen photo', () => {
    expect(pickExample(template, 'cafe-exterior', library)?.after).toBe('cafe-exterior-after')
  })

  it('falls back to the template’s first example when none matches the photo', () => {
    expect(pickExample(template, 'house-sea', library)?.after).toBe('cafe-latte-after')
  })

  it('lets a request with no example yet borrow the library’s for that photo, else its first', () => {
    expect(pickExample([], 'house-sea', library)?.after).toBe('library-sea')
    expect(pickExample([], 'cafe-window', library)?.after).toBe('library-living')
    expect(pickExample([], 'cafe-window')).toBeUndefined()
  })

  it('borrows a library result with words only when words were asked for', () => {
    const exterior = [
      example('cafe-exterior', 'film-tone'),
      { ...example('cafe-exterior', 'handwritten-title'), text: '성수동 라테 한 잔' },
    ]
    expect(pickExample([], 'cafe-exterior', exterior, true)?.after).toBe('handwritten-title')
    expect(pickExample([], 'cafe-exterior', exterior, false)?.after).toBe('film-tone')
    // A template's own example always wins, words or not.
    expect(pickExample(template, 'cafe-exterior', exterior, false)?.after).toBe(
      'cafe-exterior-after',
    )
  })
})
