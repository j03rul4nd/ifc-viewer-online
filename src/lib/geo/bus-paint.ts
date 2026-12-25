// ─── bus-paint ────────────────────────────────────────────────────────────────
// WHAT IS PAINTED ON THE ROAD WHERE A BUS STOPS: the box, the zigzag, the word.
//
// Which of them a country paints is bus-stop-style's; that a given stop has it
// is an estimate (nobody maps the paint), so the scene says so. Every stroke is
// cut in short pieces and each asks whether it is still on the asphalt and clear
// of a crossing: the kerb and the zebra always win.
//
// PURE: metres in, quads out.

import type { PaintQuad, PaintTone } from './road-paint'
import type { BusStopConvention } from './bus-stop-style'
import { kerbLine, type BusStopPlan, type V } from './bus-stop-plan'

/** Letters as strokes in a square: x to the reader's right, y up. */
const STROKES: Record<string, ReadonlyArray<ReadonlyArray<readonly [number, number]>>> = {
  B: [[[0.12, 0], [0.12, 1]], [[0.12, 1], [0.72, 1], [0.86, 0.88], [0.86, 0.64], [0.72, 0.53], [0.12, 0.53]], [[0.72, 0.53], [0.9, 0.4], [0.9, 0.14], [0.74, 0], [0.12, 0]]],
  U: [[[0.12, 1], [0.12, 0.2], [0.3, 0], [0.7, 0], [0.88, 0.2], [0.88, 1]]],
  S: [[[0.88, 0.84], [0.72, 1], [0.28, 1], [0.12, 0.86], [0.12, 0.66], [0.28, 0.53], [0.72, 0.47], [0.88, 0.34], [0.88, 0.14], [0.72, 0], [0.28, 0], [0.12, 0.16]]],
  T: [[[0.05, 1], [0.95, 1]], [[0.5, 1], [0.5, 0]]],
  O: [[[0.3, 0], [0.12, 0.2], [0.12, 0.8], [0.3, 1], [0.7, 1], [0.88, 0.8], [0.88, 0.2], [0.7, 0], [0.3, 0]]],
  P: [[[0.12, 0], [0.12, 1], [0.72, 1], [0.88, 0.86], [0.88, 0.6], [0.72, 0.46], [0.12, 0.46]]],
  バ: [[[0.3, 0.78], [0.24, 0.45], [0.06, 0.1]], [[0.56, 0.8], [0.76, 0.48], [0.94, 0.1]], [[0.68, 1], [0.77, 0.86]], [[0.86, 1.04], [0.95, 0.9]]],
  ス: [[[0.12, 0.88], [0.8, 0.88], [0.6, 0.5], [0.08, 0.06]], [[0.55, 0.45], [0.94, 0.06]]],
  停: [
    [[0.26, 1], [0.03, 0.56]], [[0.16, 0.76], [0.16, 0]], [[0.65, 1.02], [0.65, 0.9]], [[0.33, 0.9], [0.98, 0.9]],
    [[0.46, 0.78], [0.85, 0.78], [0.85, 0.6], [0.46, 0.6], [0.46, 0.78]], [[0.35, 0.34], [0.35, 0.48], [0.97, 0.48], [0.97, 0.36]],
    [[0.44, 0.33], [0.88, 0.33]], [[0.67, 0.33], [0.67, 0.02], [0.53, 0.06]],
  ],
  専: [
    [[0.08, 0.92], [0.92, 0.92]], [[0.2, 0.8], [0.8, 0.8], [0.8, 0.46], [0.2, 0.46], [0.2, 0.8]], [[0.2, 0.63], [0.8, 0.63]], [[0.5, 1.02], [0.5, 0.46]],
    [[0.04, 0.32], [0.96, 0.32]], [[0.68, 0.42], [0.68, 0.02], [0.54, 0.06]], [[0.26, 0.24], [0.38, 0.1]],
  ],
  用: [
    [[0.18, 0.94], [0.18, 0.35], [0.05, 0.02]], [[0.18, 0.94], [0.86, 0.94], [0.86, 0.02], [0.72, 0.06]], [[0.18, 0.66], [0.86, 0.66]],
    [[0.18, 0.38], [0.86, 0.38]], [[0.52, 0.94], [0.52, 0.02]],
  ],
}

