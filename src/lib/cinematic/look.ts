// ─── Presentation look: pure black, no grid; restored on exit ────────────────

import type { BackgroundSettings } from '../scene/background'

export interface LookHost {
  setGridVisible(visible: boolean): boolean
  setBackground(settings: BackgroundSettings): void
}

export const BLACK_BACKGROUND: BackgroundSettings = { preset: 'custom', mode: 'solid', top: '#000000', bottom: '#000000' } // theme-allow-color: video frame background

/** Apply the look; returns the function that puts the previous scene back. */
export function applyPresentationLook(host: LookHost, previousBackground: BackgroundSettings): () => void {
  const gridWas = host.setGridVisible(false)
  host.setBackground(BLACK_BACKGROUND)
  let done = false
  return () => {
    if (done) return
    done = true
    host.setGridVisible(gridWas)
    host.setBackground(previousBackground)
  }
}
