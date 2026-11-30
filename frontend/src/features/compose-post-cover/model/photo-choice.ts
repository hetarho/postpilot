/** The photo slot the cover sheet picks from, handed in by the screen that owns the post's photos
 *  — the editor's own photo slot, never a second picker. */
export interface CoverPhotoChoice {
  selected: string
  onSelect: (filename: string) => void
  label: (filename: string, index: number) => string
}
