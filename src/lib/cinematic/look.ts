// ─── Presentation look: pure black, no grid; restored on exit ────────────────

import type { BackgroundSettings } from '../scene/background'
import type { PresentationLook, SceneLighting } from '../viewer'

export interface LookHost {
  setGridVisible(visible: boolean): boolean
  setBackground(settings: BackgroundSettings): void
  /** Optional (the viewer has them): dress the IFC for the clip. */
  setPresentationLook?(look: PresentationLook | null): Promise<void>
  setLighting?(light: SceneLighting | null): void
}

/**
 * The IFC in a clip: soft warm-white clay (no category rainbow, no z-fighting
 * between coloured coplanar faces), glazing in a cool slate so the façade
 * still reads. Lands opaque on top of the scan.
 */
export const CINEMATIC_IFC_LOOK: PresentationLook = {
  base: 'clay',
  baseColor: '#ECE9E3', // theme-allow-color: clay of the model in the video frame
  baseOpacity: 1,
  focusTypes: ['IFCWINDOW', 'IFCCURTAINWALL', 'IFCPLATE'],
  focusColor: '#8FA3B5', // theme-allow-color: glazing in the video frame
}

/** Soft studio light from high front-left: faces read as planes on black. */
export const CINEMATIC_LIGHTING: SceneLighting = {
  sky: '#F4F6FA', ground: '#3A3936', ambient: 0.95, // theme-allow-color: video lighting
  key: '#FFF6EA', keyIntensity: 1.7, azimuth: 135, elevation: 42, // theme-allow-color: video lighting
  fill: '#C8D4E6', fillIntensity: 0.45, // theme-allow-color: video lighting
}

/**
 * The full cinematic look: black, no grid and — when an IFC is in the clip —
 * the clay presentation material and studio light. Resolves once the IFC is
 * repainted; returns the function that puts everything back.
 */
export async function applyCinematicLook(host: LookHost, previousBackground: BackgroundSettings, o: { ifc: boolean; model?: boolean }): Promise<() => void> {
  const restoreBase = applyPresentationLook(host, previousBackground)
  const dressed = o.ifc && typeof host.setPresentationLook === 'function'
  if (dressed) {
    try { await host.setPresentationLook!(CINEMATIC_IFC_LOOK) } catch { /* plain palette */ }
  }
  // A clay model derived from a scan reads as planes under the same studio light.
  const lit = (o.ifc || o.model === true) && typeof host.setLighting === 'function'
  if (lit) host.setLighting!(CINEMATIC_LIGHTING)
  let done = false
  return () => {
    if (done) return
    done = true
    if (lit) host.setLighting!(null)
    if (dressed) void host.setPresentationLook!(null).catch(() => {})
    restoreBase()
  }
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
