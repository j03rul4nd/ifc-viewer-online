// ─── What goes through each wall and each slab ───────────────────────────────
// Pure of the worker around it. The wall is cut at five depths of its thickness;
// at each, the pipe is in the wall, in a hole of it, or beside it. The hole is
// the one of the file; one that is only drawn in the shape of the wall counts
// too, and is said without a name.

import { elementBoxes } from '../../clash/engine'
import { TOLERANCE } from '../round-clash/basics'
import { together, type CrossSide } from '../round-clash/cross'
import { depthOf, sharedDepth, solidOf } from '../round-clash/depth'
import { byDesign, type Tested } from '../round-clash/design'
import type { ReadFile } from '../round-clash/read'
import type { ClashElement } from '../round-clash/types'
import { cutAt, isIn, meets, pointsOf, toEdge, type Cut, type Frame } from './section'
import { MAX_PASSING, type HoleAnswer, type Idle, type Passing, type RoundHoles } from './types'

const HOST = /^IFC(WALL|SLAB|ROOF)/
/** What a hole is made for. The end devices (a tap, a socket) sit in the wall and do not go through it. */
const SERVICE = /^IFC(PIPE|DUCT|CABLECARRIER|CABLE|FLOW)(SEGMENT|FITTING)$|^IFC(DAMPER|VALVE|FLOWCONTROLLER|DUCTSILENCER)$/
/** A pocket in the thickness is not a hole: it has to reach both faces, less this. */
const DEEP = [0.02, 0.26, 0.49, 0.74, 0.98]
/** A model whose walls are crossed this many times, and with a hole not even once in fifty, has none drawn for this. */
const MUTE_FROM = 5, MUTE_SHARE = 0.02
/** An opening in a wall as wide and as high as this is for people: a way through without a door. */
const PEOPLE = [0.6, 1.8]

interface Hole { d: number; i: number; g: string; n: string; c: string; host: number; t: Float32Array; box: ArrayLike<number>; asked: boolean; /** Of a door or a window. */ door: boolean; low: number; high: number; used: boolean }

const unit = (a: number[]): number[] => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l) }
const cross = (a: readonly number[], b: readonly number[]): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const along = (t: ArrayLike<number>, n: readonly number[]): [number, number] => { let a = Infinity, b = -Infinity; for (let i = 0; i < t.length; i += 3) { const d = t[i] * n[0] + t[i + 1] * n[1] + t[i + 2] * n[2]; if (d < a) a = d; if (d > b) b = d } return [a, b] }

/** Null when it has no two flat faces: a curved wall, a dome, a whole core in one element. */
export function frameOf(t: Float32Array): Frame | null {
  const s = solidOf(t); if (!s) return null
  let n: number[] | null = null, least = Infinity
  for (let i = 0; i < s.sides.length; i += 3) { const d = [s.sides[i], s.sides[i + 1], s.sides[i + 2]], [a, b] = along(s.points, d); if (b - a < least - 1e-4) { least = b - a; n = d } }
  if (!n) return null
  // The big face of each side, and not the farthest point: a cornice or a plinth is not the thickness.
  const faces = [new Map<number, number>(), new Map<number, number>()]
  let all = 0
  for (let q = 0; q + 8 < t.length; q += 9) {
    const m = cross([t[q + 3] - t[q], t[q + 4] - t[q + 1], t[q + 5] - t[q + 2]], [t[q + 6] - t[q], t[q + 7] - t[q + 1], t[q + 8] - t[q + 2]]), area = Math.hypot(...m), way = m[0] * n[0] + m[1] * n[1] + m[2] * n[2]
    if (!area) continue
    all += area
    if (Math.abs(way) < area * 0.999) continue
    const f = faces[way > 0 ? 1 : 0], d = Math.round((t[q] * n[0] + t[q + 1] * n[1] + t[q + 2] * n[2]) * 200); f.set(d, (f.get(d) ?? 0) + area)
  }
  const side = (f: Map<number, number>, far: (...l: number[]) => number): number => { const top = Math.max(0, ...f.values()), l = [...f].filter(([, a]) => a >= top * 0.5).map(([d]) => d / 200); return top >= all * 0.1 ? far(...l) : NaN }
  let low = side(faces[0], Math.min), high = side(faces[1], Math.max)
  if (!(high > low)) return null
  // To the millimetre again: they were gathered by half centimetres.
  const [a, b] = along(s.points, n); if (a > low - 0.006) low = a; if (b < high + 0.006) high = b
  const u = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n))
  return { n, u, v: cross(n, u), low, high }
}

