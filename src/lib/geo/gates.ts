// ─── gates ────────────────────────────────────────────────────────────────────
// WHERE ONE GOES THROUGH A FENCE. The map has gates, barriers that lift and height
// limits as points: on the fence, on the street, or where the two cross. Without them a
// fence ran on over the path that goes through it.
//
// A gate on a fence opens it (wall-mesh cuts the run there) and hangs its leaves in the
// gap: as high as that fence, as wide as what passes, a door for people or two leaves for
// cars. A lifting barrier stands across its street with its cabinet at the kerb.
//
// Where they are is the map's; how they look is the usual, an ESTIMATE.
//
// PURE: features and raw elements in; metres in, parts out.

import type { C, CourtParts } from './court-gear'
import { variate } from './feature-variation'
import type { LatLonPoint, OsmFeature } from './osm-features'

type P = { x: number; y: number }
export type GateKind = 'leaf' | 'lift' | 'swing' | 'limit'
export interface GateStyle {
  kind: GateKind
  /** Clear between its posts, metres. */
  wideM: number
  /** Cars go through. */
  cars: boolean
  heightM: number
  /** What the fence round it is; undefined where it stands alone. */
  of?: 'bars' | 'solid'
  /** The number on a height limit, metres, when mapped. */
  limitM?: number
}
/** A gap in a fence: where, and how wide. */
export interface GateGap { at: LatLonPoint; wideM: number }

interface Raw { type?: string; id?: number; tags?: Record<string, string>; lat?: number; lon?: number }
const KIND: Readonly<Record<string, GateKind>> = { gate: 'leaf', sliding_gate: 'leaf', 'wicket_gate': 'leaf', lift_gate: 'lift', swing_gate: 'swing', height_restrictor: 'limit' }
const num = (v: string | undefined): number | undefined => { const n = Number.parseFloat((v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : undefined }

/** Hangs the mapped gates: gaps on the fences they are on, and a feature each to be drawn. */
export function markGates(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): OsmFeature[] {
  const nodes = elements.filter((e): e is Raw & { lat: number; lon: number; tags: Record<string, string> } => { const r = e as Raw; return r?.type === 'node' && !!r.tags && KIND[r.tags['barrier'] ?? ''] !== undefined && r.lat !== undefined && r.lon !== undefined && r.tags['level'] === undefined && r.tags['indoor'] !== 'yes' })
  if (!nodes.length) return []
  const o = nodes[0], ky = 111_320, kx = ky * Math.cos((o.lat * Math.PI) / 180), m = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  // Only lines near a gate matter: a grid of the gates, and each segment looks into its own cells.
  const CELL = 30, grid = new Map<string, number[]>(), at = nodes.map(m)
  at.forEach((p, i) => { const k = `${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`, c = grid.get(k); if (c) c.push(i); else grid.set(k, [i]) })
  interface Near { d: number; u: P; f: OsmFeature }
  const fence: Array<Near | undefined> = [], road: Array<Near | undefined> = [], wall: number[] = nodes.map(() => Infinity)
  const see = (f: OsmFeature, closed: boolean, note: (i: number, d: number, u: P) => void): void => {
    const r = f.ring!.map(m)
    for (let i = closed ? 0 : 1; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy)
      if (l < 0.05) continue
      for (let cx = Math.floor((Math.min(a.x, b.x) - 4) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + 4) / CELL); cx++) for (let cy = Math.floor((Math.min(a.y, b.y) - 4) / CELL); cy <= Math.floor((Math.max(a.y, b.y) + 4) / CELL); cy++) for (const g of grid.get(`${cx},${cy}`) ?? []) {
        const t = Math.max(0, Math.min(1, ((at[g].x - a.x) * dx + (at[g].y - a.y) * dy) / (l * l)))
        note(g, Math.hypot(a.x + dx * t - at[g].x, a.y + dy * t - at[g].y), { x: dx / l, y: dy / l })
      }
    }
  }
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'barrier' && !f.style.rampart && f.style.barrier !== 'guard_rail' && f.style.barrier !== 'handrail') see(f, false, (i, d, u) => { if (d < 0.9 && d < (fence[i]?.d ?? 9)) fence[i] = { d, u, f } })
    else if (f.kind === 'road' && !f.style.court && !f.style.parking && f.vertical?.structure !== 'tunnel' && f.vertical?.structure !== 'bridge') see(f, false, (i, d, u) => { if (d < 1.2 && d < (road[i]?.d ?? 9) - 0.05) road[i] = { d, u, f } })
    else if (f.kind === 'building') see(f, true, (i, d) => { wall[i] = Math.min(wall[i], d) })
  }
  const out: OsmFeature[] = []
  nodes.forEach((n, i) => {
    const kind = KIND[n.tags['barrier']], w = fence[i], r = road[i], cars = n.tags['motorcar'] === 'yes' || r?.f.style.roadClass === 'vehicular' || (kind !== 'leaf' && !r)
    // In the arch of a house it is the house's door; and with neither fence nor way nobody knows which way it lies.
    if ((!w && !r) || (!w && wall[i] < 0.8) || (kind !== 'leaf' && !r)) return
    const street = r?.f.widthM ?? (cars ? 5 : 2), said = num(n.tags['maxwidth'] ?? n.tags['width'])
    const wideM = said !== undefined && said < 14 ? said : kind === 'leaf' ? (cars ? Math.min(5, Math.max(3.2, street)) : 1.15) : Math.min(kind === 'lift' ? 6.5 : 7, Math.max(2.8, street))
    // Along the fence it is in, or across the way it stops.
    const u = w ? w.u : { x: -r!.u.y, y: r!.u.x }, b = w?.f.style.barrier
    const heightM = kind === 'leaf' ? Math.min(2.4, Math.max(1, num(n.tags['height']) ?? w?.f.style.barrierHeightM ?? (w ? (b === 'wall' ? 2 : 1.6) : cars ? 1.7 : 1.4))) : 1
    const limitM = kind === 'limit' ? num(n.tags['maxheight'] ?? n.tags['height']) : undefined
    if (w) w.f.style = { ...w.f.style, gates: [...(w.f.style.gates ?? []), { at: { lat: n.lat, lon: n.lon }, wideM: wideM + 0.16 }] }
    out.push({
      id: `n${n.id}`, kind: 'furniture', point: { lat: n.lat, lon: n.lon }, height: { heightM: 0, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, directionDeg: ((Math.atan2(u.x, u.y) * 180) / Math.PI + 360) % 360, gate: { kind, wideM, cars, heightM, ...(w ? { of: b === 'fence' ? 'bars' as const : 'solid' as const } : {}), ...(limitM ? { limitM } : {}) } },
    })
  })
  return out
}

