// ─── The axes that an IFC 4.3 brings ─────────────────────────────────────────
// Read from its own segments and not from GetAllAlignments: web-ifc 0.0.77 puts
// an axis whose placement is turned somewhere else, thousands of metres up. A
// segment says where it starts, so where the one before ends is known twice, and
// an axis that does not agree with itself is not given.

import {
  IFCALIGNMENT, IFCALIGNMENTHORIZONTAL, IFCALIGNMENTHORIZONTALSEGMENT, IFCALIGNMENTSEGMENT, IFCALIGNMENTVERTICAL, IFCALIGNMENTVERTICALSEGMENT, IFCLINEARPLACEMENT,
  IFCREFERENT, IFCRELDEFINESBYPROPERTIES, IFCRELNESTS, IFCUNITASSIGNMENT, type IfcAPI,
} from 'web-ifc'
import { worldFrame } from '../../workers/probes/geo'
import { isAxis, type Axis, type Station, type Vertex } from './axis'

export type NoAxis = /** A kind of curve that is not calculated here. */ 'curve' | /** Its segments do not follow each other. */ 'broken' | /** It lies on its side, or it has no segments. */ 'empty'
export interface ReadAxis { g: string; axis: Omit<Axis, 'facing'>; /** Its file says its stations. False: it is counted from zero. */ says: boolean; /** Metres between what a segment ends in and where the next one starts, the worst. */ off: number }
export interface Axes { read: ReadAxis[]; not: Array<{ name: string; why: NoAxis }> }

export interface Bend { x: number; y: number; dir: number; /** One over the radius: to the left is more. */ from: number; to: number; len: number; type: string }
export interface Slope { m: number; len: number; z: number; from: number; to: number; type: string }

/** How much of the way from one curvature to the other there is at `u`. */
const EASE: Readonly<Record<string, (u: number) => number>> = {
  LINE: () => 0, CIRCULARARC: () => 0, CLOTHOID: (u) => u, BLOSSCURVE: (u) => u * u * (3 - 2 * u), COSINECURVE: (u) => (1 - Math.cos(Math.PI * u)) / 2,
  SINECURVE: (u) => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI), HELMERTCURVE: (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2),
}
/** Metres between two points of a curve: half a millimetre of the arc with a radius of 100 m, and less with more. */
const STEP = 0.6, KEEP = 0.002, JOINS = 0.05, MOST = 200_000

/** Of the plan. The points of each segment, from where it says that it starts to where it ends. */
export function bent(s: Bend): Array<[x: number, y: number]> | null {
  const ease = EASE[s.type]; if (!ease || !(s.len >= 0)) return null
  if (!s.from && !s.to) return [[s.x, s.y], [s.x + Math.cos(s.dir) * s.len, s.y + Math.sin(s.dir) * s.len]]
  const n = Math.min(MOST, Math.max(4, Math.ceil(s.len / STEP))), h = s.len / n, out: Array<[number, number]> = [[s.x, s.y]], k = (u: number): number => s.from + (s.to - s.from) * ease(u)
  let [x, y] = out[0], dir = s.dir
  for (let i = 0; i < n; i++) {
    // Simpson, over how the direction turns inside the step.
    const a = k(i / n), b = k((i + 0.5) / n), c = k((i + 1) / n), mid = dir + (h / 24) * (5 * a + 8 * b - c), end = dir + (h / 6) * (a + 4 * b + c)
    x += (h / 6) * (Math.cos(dir) + 4 * Math.cos(mid) + Math.cos(end)); y += (h / 6) * (Math.sin(dir) + 4 * Math.sin(mid) + Math.sin(end)); dir = end; out.push([x, y])
  }
  return out
}
export function heightOf(l: readonly Slope[], m: number): number | null {
  const s = l.reduce<Slope | null>((k, x) => (x.m <= m + 1e-6 ? x : k), null) ?? l[0]; if (!s) return null
  const d = Math.min(Math.max(0, m - s.m), s.len || Infinity)
  if (s.type === 'CONSTANTGRADIENT') return s.z + s.from * d
  if (s.type === 'PARABOLICARC' && s.len > 0) return s.z + s.from * d + ((s.to - s.from) / (2 * s.len)) * d * d
  if (s.type === 'CIRCULARARC' && s.len > 0) {
    const a = Math.atan(s.from), b = Math.atan(s.to), r = s.len / (Math.sin(b) - Math.sin(a)); if (!Number.isFinite(r)) return s.z + s.from * d
    return s.z + r * (Math.cos(a) - Math.cos(Math.asin(Math.sin(a) + d / r)))
  }
  return null
}