type Place = (along: number, right: number) => V
/** Is this point of the road free to be painted? */
export type Free = (x: number, y: number) => boolean

/**
 * A word on the road for the driver who comes to it: up is away from him.
 * Latin letters side by side; Japanese ones one under the other, the first the
 * furthest away. All of it or nothing: half a letter reads as damage.
 */
export function roadWord(word: string, place: Place, size: { w: number; h: number; stroke: number }, tone: PaintTone, free: Free): PaintQuad[] {
  const signs = [...word], down = signs.some((c) => c > '\u3000')
  const gap = down ? size.h * 0.22 : size.w * 0.3
  const long = down ? signs.length * size.h + (signs.length - 1) * gap : size.h
  const wide = down ? size.w : signs.length * size.w + (signs.length - 1) * gap
  for (let i = 0; i <= 4; i++) for (const k of [-1, 0, 1]) { const q = place((i / 4 - 0.5) * long, (k * wide) / 2); if (!free(q.x, q.y)) return [] }
  const out: PaintQuad[] = []
  signs.forEach((sign, n) => {
    const strokes = STROKES[sign]
    if (!strokes) return
    const u0 = down ? long / 2 - size.h - n * (size.h + gap) : -size.h / 2, v0 = down ? -size.w / 2 : -wide / 2 + n * (size.w + gap)
    for (const line of strokes) for (let i = 1; i < line.length; i++) {
      const a = [u0 + line[i - 1][1] * size.h, v0 + line[i - 1][0] * size.w], b = [u0 + line[i][1] * size.h, v0 + line[i][0] * size.w]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, du = (b[0] - a[0]) / l, dv = (b[1] - a[1]) / l
      // Seen flat along the road, a stroke across it needs more paint than one along it.
      const h = (size.stroke / 2) * (1 + 0.6 * Math.abs(dv)), e = size.stroke * 0.4
      const at = (s: number, t: number): V => place(a[0] + du * s - dv * t, a[1] + dv * s + du * t)
      out.push({ tone, quad: [at(-e, -h), at(l + e, -h), at(l + e, h), at(-e, h)] })
    }
  })
  return out
}

/** Along the kerb, metres: how far ahead of the stop its place reaches, and how far behind. */
const AHEAD_M = 3, BEHIND_M = 13.5
const PIECE_M = 1.5

