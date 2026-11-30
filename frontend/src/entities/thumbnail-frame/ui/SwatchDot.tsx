import { SWATCHES, type Swatch } from '../model/types'

/** A frame colour as the dot a chip leads with; the chip says its name. */
export function SwatchDot({ swatch }: { swatch: Swatch }) {
  return (
    <span
      aria-hidden="true"
      className="ring-divider mr-1.5 inline-block size-3.5 shrink-0 rounded-full ring-1"
      style={{ backgroundColor: SWATCHES[swatch] }}
    />
  )
}