/** Without the points that a straight line has anyway. */
function thin(p: Array<[number, number, number]>): Array<[number, number, number]> {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1
  for (const todo: Array<[number, number]> = [[0, p.length - 1]]; todo.length;) {
    const [a, b] = todo.pop()!, u = [p[b][0] - p[a][0], p[b][1] - p[a][1]], len = Math.hypot(u[0], u[1]); let worst = KEEP, at = -1
    for (let i = a + 1; i < b; i++) { const v = [p[i][0] - p[a][0], p[i][1] - p[a][1]], d = len > 1e-9 ? Math.abs(u[0] * v[1] - u[1] * v[0]) / len : Math.hypot(v[0], v[1]); if (d > worst) { worst = d; at = i } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]) }
  }
  return p.filter((_, i) => keep[i])
}

export function pathOf(bends: readonly Bend[], slopes: readonly Slope[]): { path: Vertex[]; off: number } | NoAxis {
  const flat: Array<[number, number, number]> = [], ends = new Set<number>(); let m = 0, off = 0, end: [number, number] | null = null
  // The last segment has no length: it only says where it all ends.
  for (const s of bends) {
    if (end) off = Math.max(off, Math.hypot(s.x - end[0], s.y - end[1]))
    if (!(s.len > 0)) continue
    const l = bent(s); if (!l) return 'curve'
    l.forEach(([x, y], i) => { if (i || !flat.length) flat.push([x, y, m + (s.len * i) / (l.length - 1)]) }); end = l[l.length - 1]; m += s.len; ends.add(m)
  }
  if (flat.length < 2) return 'empty'; if (off > JOINS) return 'broken'
  // Its height bends where its plan is straight.
  const cuts = new Set([...ends, ...slopes.flatMap((s) => (s.type === 'CONSTANTGRADIENT' ? [s.m, s.m + s.len] : Array.from({ length: 21 }, (_, i) => s.m + (s.len * i) / 20)))].filter((x) => x > 0 && x < m)), out: Array<[number, number, number]> = []
  const line = thin(flat), more = [...cuts].sort((a, b) => a - b); let c = 0
  line.forEach((p, i) => {
    if (i) { const q = line[i - 1]; for (; c < more.length && more[c] < p[2] - 1e-6; c++) if (more[c] > q[2] + 1e-6) { const t = (more[c] - q[2]) / (p[2] - q[2]); out.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t, more[c]]) } }
    out.push(p)
  })
  return { off, path: out.map(([x, y, at]): Vertex => [x, y, slopes.length ? heightOf(slopes, at) : null]) }
}

/** `at`: metres along it. `was`: what the ground said just before, where it jumps. Only what changes the count is kept. */
export function stationsOf(l: ReadonlyArray<{ m: number; says: number; was?: number; up?: boolean }>): Station[] {
  const at = [...l].sort((a, b) => a.m - b.m || Number(a.was !== undefined) - Number(b.was !== undefined)), out: Station[] = []
  at.forEach((x, i) => {
    const last = out[out.length - 1], next = at.slice(i + 1).find((y) => y.m > x.m + 1e-3)
    // Which way it counts: the file says it, or the next one does. The last one goes on as it was.
    const to = next && (next.was ?? next.says), gone = next ? next.m - x.m : 0
    const dir: 1 | -1 = x.up !== undefined ? (x.up ? 1 : -1) : to === undefined ? last?.dir ?? 1 : Math.abs(to - x.says + gone) < 0.01 ? -1 : 1
    if (last && Math.abs(last.says + last.dir * (x.m - last.m) - x.says) < 0.01 && last.dir === dir) return
    if (last && x.m - last.m < 1e-3) { out[out.length - 1] = { m: last.m, says: x.says, dir }; return }
    out.push({ m: x.m, says: x.says, dir })
  })
  return out
}

