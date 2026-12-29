// A pin on a plan: a drop upside down, like the ones of a map. It is drawn with
// the model, so it stands on the floor and has its shadow.

import type { V3 } from './camera'
import type { Model } from './read'

/** Is not cut with the rest: whoever puts it wants to see it. */
export const PIN = 64

/** `tall`: metres from the point to the top. */
export function pins(at: readonly V3[], tall: number): Model {
  const SIDES = 28, profile: Array<[number, number]> = [[0, 0]], R = 0.27, cy = 1 - R
  // From the point, straight up to where it touches the ball, and around it.
  const from = Math.asin(R / cy)
  for (let i = 0; i <= 14; i++) { const a = -from + (i / 14) * (Math.PI / 2 + from); profile.push([R * Math.cos(a), cy + R * Math.sin(a)]) }
  const v: number[] = [], n: number[] = [], part: number[] = [], index: number[] = []
  at.forEach((p, k) => {
    const base = v.length / 3
    profile.forEach(([r, y], i) => {
      const [r0, y0] = profile[Math.max(0, i - 1)], [r1, y1] = profile[Math.min(profile.length - 1, i + 1)], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l
      for (let s = 0; s < SIDES; s++) { const a = (s / SIDES) * 2 * Math.PI, c = Math.cos(a), z = Math.sin(a); v.push(p[0] + r * c * tall, p[1] + y * tall, p[2] + r * z * tall); n.push(Math.round(nr * c * 127), Math.round(ny * 127), Math.round(nr * z * 127), 0); part.push(k) }
      if (i) for (let s = 0; s < SIDES; s++) { const a = base + (i - 1) * SIDES + s, b = base + (i - 1) * SIDES + ((s + 1) % SIDES), c = a + SIDES, d = b + SIDES; index.push(a, c, b, b, c, d) }
    })
  })
  const boxes = Float32Array.from(at.flatMap((p) => [p[0] - R * tall, p[1], p[2] - R * tall, p[0] + R * tall, p[1] + tall, p[2] + R * tall]))
  return {
    guids: at.map((_, i) => `pin${i}`).join('\n'), classes: at.map(() => 'PIN').join('\n'), wholes: '', bare: '', light: '', storey: new Int32Array(at.length).fill(-1), storeys: [], flags: new Uint8Array(at.length).fill(PIN), boxes, areas: new Float32Array(at.length),
    partElement: Uint32Array.from(at, (_, i) => i), partColor: new Uint8Array(at.length * 4).fill(255), positions: Float32Array.from(v), normals: Int8Array.from(n), part: Uint32Array.from(part), index: Uint32Array.from(index), origin: [0, 0, 0], small: 0,
  }
}
