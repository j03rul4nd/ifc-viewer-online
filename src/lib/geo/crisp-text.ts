// ─── crisp-text ───────────────────────────────────────────────────────────────
// Words painted as a picture and shown at one size on screen. Painted too small they are
// stretched on a dense display, and painted once and shrunk through mipmaps they are soft on
// every other: here the picture has twice the dots it is shown with, whatever the display.

import * as THREE from 'three'

/** A sprite without attenuation, `share` of the view high, seen through a lens of 50°. */
const LENS = 1 / Math.tan((25 * Math.PI) / 180)

/** Times larger to paint something `drawnPx` high that is shown over `share` of the view. */
export function crispScale(share: number, drawnPx: number, view: { height: number; dpr: number } = { height: globalThis.innerHeight || 1080, dpr: globalThis.devicePixelRatio || 1 }): number {
  const shownPx = (share * LENS * view.height * view.dpr) / 2
  return Math.min(4, Math.max(1, (2 * shownPx) / drawnPx))
}

/** The picture of a label: read from the full size, never from a smaller copy of it. */
export function crispTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.minFilter = THREE.LinearFilter
  map.generateMipmaps = false
  return map
}
