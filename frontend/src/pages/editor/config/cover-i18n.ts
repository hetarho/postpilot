/** The cover screens' own frame: their names and the trail back into the writing flow. Kept as the
 *  editor's navigation copy is (`editorNavigationCopy`), read for the active language. */
export const coverPageCopy = {
  ko: {
    steps: { prepare: '표지 준비', drafts: '초안 4장', finish: '마무리' },
    details: '내용',
    finish: '완성',
    position: (current: number, total: number) => `표지 ${current}/${total}`,
    notFound: '글을 찾을 수 없어요.',
  },
  en: {
    steps: { prepare: 'Prepare a cover', drafts: '4 drafts', finish: 'Finish' },
    details: 'Content',
    finish: 'Finished',
    position: (current: number, total: number) => `Cover ${current}/${total}`,
    notFound: 'This post could not be found.',
  },
}
