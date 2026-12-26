// ─── window-picture ───────────────────────────────────────────────────────────
// The inside of a car as one sees it from afar: a small picture made here and
// stretched over the windows of cars too far off to have a saloon.

import * as THREE from 'three'
import type { Tone } from './solid'

const CAR_LENGTH_M = 19.5, HALF = CAR_LENGTH_M / 2, GLASS_Z0 = 1.9, GLASS_Z1 = 2.9, DOORS = [-7.2, -2.4, 2.4, 7.2]

/**
 * What a window shows after dark: the lamps along the ceiling, the far side
 * with its black panes, and heads and shoulders in front of it. Made here,
 * the same for every car; no picture is loaded.
 */
export function insideTexture(): THREE.DataTexture {
  const w = 1024, h = 64, d = new Uint8Array(w * h * 4)
  let seed = 7
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const people: Array<{ x: number; top: number; r: number; hair: number; wear: Tone }> = []
  const wear: Tone[] = [[0.2, 0.23, 0.32], [0.34, 0.32, 0.3], [0.46, 0.42, 0.36], [0.3, 0.16, 0.15], [0.16, 0.26, 0.25], [0.52, 0.52, 0.54], [0.14, 0.14, 0.16]]
  for (let x = -HALF + 0.8; x < HALF - 0.8; x += 0.42 + rnd() * 0.75) {
    const standing = rnd() < 0.35
    people.push({ x, top: standing ? 2.5 + rnd() * 0.18 : 2.16 + rnd() * 0.12, r: 0.105 + rnd() * 0.02, hair: 0.07 + rnd() * 0.1, wear: wear[Math.floor(rnd() * wear.length)] })
  }
  const seen = (x: number, z: number, door: number, near: typeof people): Tone => {
    // Wall, brighter towards the lamps.
    let c: Tone | null = null, k = 0.56 + 0.34 * ((z - GLASS_Z0) / (GLASS_Z1 - GLASS_Z0))
    if (z > 2.76) k = 1
    if (z > 2.1 && z < 2.66 && (door < 0.55 ? door > 0.07 : (((x + 40) % 1.6) > 0.14))) k = 0.11
    // The rail and its straps.
    if (z > 2.7 && z < 2.725) k = 0.42
    if (z > 2.58 && z < 2.7 && ((x + 40) % 0.42) < 0.05) k = 0.62
    for (const p of near) {
      const dx = Math.abs(x - p.x)
      const head = Math.hypot(dx, (z - (p.top - 0.12)) * 0.85) < p.r
      const body = z < p.top - 0.24 && dx < 0.23 - Math.max(0, z - (p.top - 0.36)) * 0.9
      if (body) c = p.wear.map((q) => q * (0.75 + 0.5 * (z - GLASS_Z0))) as unknown as Tone
      if (head) c = [p.hair * 1.15, p.hair, p.hair * 0.9]
    }
    return c ?? [k, k * 0.965, k * 0.87]
  }
  // Four looks a point: from the next track an edge in steps is easy to see.
  const sum = new Float32Array(w * h * 3)
  for (let i = 0; i < w * 2; i++) {
    const x = ((i + 0.5) / (w * 2) - 0.5) * CAR_LENGTH_M, door = Math.min(...DOORS.map((q) => Math.abs(q - x))), near = people.filter((p) => Math.abs(p.x - x) <= 0.3)
    for (let j = 0; j < h * 2; j++) {
      const c = seen(x, GLASS_Z0 + ((j + 0.5) / (h * 2)) * (GLASS_Z1 - GLASS_Z0), door, near), o = ((j >> 1) * w + (i >> 1)) * 3
      for (let m = 0; m < 3; m++) sum[o + m] += c[m] / 4
    }
  }
  for (let i = 0; i < w * h; i++) { for (let m = 0; m < 3; m++) d[i * 4 + m] = Math.min(255, 255 * sum[i * 3 + m]); d[i * 4 + 3] = 255 }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8
  t.needsUpdate = true
  return t
}
