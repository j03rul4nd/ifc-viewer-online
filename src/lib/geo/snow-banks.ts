// ─── snow-banks ───────────────────────────────────────────────────────────────
// The walls a plough leaves along the streets of deep-snow country: steep towards the
// carriageway, falling off softly behind. They stop where another street comes in, at a
// house's door and where skiers cross.
//
// The streets are mapped; that there is a wall and how high it is are ESTIMATES of an
// ordinary midwinter (woods-by-region `deepSnow`).

import type { Mask } from './alpine-woods'
import { mask, markLine, markRing, maskAt } from './alpine-woods'
import type { Steps } from './steps'

interface Pt { x: number; z: number }
export interface Street { line: Pt[]; halfM: number; major: boolean }

const STEP_M = 3
/** Out from the edge of the road and up, shares of the wall's height. */
const PROFILE = [[0.05, -0.35], [0.30, 0.62], [0.72, 1], [1.35, 0.94], [2.3, 0.45], [3.6, -0.25]] as const
const WALL_M = 1.25
const CELL_M = 1

/** Where no wall may stand: the carriageways and a little of their sides, car parks, houses. */
export function keptClear(streets: readonly Street[], areas: ReadonlyArray<readonly Pt[]>, houses: ReadonlyArray<readonly Pt[]>, halfM: number): Mask {
  const m = mask(halfM, CELL_M)
  for (const s of streets) markLine(m, s.line, s.halfM + 0.35)
  for (const a of areas) markRing(m, a)
  for (const h of houses) { markRing(m, h); markLine(m, [...h, h[0]], 1.2) }
  return m
}

function wobble(x: number, z: number): number {
  return 0.5 + 0.28 * Math.sin(x * 0.31 + z * 0.17) + 0.22 * Math.sin(x * 0.11 - z * 0.43 + 2)
}

/** Triangles of every wall: position and normal, metres, y up. `cap`: triangles at most, the nearest first. */
export function* snowBankSteps(streets: readonly Street[], clear: Mask, open: (x: number, z: number) => boolean, groundAt: (x: number, z: number) => number | null, deep: number, cap: number): Steps<{ position: Float32Array; normal: Float32Array }> {
  const pos: number[] = [], nor: number[] = []
  const near = (s: Street): number => Math.min(...s.line.map((p) => Math.hypot(p.x, p.z)))
  const rows = PROFILE.length
  let work = 0
  for (const s of [...streets].sort((a, b) => near(a) - near(b))) {
    if (pos.length / 9 > cap) break
    for (const side of [-1, 1]) {
      // One run of stations along the edge, cut wherever something comes in.
      let run: Array<{ x: number; z: number; nx: number; nz: number }> = []
      const flush = (): void => {
        const n = run.length
        if (n >= 4) {
          const pts: number[][][] = [], nors: number[][][] = []
          for (let i = 0; i < n; i++) {
            const p = run[i], end = Math.min(1, Math.min(i, n - 1 - i) / 2), high = WALL_M * deep * (s.major ? 1.15 : 0.9) * (0.62 + 0.6 * wobble(p.x, p.z)) * end
            const row: number[][] = [], rn: number[][] = []
            for (let k = 0; k < rows; k++) {
              const out = PROFILE[k][0], x = p.x + p.nx * out, z = p.z + p.nz * out, y = groundAt(x, z)
              row.push([x, (y ?? NaN) + (PROFILE[k][1] < 0 ? PROFILE[k][1] : PROFILE[k][1] * high) - (end === 0 ? 0.3 : 0), z])
              const a = PROFILE[Math.max(0, k - 1)], b = PROFILE[Math.min(rows - 1, k + 1)], dx = b[0] - a[0], dy = (Math.max(0, b[1]) - Math.max(0, a[1])) * high, l = Math.hypot(dx, dy) || 1
              rn.push([(-dy / l) * p.nx, dx / l, (-dy / l) * p.nz])
            }
            pts.push(row); nors.push(rn)
          }
          for (let i = 1; i < n; i++) for (let k = 1; k < rows; k++) {
            const q = [[i - 1, k - 1], [i, k - 1], [i, k], [i - 1, k]]
            if (q.some(([a, b]) => !Number.isFinite(pts[a][b][1]))) continue
            for (const o of side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { pos.push(...pts[q[o][0]][q[o][1]]); nor.push(...nors[q[o][0]][q[o][1]]) }
          }
        }
        run = []
      }
      for (let k = 1; k < s.line.length; k++) {
        const a = s.line[k - 1], b = s.line[k], len = Math.hypot(b.x - a.x, b.z - a.z)
        if (len < 0.2) continue
        const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, nx = -uz * side, nz = ux * side, n = Math.max(1, Math.round(len / STEP_M))
        for (let i = k === 1 ? 0 : 1; i <= n; i++) {
          // Half way round the corner at a bend, or the walls of its two legs cross.
          let mx = nx, mz = nz
          const next = s.line[k + 1]
          if (i === n && next) {
            const l2 = Math.hypot(next.x - b.x, next.z - b.z)
            if (l2 > 0.2) { mx += -((next.z - b.z) / l2) * side; mz += ((next.x - b.x) / l2) * side; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l }
          }
          const x = a.x + ux * len * (i / n) + mx * s.halfM, z = a.z + uz * len * (i / n) + mz * s.halfM
          const free = [0.95, 2.2].every((o) => !maskAt(clear, x + mx * o, z + mz * o)) && !open(x + mx, z + mz)
          if (free) run.push({ x, z, nx: mx, nz: mz }); else flush()
          if (++work % 400 === 0) yield
        }
      }
      flush()
    }
  }
  return { position: new Float32Array(pos), normal: new Float32Array(nor) }
}
