/** A voice's screens opened from a post carry that post (`new` for an unminted draft), so the ←
 *  names it (THEME-58 →POST-101); it travels through every address inside the voice. */
export function voicePostSearchSchema(search: Record<string, unknown>): { post?: string } {
  return typeof search.post === 'string' && search.post ? { post: search.post } : {}
}

/** An explicit request to open the existing voice's learning chat; never creates or analyzes it. */
export function voiceMaterialsSearchSchema(search: Record<string, unknown>): {
  learn?: 'chat'
  post?: string
} {
  return {
    ...(search.learn === 'chat' ? { learn: 'chat' as const } : {}),
    ...voicePostSearchSchema(search),
  }
}
