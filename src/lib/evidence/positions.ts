// ─── Where each model goes ───────────────────────────────────────────────────
// Pure. What a person said of the place of a discipline, and whether it is good
// for the version of today. It moves the model that is drawn and compared, and
// never a photo, a zone, a sheet or a walk: those are in metres of the project.

import { officialOf } from '../workspace/projects/lines'
import type { Delivery } from '../workspace/projects/model'
import { fitOf, placed, type FitFile, type Placing } from './fit'
import type { FitFacts } from './fit-read'
import type { Frame } from './frame'
import type { Plan } from './plan'
import type { Row } from './rows'
import { valueOf } from './rows'
import type { SiteModel } from './store'
import type { PlanPoint } from './types'

/** A correction, or the word of somebody who looked: with everything at zero it says "it is in its place". */
export interface Position extends Placing { stream: string; /** The delivery it was said of. */ from: string; why: string; /** Who said it, and when. */ by?: string; at?: string; /** Put back where somebody had seen it: when that was. It says nothing of what came after. */ seen?: string }
export const positionId = (stream: string): string => `po:${stream}`
const isStill = (p: Placing): boolean => !p.dx && !p.dy && !p.dz && !p.turnDeg
/** The same move gives the same text, whatever point it was told around. Empty: it is where its file says. */
export function signOf(p: Placing | null | undefined): string {
  if (!p || isStill(p)) return ''
  // A thousandth of a degree is 80 m at the seven figures of a map: the turn keeps all it has.
  const [x, y] = placed(p, 0, 0), n = [...[x, y, p.dz].map((v) => (Math.round(v * 1000) / 1000 + 0).toFixed(3)), Math.abs(p.turnDeg) < 0.0005 ? '0.000' : p.turnDeg.toFixed(9).replace(/0{1,6}$/, '')]
  return n.every((v) => Number(v) === 0) ? '' : n.join()
}

/** The same place for whoever looks: what goes through the 3D comes back with its last figures changed. */
export function sameMove(a: Placing | null | undefined, b: Placing | null | undefined): boolean {
  const [p, q] = [a ?? b, b ?? a]; if (!p || !q) return true
  const still: Placing = { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }, u = a ?? still, v = b ?? still, turn = Math.abs(((((u.turnDeg - v.turnDeg) % 360) + 540) % 360) - 180)
  return turn < 0.01 && Math.abs(u.dz - v.dz) < 0.005 && [p.pivot, q.pivot].every(([x, y]) => { const [i, j] = placed(u, x, y), [k, l] = placed(v, x, y); return Math.hypot(i - k, j - l) < 0.005 })
}
export function positionsOf(rows: readonly Row[]): Map<string, Position> {
  const out = new Map<string, Position>()
  for (const r of rows) if (r.kind === 'position') { const p = valueOf(r as unknown as Row<'position'>); if (p && typeof p.stream === 'string' && [p.dx, p.dy, p.dz, p.turnDeg].every(Number.isFinite) && Array.isArray(p.pivot)) { const { by, at, set } = r.said.filter((s) => !s.undone && s.from === 'person').reduce<{ at: string; by: string; set: object }>((a, s) => (s.at >= a.at ? s : a), { at: '', by: '', set: p }), seen = (set as Partial<Position>).seen; out.set(p.stream, { ...(p as Position), seen, ...(by ? { by } : {}), ...(at ? { at } : {}) }) } }
  return out
}
/**
 * The same, for these versions. An option nobody has placed is proposed the
 * correction of the version it competes with, and a version that was an option,
 * what was said of that very file. Whether it is good is asked as for any
 * version that arrives (`standingOf`): nothing is written.
 */
export function positionsFor(rows: readonly Row[], versions: ReadonlyArray<Pick<Delivery, 'id' | 'stream' | 'from'>>): Map<string, Position> {
  const said = positionsOf(rows), out = new Map(said)
  for (const d of versions) {
    const stream = d.stream ?? '', own = said.get(stream), base = officialOf(stream)
    if (base !== stream) { const p = own ? undefined : said.get(base); if (p) out.set(stream, { ...p, stream }) }
    else if (d.from && own?.from !== d.id) { const p = [...said.values()].find((x) => x.from === d.from && x.stream !== stream); if (p) out.set(stream, { ...p, stream, from: d.id }) }
  }
  return out
}