/** A line with these gaps taken out of it, metres. */
export function cutGaps(line: ReadonlyArray<P>, gaps: ReadonlyArray<{ x: number; y: number; wideM: number }>): P[][] {
  if (!gaps.length) return [line.slice()]
  const s = [0]
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
  const total = s[s.length - 1], cuts: Array<[number, number]> = []
  for (const g of gaps) {
    // At a corner, or where a closed fence begins, it is near more than one stretch.
    let best = { d: Infinity, s: 0 }
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], dx = line[i].x - a.x, dy = line[i].y - a.y, l2 = dx * dx + dy * dy; if (l2 < 1e-6) continue; const t = Math.max(0, Math.min(1, ((g.x - a.x) * dx + (g.y - a.y) * dy) / l2)), d = Math.hypot(a.x + dx * t - g.x, a.y + dy * t - g.y); if (d < best.d - 1e-6) best = { d, s: s[i - 1] + Math.sqrt(l2) * t } }
    if (best.d > 1.2) continue
    cuts.push([best.s - g.wideM / 2, best.s + g.wideM / 2])
    if (Math.hypot(line[0].x - line[line.length - 1].x, line[0].y - line[line.length - 1].y) < 0.05) { if (best.s < g.wideM / 2) cuts.push([total + best.s - g.wideM / 2, total]); if (best.s > total - g.wideM / 2) cuts.push([0, best.s + g.wideM / 2 - total]) }
  }
  cuts.sort((a, b) => a[0] - b[0])
  const at = (q: number): P => { let i = 1; while (i < line.length - 1 && s[i] < q) i++; const t = Math.max(0, Math.min(1, (q - s[i - 1]) / (s[i] - s[i - 1] || 1))); return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, y: line[i - 1].y + (line[i].y - line[i - 1].y) * t } }
  const out: P[][] = []
  let from = 0
  for (const [a, b] of [...cuts, [total, total] as [number, number]]) {
    if (a - from > 0.12) out.push([at(from), ...line.filter((_, i) => s[i] > from + 0.02 && s[i] < a - 0.02), at(a)])
    from = Math.max(from, b)
  }
  return out
}

const DARK: C = [0.045, 0.05, 0.05], STEEL: C = [0.36, 0.37, 0.38], WHITE: C = [0.72, 0.72, 0.70], RED: C = [0.52, 0.05, 0.03], ORANGE: C = [0.62, 0.22, 0.02], YELLOW: C = [0.62, 0.44, 0.02]
const PAINTS: ReadonlyArray<C> = [DARK, [0.03, 0.10, 0.06], DARK, [0.10, 0.105, 0.11], [0.20, 0.13, 0.08]]

