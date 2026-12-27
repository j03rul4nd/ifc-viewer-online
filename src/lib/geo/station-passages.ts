// ─── station-passages ─────────────────────────────────────────────────────────
// THE PASSAGE UNDER A STREET THAT JOINS ITS METRO ENTRANCES. Mappers write down the stairs one
// sees from the pavement far oftener than what is under them: along Shijo-dori in Kyoto eleven
// numbered exits stand in a row for 900 metres, and the passage between them is not in the map.
// A row like that, with no corridor mapped near it, has one: straight, a storey down, with a
// short arm to each stair. TYPICAL, and its parts say so (they carry no `level`).
//
// PURE.

import type { StationPart } from './station-levels'
import type { LatLonPoint } from './osm-features'

/** Two exits further apart than this belong to different stations; fewer than so many are a station's own hall. */
const LINK_M = 134, LEAST = 5
/** A row: as long as this, along a street as wide as this between its two rows of stairs. */
const LONG_M = 150, WIDE_M = 32
/** A mapped corridor this near a door: the door is spoken for. */
const KNOWN_M = 40
const WIDTH_M = 6.5, ARM_M = 3
export const PASSAGE_PREFIX = 'est-passage-'

interface V { x: number; y: number }

/** The longest row of doors along one street: its direction, its middle line, and who stands in it. */
function bestRow(at: ReadonlyArray<V>, left: ReadonlyArray<number>, apart: (a: V, b: V) => boolean): { row: number[]; u: V; mid: number } | null {
  let best: { row: number[]; u: V; mid: number } | null = null
  for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) {
    const a = at[left[i]], b = at[left[j]], len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < LONG_M || len > 1500) continue
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, t0 = -a.x * u.y + a.y * u.x
    // The two sides of a street: the pair stands on one of them, or on both.
    for (const side of [0, WIDE_M / 2, -WIDE_M / 2]) {
      const on = left.filter((k) => Math.abs(-at[k].x * u.y + at[k].y * u.x - t0 - side) <= WIDE_M / 2 + 1)
      if (on.length < LEAST || (best && on.length <= best.row.length)) continue
      on.sort((p, q) => at[p].x * u.x + at[p].y * u.y - at[q].x * u.x - at[q].y * u.y)
      let run = [on[0]]
      for (let k = 1; k <= on.length; k++) {
        if (k < on.length && Math.hypot(at[on[k]].x - at[on[k - 1]].x, at[on[k]].y - at[on[k - 1]].y) < LINK_M && !apart(at[on[k - 1]], at[on[k]])) { run.push(on[k]); continue }
        if (run.length >= LEAST && run.length > (best?.row.length ?? 0)) {
          const ts = run.map((q) => -at[q].x * u.y + at[q].y * u.x), a0 = at[run[0]], z = at[run[run.length - 1]]
          if ((z.x - a0.x) * u.x + (z.y - a0.y) * u.y >= LONG_M) best = { row: run, u, mid: (Math.min(...ts) + Math.max(...ts)) / 2 }
        }
        if (k < on.length) run = [on[k]]
      }
    }
  }
  return best
}

/** `water`: rivers and canals, which end a passage. */
export function typicalPassages(parts: ReadonlyArray<StationPart>, water: ReadonlyArray<ReadonlyArray<LatLonPoint>> = []): StationPart[] {
  const doors = parts.filter((p) => p.kind === 'entrance' && p.points.length)
  if (doors.length < LEAST) return []
  const o = doors[0].points[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LatLonPoint): V => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }), back = (p: V): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  const at = doors.map((d) => m(d.points[0]))
  // Whoever mapped a corridor or a hall by a door mapped that station: its doors are left out.
  const known = parts.filter((p) => p.kind === 'corridor' || p.kind === 'hall').flatMap((p) => p.points.map(m))
  let left = at.map((_, i) => i).filter((i) => !known.some((p) => Math.hypot(p.x - at[i].x, p.y - at[i].y) < KNOWN_M))
  const banks = water.map((w) => w.map(m)), turn = (a: V, b: V, c: V): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  const apart = (a: V, b: V): boolean => banks.some((w) => w.some((q, i) => i > 0 && turn(a, b, w[i - 1]) * turn(a, b, q) < 0 && turn(w[i - 1], q, a) * turn(w[i - 1], q, b) < 0))
  const out: StationPart[] = []
  for (let n = 0; n < 8; n++) {
    const found = bestRow(at, left, apart)
    if (!found) break
    const { row, u, mid } = found, s = row.map((k) => at[k].x * u.x + at[k].y * u.y), t = row.map((k) => -at[k].x * u.y + at[k].y * u.x)
    left = left.filter((k) => !row.includes(k))
    const on = (v: number, w = mid): V => ({ x: u.x * v - u.y * w, y: u.y * v + u.x * w })
    const id = `${PASSAGE_PREFIX}${doors[row[0]].id}`, s0 = Math.min(...s), s1 = Math.max(...s), line: number[] = [s0 - 4]
    for (const v of [...s].sort((p, q) => p - q)) if (v - line[line.length - 1] > 1.5) line.push(v)
    if (s1 + 4 - line[line.length - 1] > 1.5) line.push(s1 + 4)
    out.push({ id, kind: 'corridor', points: line.map((v) => back(on(v))), levels: [], under: true, system: 'metro', widthM: WIDTH_M })
    row.forEach((_, k) => { if (Math.abs(t[k] - mid) > WIDTH_M / 2 + 2) out.push({ id: `${id}-${k}`, kind: 'corridor', points: [back(on(s[k])), back(on(s[k], t[k]))], levels: [], under: true, system: 'metro', widthM: ARM_M }) })
  }
  return out
}

/**
 * The parts of the stations with their typical passages. A platform mapped as the first layer down,
 * with a passage over it, is the second: `layer` is an order, and nobody had mapped what is above.
 */
export function withPassages(parts: ReadonlyArray<StationPart>, water: ReadonlyArray<ReadonlyArray<LatLonPoint>>): StationPart[] {
  const made = typicalPassages(parts, water)
  if (!made.length) return [...parts]
  const lines = made.filter((p) => p.widthM === WIDTH_M).map((p) => p.points)
  const under = (p: StationPart): boolean => p.points.some((q) => lines.some((l) => {
    const a = l[0], b = l[l.length - 1], kx = 111_320 * Math.cos((a.lat * Math.PI) / 180), ky = 111_132
    const ux = (b.lon - a.lon) * kx, uy = (b.lat - a.lat) * ky, len = Math.hypot(ux, uy), x = (q.lon - a.lon) * kx, y = (q.lat - a.lat) * ky, s = (x * ux + y * uy) / len
    return s > -10 && s < len + 10 && Math.abs((x * uy - y * ux) / len) < 18
  }))
  return [...parts.map((p) => p.kind === 'platform' && p.layer === -1 && !p.levels.length && under(p) ? { ...p, layer: -2 } : p), ...made]
}
