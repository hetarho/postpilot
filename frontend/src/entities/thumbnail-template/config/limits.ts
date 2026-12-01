/** The server's bounds on a thumbnail template (`internal/thumbnail/limits.go`), mirrored for live
 *  counters and the refusals the editor states before a save; the server stays authoritative. */
import { ENV_LIMIT_OVERRIDES, positiveIntEnv } from '@/shared/config'

export const THUMBNAIL_NAME_MAX_CHARS = positiveIntEnv(
  ENV_LIMIT_OVERRIDES.thumbnailNameMaxChars,
  40,
)
export const THUMBNAIL_REQUEST_MAX_CHARS = positiveIntEnv(
  ENV_LIMIT_OVERRIDES.thumbnailRequestMaxChars,
  500,
)
export const THUMBNAIL_CUSTOM_WORDS_MAX_CHARS = 100