/** One of them, its middle at the origin and its opening along x. */
export function buildGate(g: GateStyle, id: string, out: CourtParts, near = true): void {
  const w = g.wideM / 2, both = [-1, 1] as const, tone = PAINTS[Math.floor(variate(id, 841) * PAINTS.length)], h = g.heightM
  if (g.kind === 'leaf') {
    const post = g.cars ? 0.14 : 0.08
    for (const k of both) { out.box([k * (w + post / 2) - post / 2, -post / 2, -0.3], [k * (w + post / 2) + post / 2, post / 2, h + 0.12], tone); if (near) out.box([k * (w + post / 2) - post / 2 - 0.015, -post / 2 - 0.015, h + 0.12], [k * (w + post / 2) + post / 2 + 0.015, post / 2 + 0.015, h + 0.15], tone) }
    const leaves: Array<[number, number]> = g.cars ? [[-w + 0.02, -0.015], [0.015, w - 0.02]] : [[-w + 0.015, w - 0.015]]
    for (const [x0, x1] of leaves) {
      const z0 = 0.08, z1 = h
      for (const x of [x0 + 0.025, x1 - 0.025]) out.box([x - 0.025, -0.02, z0], [x + 0.025, 0.02, z1], tone)
      for (const z of [z0, z1 - 0.05, ...(near && g.of !== 'solid' ? [z0 + 0.35] : [])]) out.box([x0, -0.02, z], [x1, 0.02, z + 0.05], tone)
      if (g.of === 'solid') out.box([x0 + 0.05, -0.008, z0 + 0.05], [x1 - 0.05, 0.008, z1 - 0.05], tone)
      else { const n = Math.round((x1 - x0) / (near ? 0.115 : 0.34)); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, t = near ? 0.008 : 0.012; out.box([x - t, -t, z0 + 0.05], [x + t, t, z1 - 0.05], tone) } }
    }
    if (near) {
      // Handle and lock; for people, the bells beside the door.
      const x = g.cars ? 0 : w - 0.1
      for (const s of both) out.box([x - 0.07, s * 0.05 - 0.012, 1.0], [x + 0.06, s * 0.05 + 0.012, 1.025], STEEL)
      out.box([x - 0.04, -0.03, 0.92], [x + 0.04, 0.03, 1.1], STEEL)
      if (g.of && !g.cars) { const q = w + post + 0.14; out.box([q - 0.11, -0.06, -0.1], [q + 0.11, 0.06, 1.62], tone); out.box([q - 0.08, -0.075, 1.18], [q + 0.08, -0.058, 1.54], STEEL) }
      if (g.cars) { out.box([w + post + 0.02, 0.1, 0], [w + post + 0.32, 0.42, 0.55], [0.42, 0.42, 0.41]); out.box([w + post + 0.12, -0.05, h + 0.12], [w + post + 0.02, 0.05, h + 0.28], ORANGE) }
    }
    return
  }
  if (g.kind === 'limit') {
    const z = Math.min(4.6, Math.max(1.8, g.limitM ?? 2.1)), n = Math.max(4, Math.round(g.wideM / 0.45))
    for (const k of both) out.box([k * w - 0.06, -0.06, -0.3], [k * w + 0.06, 0.06, z + 0.16], STEEL)
    for (let i = 0; i < n; i++) out.box([-w + (i * g.wideM) / n, -0.05, z], [-w + ((i + 1) * g.wideM) / n, 0.05, z + 0.14], i % 2 ? RED : WHITE)
    return
  }
  const striped = (z: number, x0: number, x1: number, t: number, a: C, b: C): void => { const n = near ? Math.max(2, Math.round(Math.abs(x1 - x0) / 0.5)) : 1; for (let i = 0; i < n; i++) out.box([x0 + ((x1 - x0) * i) / n, -t / 2, z], [x0 + ((x1 - x0) * (i + 1)) / n, t / 2, z + 0.09], i % 2 ? b : a) }
  if (g.kind === 'lift') {
    const x = -w - 0.35
    out.box([x - 0.18, -0.16, 0], [x + 0.18, 0.16, 1.02], variate(id, 842) < 0.5 ? ORANGE : WHITE); out.box([x - 0.2, -0.18, 1.02], [x + 0.2, 0.18, 1.06], DARK); out.box([x - 0.28, -0.26, -0.15], [x + 0.28, 0.26, 0.06], [0.40, 0.39, 0.37])
    if (near) { out.box([x - 0.1, -0.175, 0.62], [x + 0.1, -0.158, 0.8], DARK); out.box([x - 0.05, -0.05, 1.06], [x + 0.05, 0.05, 1.16], ORANGE) }
    striped(0.88, x + 0.12, w + 0.05, 0.05, WHITE, RED); out.box([w + 0.1, -0.05, 0], [w + 0.2, 0.05, 0.86], STEEL)
    // Who opens it: a reader on a post before it.
    if (near) { const r = -w - 0.3; out.box([r - 0.05, -3.05, 0], [r + 0.05, -2.95, 1.05], STEEL); out.box([r - 0.09, -3.1, 1.05], [r + 0.09, -2.9, 1.32], DARK) }
    return
  }
  // One that swings: a pole on a post, with a stay.
  out.box([-w - 0.07, -0.07, -0.3], [-w + 0.07, 0.07, 1.15], STEEL); striped(0.95, -w, w, 0.07, RED, WHITE); out.bar([-w, 0, 0.35], [-w * 0.2, 0, 0.95], 0.05, STEEL); out.box([w - 0.05, -0.05, -0.2], [w + 0.05, 0.05, 0.95], STEEL)
  if (near) out.box([-0.22, -0.045, 0.82], [0.22, -0.035, 1.22], YELLOW)
}