const shown = (e: Tested): ClashElement => ({ d: e.d, g: e.g, n: e.n, c: e.c, ...(e.s ? { s: e.s } : {}), ...(e.t ? { t: e.t } : {}), ...(e.z === null ? {} : { z: Math.round(e.z * 1000) / 1000 }) })
const meet = (a: ArrayLike<number>, b: ArrayLike<number>, by = 0): boolean => [0, 1, 2].every((k) => a[k] <= b[k + 3] + by && b[k] <= a[k + 3] + by)
const join = (l: Float32Array[]): Float32Array => { if (l.length === 1) return l[0]; const out = new Float32Array(l.reduce((n, t) => n + t.length, 0)); let w = 0; for (const t of l) { out.set(t, w); w += t.length } return out }
/** Metres of air between two sheets of the same wall, at most. */
const CAVITY = 0.15
const mm = (v: number): number => Math.round(v * 1000) / 1000

/** Each file already where it goes, with its holes (`voids`). */
export function passing(sides: readonly CrossSide[], onProgress: (f: number) => void = () => {}): RoundHoles {
  const { origin, positions, offsets, from } = together(sides), boxes = elementBoxes(positions, offsets)
  const all: Tested[] = sides.flatMap((s, k) => s.file.elements.map((x, i) => ({ ...x, d: s.d, stream: s.stream, box: boxes.subarray((from[k] + i) * 6, (from[k] + i) * 6 + 6) })))
  const tris = (e: number): Float32Array => positions.subarray(offsets[e], offsets[e + 1])
  const doors: number[] = [], hosts: number[] = [], services: number[] = [], rest: number[] = [], skin = new Map<number, number[]>()
  all.forEach((x, e) => { if (HOST.test(x.c)) hosts.push(e); else if (/^IFC(DOOR|WINDOW)/.test(x.c)) doors.push(e); else if (SERVICE.test(x.c)) services.push(e); else rest.push(e) })
  sides.forEach((s, k) => s.file.voids?.covers.forEach(([c, on]) => { const e = from[k] + on; if (SERVICE.test(all[e].c)) skin.set(e, [...(skin.get(e) ?? []), from[k] + c]) }))

  const holes = sides.flatMap((s, k): Hole[] => (s.file.voids ? holesOf(s.file.voids, k, s.d) : []))
  function holesOf(v: NonNullable<ReadFile['voids']>, k: number, d: number): Hole[] {
    return v.list.map((h, i) => {
      const t = v.positions.slice(v.offsets[i], v.offsets[i + 1]), by = [0, 1, 2].map((q) => v.origins[i * 3 + q] - origin[q])
      for (let q = 0; q < t.length; q++) t[q] += by[q % 3]
      const box = [0, 1, 2].map((q) => along(t, [+(q === 0), +(q === 1), +(q === 2)])), b = [...box.map((x) => x[0]), ...box.map((x) => x[1])]
      // A door that the file does not tie to its hole is in it all the same.
      const mid = [0, 1, 2].map((q) => (b[q] + b[q + 3]) / 2), door = h.filled || doors.some((e) => [0, 1, 2].every((q) => all[e].box[q] <= mid[q] && all[e].box[q + 3] >= mid[q]))
      return { d, i, g: h.g, n: h.n, c: h.c, host: h.host < 0 ? -1 : from[k] + h.host, t, box: b, asked: h.asked, door: !h.asked && door, low: 0, high: 0, used: false }
    })
  }
  const holesIn = new Map<number, Hole[]>(), asked = holes.filter((h) => h.asked)
  for (const h of holes) if (h.host >= 0) holesIn.set(h.host, [...(holesIn.get(h.host) ?? []), h])

  const list: Array<Passing & { e: number; w: number }> = [], order = [...services].sort((a, b) => all[a].box[0] - all[b].box[0]), widest = order.reduce((m, e) => Math.max(m, all[e].box[3] - all[e].box[0]), 0)
  const whole = new Map<number, Float32Array>(), service = (e: number): Float32Array => { let t = whole.get(e); if (!t) { t = join([tris(e), ...(skin.get(e) ?? []).map(tris)]); whole.set(e, t) } return t }
  const wide = new Map<number, ArrayLike<number>>(), boxOf = (e: number): ArrayLike<number> => wide.get(e) ?? all[e].box
  for (const [e, l] of skin) wide.set(e, l.reduce<number[]>((b, c) => b.map((v, k) => (k < 3 ? Math.min(v, all[c].box[k]) : Math.max(v, all[c].box[k]))), Array.from(all[e].box)))
  /** First of the ordered ones that could reach it. */
  const first = (x: number): number => { let a = 0, b = order.length; while (a < b) { const m = (a + b) >> 1; if (all[order[m]].box[0] < x) a = m + 1; else b = m } return a }

  hosts.forEach((w, k) => {
    if (k % 50 === 0) onProgress(k / hosts.length)
    const wall = all[w], near: number[] = [], EDGE = 0.3
    for (let i = first(wall.box[0] - widest - EDGE); i < order.length && all[order[i]].box[0] <= wall.box[3] + EDGE; i++) if (meet(boxOf(order[i]), wall.box)) near.push(order[i])
    const mine = holesIn.get(w) ?? []
    if (!near.length && !mine.length) return
    const t = tris(w), f = frameOf(t)
    if (!f) {
      const a = solidOf(t)
      for (const e of near) { const x = tris(e), b = solidOf(x); if (a && b && sharedDepth({ t: x, solid: b }, { t, solid: a }, depthOf(b, a)) > TOLERANCE) list.push({ e, w, x: shown(all[e]), host: shown(wall), says: 'unseen' }) }
      return
    }
    for (const h of mine) [h.low, h.high] = along(h.t, f.n)
    const thick = f.high - f.low, at = DEEP.map((q) => f.low + thick * q), wallCuts = at.map((d) => cutAt(t, f, d))
    const through = (h: Hole): boolean => h.low <= at[0] && h.high >= at[at.length - 1]
    const cuts = new Map<Hole, Cut[]>(), cut = (h: Hole, q: number): Cut => { let l = cuts.get(h); if (!l) { l = at.map((d) => cutAt(h.t, f, d)); cuts.set(h, l) } return l[q] }
    const [u0, u1] = along(t, f.u), [v0, v1] = along(t, f.v), area = [u0, v0, u1, v1]
    for (const e of near) {
      const said = look(service(e), all[e])
      if (said) list.push({ e, w, x: shown(all[e]), host: shown(wall), ...(skin.has(e) ? { skin: true as const } : {}), ...said })
    }
    // A hole somebody uses with something else (a beam, a chimney) is used.
    for (const h of mine) if (!h.used && !h.door && through(h)) { const q = 2, c = cut(h, q); h.used = rest.some((e) => all[e].d !== wall.d && !/^IFC(COVERING|SPACE)/.test(all[e].c) && meet(all[e].box, h.box, -TOLERANCE) && pointsOf(cutAt(tris(e), f, at[q], area)).some(([a, b]) => isIn(c, a, b))) }

    function look(x: Float32Array, of: Tested): Pick<Passing, 'says' | 'short' | 'by' | 'door' | 'way'> | null {
      const reach: boolean[] = [], bad: Array<[number, number, number]> = [], touched = new Set<Hole>(), pockets = new Set<Hole>(), askers = new Set<Hole>()
      let open = false, some = false
      for (let q = 0; q < at.length; q++) {
        const c = cutAt(x, f!, at[q], area), points = pointsOf(c); let here = false
        if (points.length) {
          const mid = points.reduce(([a, b], [p, r]) => [a + p / points.length, b + r / points.length], [0, 0])
          for (const h of mine) { const l = cut(h, q); if (l.length && (points.some(([a, b]) => isIn(l, a, b)) || pointsOf(l).some(([a, b]) => isIn(c, a, b)))) { here = true; (through(h) ? touched : pockets).add(h) } }
          for (const [a, b] of points) {
            if (!isIn(wallCuts[q], a, b) || mine.some((h) => cut(h, q).length && isIn(cut(h, q), a, b))) continue
            here = true; if (toEdge(wallCuts[q], a, b) > TOLERANCE) bad.push([a, b, q])
          }
          // Wall all around it, and it is not in the wall: a hole that is only in the shape.
          if (!here && [[1, 0.0113], [-1, 0.0127], [0.0131, 1], [0.0109, -1]].every(([a, b]) => meets(wallCuts[q], mid[0], mid[1], a, b).any)) { here = true; open = true }
        }
        reach.push(here); some ||= here
      }
      if (!some) return null
      const out = reach[0] && reach[reach.length - 1]
      // It only touches a face, or is a hair inside it.
      if (!out && !bad.length) return null
      const way = out ? {} : { way: reach[0] || reach[reach.length - 1] ? 'ends' as const : 'along' as const }
      const good = [...touched].filter((h) => !h.door), named = (h: Hole): ClashElement => ({ d: h.d, g: h.g, n: h.n, c: h.c })
      for (const h of touched) h.used = true
      const far = (l: Hole[], p: readonly [number, number, number]): number => l.reduce((m, h) => { const c = cut(h, p[2]); return c.length ? Math.min(m, isIn(c, p[0], p[1]) ? 0 : toEdge(c, p[0], p[1])) : m }, Infinity)
      const worst = (l: Hole[]): number => bad.reduce((m, p) => { const d = far(l, p); return Number.isFinite(d) ? Math.max(m, d) : m }, 0)
      if (!bad.length) return good.length || !touched.size ? { says: good.length || open ? 'made' : 'none', ...(good[0] ? { by: named(good[0]) } : {}), ...way } : { says: 'none', door: true, ...way }
      if (good.length && out) { const short = worst(good); return { says: 'tight', short: mm(short), by: named(good.reduce((a, h) => (worst([h]) < worst([a]) ? h : a))) } }
      if (out) {
        for (const h of asked) if (meet(h.box, of.box, EDGE) && bad.some(([a, b, q]) => cut(h, q).length && isIn(cut(h, q), a, b))) askers.add(h)
        const l = [...askers]; if (l.length) { const short = worst(l); return { says: 'asked', by: named(l[0]), ...(short > TOLERANCE ? { short: mm(short) } : {}) } }
      }
      return { says: 'none', ...(touched.size && !good.length ? { door: true as const } : {}), ...way }
    }
  })
  onProgress(1)

  // The same wall in two models: the hole of either is a hole, and it is said which one has not got it.
  const byX = new Map<number, number[]>(); list.forEach((p, i) => byX.set(p.e, [...(byX.get(p.e) ?? []), i]))
  const mute: RoundHoles['mute'] = []
  for (const s of sides) {
    const l = list.filter((p) => p.host.d === s.d && !p.way && p.says !== 'unseen'), made = l.filter((p) => p.says === 'made' || p.says === 'tight').length
    if (l.length >= MUTE_FROM && made < l.length * MUTE_SHARE) mute.push({ d: s.d, n: l.length, made })
  }
  const quiet = new Set(mute.map((m) => m.d)), rank: Record<HoleAnswer, number> = { tight: 0, none: 1, asked: 2, unseen: 3, made: 4 }
  // What somebody has to look at goes first: it is what stays when the list is cut.
  const sorted = list.map((_, i) => i).sort((a, b) => +quiet.has(list[a].host.d) - +quiet.has(list[b].host.d) || +!!list[a].way - +!!list[b].way || rank[list[a].says] - rank[list[b].says] || (`${list[a].x.d}|${list[a].x.g}|${list[a].host.g}` < `${list[b].x.d}|${list[b].x.g}|${list[b].host.g}` ? -1 : 1)).slice(0, MAX_PASSING), place = new Map(sorted.map((i, k) => [i, k]))
  const out = sorted.map((i): Passing => {
    const { e, w, ...p } = list[i], twin = (byX.get(e) ?? []).find((j) => j !== i && all[list[j].w].d !== all[w].d && place.has(j) && byDesign(all[w], all[list[j].w]) === 'twice')
    const layer = p.says !== 'made' ? undefined : (byX.get(e) ?? []).find((j) => j !== i && j !== twin && place.has(j) && list[j].says !== 'made' && list[j].says !== 'unseen' && against(w, list[j].w, e))
    return { ...p, ...(twin === undefined ? {} : { twin: place.get(twin)! }), ...(layer === undefined ? {} : { layer: place.get(layer)! }) }
  })
  /** Two sheets of one wall: face against face, or with the air of a cavity between them, where that pipe is. */
  function against(a: number, b: number, e: number): boolean {
    if (!meet(all[a].box, all[b].box, CAVITY)) return false
    const f = frameOf(tris(a)), g = frameOf(tris(b)); if (!f || !g || Math.abs(f.n.reduce((s, v, k) => s + v * g.n[k], 0)) < 0.99) return false
    const [low, high] = along(tris(b), f.n)
    return Math.max(low - f.high, f.low - high) <= CAVITY && Math.max(low - f.high, f.low - high) > -TOLERANCE * 2 && meet(boxOf(e), all[b].box)
  }
  const idle: Idle[] = !services.length ? [] : holes.filter((h) => h.host >= 0 && !quiet.has(h.d) && !h.used && !h.door && !forPeople(h) && throughOf(h)).map((h) => ({ d: h.d, g: h.g, n: h.n, host: shown(all[h.host]) }))
  function throughOf(h: Hole): boolean { const f = frameOf(tris(h.host)); return !!f && h.low <= f.low + (f.high - f.low) * DEEP[0] && h.high >= f.low + (f.high - f.low) * DEEP[4] }
  function forPeople(h: Hole): boolean {
    if (!/^IFCWALL/.test(all[h.host].c)) return false
    const f = frameOf(tris(h.host)); if (!f || Math.abs(f.n[1]) > 0.5) return false
    const [a, b] = along(h.t, f.u); return b - a >= PEOPLE[0] && h.box[4] - h.box[1] >= PEOPLE[1]
  }
  return { list: out, total: list.length, idle, mute }
}