/** Everything painted for one stop. */
export function stopPaint(plan: BusStopPlan, style: BusStopConvention, free: Free): PaintQuad[] {
  const line = kerbLine(plan), road = plan.road
  if (!line || !road) return []
  const out: PaintQuad[] = []
  const kind = road.busLane ? (style.laneZigzag ? 'zigzag' : 'none') : style.paint
  if (kind === 'none' && !plan.island) return []
  const tone: PaintTone = plan.island || kind === 'japan' || kind === 'zigzag-white' ? 'white' : 'yellow'
  const base = road.cycleM
  const at = (s: number, q: number): V => line(s, q + base)
  /** A stroke from one place to another, straight in the road's own frame. */
  const stroke = (s0: number, q0: number, s1: number, q1: number, w: number, dash?: [number, number]): void => {
    const len = Math.hypot(s1 - s0, q1 - q0)
    if (len < 0.05) return
    const ds = (s1 - s0) / len, dq = (q1 - q0) / len
    const step = dash ? dash[0] + dash[1] : PIECE_M, n = Math.max(1, Math.round((len + (dash?.[1] ?? 0)) / step))
    for (let i = 0; i < n; i++) {
      const from = (i * (len + (dash?.[1] ?? 0))) / n, to = dash ? Math.min(len, from + dash[0]) : ((i + 1) * len) / n
      const P = (t: number, k: number): V => at(s0 + ds * t - dq * k, q0 + dq * t + ds * k)
      const quad = [P(from, -w / 2), P(to, -w / 2), P(to, w / 2), P(from, w / 2)]
      if (quad.every((p) => free(p.x, p.y))) out.push({ quad, tone })
    }
  }
  const wide = Math.min(3, road.laneM - 0.25)
  // Along the road, away from the driver; his right is the kerb's side where he keeps to it.
  const right = plan.travel.x * plan.out.y - plan.travel.y * plan.out.x < 0 ? -1 : 1
  const word = (text: string, s: number, size: { w: number; h: number; stroke: number }, q = 0.15 + wide / 2): void => {
    out.push(...roadWord(text, (u, v) => at(s + u, q + right * v), size, tone, free))
  }

  if (plan.island) {
    // A bay of a terminal: a plain white box.
    stroke(-BEHIND_M, wide, AHEAD_M - 1, wide, 0.12)
    stroke(-BEHIND_M, 0.1, -BEHIND_M, wide, 0.12)
    stroke(AHEAD_M - 1, 0.1, AHEAD_M - 1, wide, 0.12)
  } else if (kind === 'zigzag' || kind === 'zigzag-white') {
    const deep = kind === 'zigzag' ? 0.62 : 1.5, pitch = kind === 'zigzag' ? 1.5 : 3
    const n = Math.round((AHEAD_M + BEHIND_M) / pitch)
    for (let i = 0; i < n; i++) {
      const s = -BEHIND_M + i * pitch
      stroke(s, i % 2 ? 0.15 + deep : 0.15, s + pitch, i % 2 ? 0.15 : 0.15 + deep, 0.12)
    }
  } else if (kind === 'japan') {
    // Drawn in at both ends, the way the bus comes in and leaves.
    const t = 1.6
    stroke(-BEHIND_M + t, wide, AHEAD_M - t, wide, 0.15)
    stroke(-BEHIND_M, 0.2, -BEHIND_M + t, wide, 0.15)
    stroke(AHEAD_M, 0.2, AHEAD_M - t, wide, 0.15)
    word('バス停', -BEHIND_M / 2 + 1, { w: 1.45, h: 1.9, stroke: 0.17 })
  } else if (kind === 'cage') {
    stroke(-BEHIND_M, 0.1, -BEHIND_M, wide, 0.2); stroke(AHEAD_M, 0.1, AHEAD_M, wide, 0.2)
    stroke(-BEHIND_M, wide, AHEAD_M, wide, 0.2, [1, 1])
    stroke(-BEHIND_M, 0.15, AHEAD_M, 0.15, 0.2)
    word('BUS', -BEHIND_M / 2 + 1.6, { w: 0.62, h: 1.7, stroke: 0.15 }); word('STOP', -BEHIND_M / 2 - 1.6, { w: 0.5, h: 1.7, stroke: 0.14 })
  } else if (kind === 'box') {
    stroke(-BEHIND_M, 0.1, -BEHIND_M, wide, 0.15); stroke(AHEAD_M, 0.1, AHEAD_M, wide, 0.15)
    stroke(-BEHIND_M, wide, AHEAD_M, wide, 0.15, [1, 0.8])
    word('BUS', -BEHIND_M / 2 + 1, { w: 0.62, h: 2.4, stroke: 0.16 })
  }
  return out.map(faceUp)
}

/** Seen from above, whichever side of the road it was measured from. */
export function faceUp(p: PaintQuad): PaintQuad {
  let area = 0
  p.quad.forEach((a, i) => { const b = p.quad[(i + 1) % 4]; area += a.x * b.y - b.x * a.y })
  return area < 0 ? { ...p, quad: [p.quad[3], p.quad[2], p.quad[1], p.quad[0]] } : p
}