export function placedFacts(f: FitFacts, p: Placing): FitFacts {
  const b = f.box, corners = b && [[0, 1], [3, 1], [0, 4], [3, 4]].map(([i, j]) => placed(p, b[i], b[j])), turn = Math.round(p.turnDeg)
  return {
    ...f, marks: f.marks.map((m) => { const [x, y] = placed(p, m.x, m.y); return { ...m, x, y, z: m.z + p.dz, a: (((m.a + p.turnDeg) % 180) + 180) % 180 } }),
    turned: f.turned.map((_, i) => f.turned[(((i - turn) % 90) + 90) % 90]), said: { ...f.said, grid: [], mapConversion: null, site: null },
    box: corners && [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), b![2] + p.dz, Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1])), b![5] + p.dz],
  }
}
/** The same move, from how it was written. */
export function placingOf(sign: string | undefined): Placing | null { const n = sign ? sign.split(',').map(Number) : []; return n.length === 4 && n.every(Number.isFinite) ? { dx: n[0], dy: n[1], dz: n[2], turnDeg: n[3], pivot: [0, 0] } : null }
/** What is drawn of a model, where its correction puts it. */
export function placedModel(m: SiteModel, p: Placing | null): SiteModel {
  if (!p || isStill(p)) return m
  const c = Math.cos((p.turnDeg * Math.PI) / 180), s = Math.sin((p.turnDeg * Math.PI) / 180), ring = (r: readonly number[]): number[] => { const out: number[] = []; for (let i = 0; i < r.length; i += 2) out.push(...placed(p, r[i], r[i + 1])); return out }
  const plan = (q: Plan): Plan => { const lines = new Float32Array(q.lines.length); for (let i = 0; i < lines.length; i += 2) { lines[i] = q.lines[i] * c - q.lines[i + 1] * s; lines[i + 1] = q.lines[i] * s + q.lines[i + 1] * c } return { ...q, storey: { ...q.storey, z: q.storey.z + p.dz }, origin: placed(p, q.origin[0], q.origin[1]), lines } }
  // Its place on the map is of the file as it was written: another one gives it.
  return { ...m, storeys: m.storeys.map((x) => ({ ...x, z: x.z + p.dz })), plans: m.plans.map((q) => q && plan(q)), rooms: m.rooms.map((r) => ({ ...r, ring: ring(r.ring) })), geo: null, ...(m.fit ? { fit: placedFacts(m.fit, p) } : {}), ...(m.axes ? { axes: { ...m.axes, read: m.axes.read.map((x) => ({ ...x, axis: { ...x.axis, path: x.axis.path.map(([u, v, z]) => [...placed(p, u, v), z === null ? null : z + p.dz] as const) } })) } } : {}) }
}

/** The world of a model that is moved: its file says where it is with its own numbers, before the correction. */
export function movedFrame(f: Frame, p: Placing): Frame {
  if (isStill(p)) return f
  const c = Math.cos((p.turnDeg * Math.PI) / 180), s = Math.sin((p.turnDeg * Math.PI) / 180), back = (q: PlanPoint): PlanPoint => { const u = q.x - p.pivot[0] - p.dx, v = q.y - p.pivot[1] - p.dy; return { x: p.pivot[0] + u * c + v * s, y: p.pivot[1] - u * s + v * c } }
  return { ...f, toPlan: (lat, lon) => { const q = f.toPlan(lat, lon); if (!q) return null; const [x, y] = placed(p, q.x, q.y); return { x, y } }, toWorld: (q) => f.toWorld(back(q)), northDeg: f.northDeg - p.turnDeg }
}

/** Two versions of one file are written around the same zero. Null: it cannot be told. */
export function sameZero(a: FitFile, b: FitFile): boolean | null {
  const f = fitOf(a, b)
  if (f.say === 'fits') return true
  if (f.move || f.say === 'units' || f.say === 'turned') return false
  if (!a.box || !b.box) return null
  // Nothing to compare in it but its size: a building that grows keeps most of its sides.
  const same = a.box.map((v, i) => Math.abs(v - b.box![i]) <= 0.05), each = [0, 1, 2].every((k) => same[k] || same[k + 3])
  return each && same.filter(Boolean).length >= 4 ? true : f.say === 'apart' ? false : null
}

/** none: nothing was said. used: it counts. mended: the new version came in its place, and it is not moved twice. ask: nobody knows if it is still good. */
export type Standing = 'none' | 'used' | 'mended' | 'ask'
/** Whether what was said of a version is good for the one of today. `rest`: the files it has to fit with. */
export function standingOf(p: Position | undefined, today: { id: string; facts: FitFile | null }, said: FitFile | null, rest: readonly FitFile[]): Standing {
  if (!p) return 'none'
  if (p.from === today.id) return 'used'
  const now = today.facts; if (!now) return 'ask'
  const fits = (f: FitFile): boolean => rest.some((r) => fitOf(r, f).say === 'fits')
  if (!isStill(p)) {
    if (fits(now)) return 'mended'
    if (fits({ ...now, ...placedFacts(now, p), heights: now.heights.map((z) => z + p.dz) })) return 'used'
  }
  const same = said && sameZero(said, now)
  return same ? 'used' : isStill(p) && fits(now) ? 'used' : 'ask'
}