type Line = Record<string, unknown>
/** `perUnit`: metres in a unit of length of the file. */
export function axesOf(api: IfcAPI, model: number, perUnit: number): Axes {
  const out: Axes = { read: [], not: [] }, all = api.GetLineIDsWithType(model, IFCALIGNMENT); if (!all.size()) return out
  const line = (id: number): Line => { try { return (api.GetLine(model, id) ?? {}) as Line } catch { return {} } }
  const ref = (v: unknown): number => Number((v as { value?: unknown } | null | undefined)?.value ?? NaN), num = ref, word = (v: unknown): string => String((v as { value?: unknown } | null | undefined)?.value ?? '')
  const list = (v: unknown): number[] => (Array.isArray(v) ? v.map(ref).filter(Number.isFinite) : []), type = (id: number): number => api.GetLineType(model, id) as number
  const under = new Map<number, number[]>(), rels = api.GetLineIDsWithType(model, IFCRELNESTS)
  for (let i = 0; i < rels.size(); i++) { const r = line(rels.get(i)), p = ref(r.RelatingObject); under.set(p, [...(under.get(p) ?? []), ...list(r.RelatedObjects)]) }
  const turn = angle(line, ref, word, api, model), first = (id: number, t: number): number | undefined => under.get(id)?.find((x) => type(x) === t)
  const parts = (id: number | undefined, t: number): Line[] => (id === undefined ? [] : (under.get(id) ?? []).filter((x) => type(x) === IFCALIGNMENTSEGMENT).map((x) => ref(line(x).DesignParameters)).filter((x) => type(x) === t).map(line))
  const said = new Map<number, { says: number; was?: number; up?: boolean }>()
  const props = api.GetLineIDsWithType(model, IFCREFERENT).size() ? api.GetLineIDsWithType(model, IFCRELDEFINESBYPROPERTIES) : null
  for (let i = 0; i < (props?.size() ?? 0); i++) {
    const r = line(props!.get(i)), who = list(r.RelatedObjects).filter((x) => type(x) === IFCREFERENT); if (!who.length) continue
    const set = line(ref(r.RelatingPropertyDefinition)); if (word(set.Name) !== 'Pset_Stationing') continue
    const v = new Map(list(set.HasProperties).map((x) => { const p = line(x); return [word(p.Name), (p.NominalValue as { value?: unknown } | null)?.value] as const })), says = Number(v.get('Station') ?? NaN) * perUnit, was = Number(v.get('IncomingStation') ?? NaN) * perUnit, up = v.get('HasIncreasingStation')
    if (Number.isFinite(says)) for (const x of who) said.set(x, { says, ...(Number.isFinite(was) ? { was } : {}), ...(up === undefined || up === null ? {} : { up: up === true || up === 'T' || up === 1 }) })
  }
  for (let i = 0; i < all.size(); i++) {
    const id = all.get(i), me = line(id), name = word(me.Name), g = word(me.GlobalId), k = perUnit
    const bends = parts(first(id, IFCALIGNMENTHORIZONTAL), IFCALIGNMENTHORIZONTALSEGMENT).map((s): Bend => {
      const at = (line(ref(s.StartPoint)).Coordinates ?? []) as unknown[], r = (v: unknown): number => { const x = num(v) * k; return x ? 1 / x : 0 }
      return { x: num(at[0]) * k, y: num(at[1]) * k, dir: num(s.StartDirection) * turn, from: r(s.StartRadiusOfCurvature), to: r(s.EndRadiusOfCurvature), len: Math.abs(num(s.SegmentLength)) * k, type: word(s.PredefinedType) }
    })
    const slopes = parts(first(id, IFCALIGNMENTVERTICAL), IFCALIGNMENTVERTICALSEGMENT).map((s): Slope => ({ m: num(s.StartDistAlong) * k, len: num(s.HorizontalLength) * k, z: num(s.StartHeight) * k, from: num(s.StartGradient), to: num(s.EndGradient), type: word(s.PredefinedType) }))
    const made = pathOf(bends, slopes); if (typeof made === 'string') { out.not.push({ name, why: made }); continue }
    const f = worldFrame(api, model, ref(me.ObjectPlacement) || null); if (f.z[2] < 0.9999) { out.not.push({ name, why: 'empty' }); continue }
    const path = made.path.map(([x, y, z]): Vertex => [f.x[0] * x + f.y[0] * y + f.o[0] * k, f.x[1] * x + f.y[1] * y + f.o[1] * k, z === null ? null : z + f.o[2] * k])
    const marks = [...(under.get(id) ?? []), ...(under.get(first(id, IFCALIGNMENTHORIZONTAL) ?? -1) ?? [])].flatMap((x) => {
      const s = said.get(x), p = s && ref(line(x).ObjectPlacement); if (!s || !p || type(p) !== IFCLINEARPLACEMENT) return []
      const m = num(line(ref(line(ref(line(p).RelativePlacement)).Location)).DistanceAlong) * k; return Number.isFinite(m) ? [{ m, ...s }] : []
    })
    const stations = stationsOf(marks), axis = { name, path, stations: stations.length ? stations : [{ m: 0, says: 0, dir: 1 as const }] }
    if (isAxis({ ...axis, facing: '' })) out.read.push({ g, axis, says: stations.length > 0, off: made.off }); else out.not.push({ name, why: 'empty' })
  }
  return out
}

/** Radians in the unit of angle of the file: degrees are written as a unit made of another. */
function angle(line: (id: number) => Line, ref: (v: unknown) => number, word: (v: unknown) => string, api: IfcAPI, model: number): number {
  const l = api.GetLineIDsWithType(model, IFCUNITASSIGNMENT)
  for (let i = 0; i < l.size(); i++) for (const u of ((line(l.get(i)).Units ?? []) as unknown[]).map(ref)) {
    const x = line(u); if (word(x.UnitType) !== 'PLANEANGLEUNIT') continue
    const how = x.ConversionFactor ? line(ref(x.ConversionFactor)) : null; if (!how) return 1
    const n = Number((how.ValueComponent as { value?: unknown } | null)?.value ?? NaN); return Number.isFinite(n) && n > 0 ? n : Math.PI / 180
  }
  return 1
}
