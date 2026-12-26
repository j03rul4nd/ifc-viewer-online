// ─── Does this file fit with the others? ─────────────────────────────────────
// Pure. "It fits" needs two proofs that do not depend on each other, one of
// them of what is drawn: what a file declares may be written twice, or copied.
// With less, it is not known, and that is said. Nothing is moved here: a move
// is only proposed, and a person says yes.

import { basePoints, sharedGridPoint } from '../federation-alignment'
import type { FitFacts, Mark } from './fit-read'

export interface Placing { dx: number; dy: number; dz: number; /** Counter-clockwise, around the pivot, before moving. */ turnDeg: number; pivot: [number, number] }
/** columns: posts at the same points. pieces: the same walls, slabs or beams. lines: the faces of the walls on the same lines. grid: the same axes. said: both write the same place. floors: the same heights. turn: the same directions. */
export type FitProof = 'columns' | 'pieces' | 'lines' | 'grid' | 'said' | 'floors' | 'turn'
export type FitSay = 'fits' | 'apart' | 'turned' | 'moved' | 'height' | 'units' | 'unknown'
export interface Fit {
  say: FitSay
  /** What would bring b to its place. Null: nothing can be proposed. */
  move: Placing | null
  /** With b where it is; with `move`, once moved. */
  proofs: FitProof[]
  /** Metres between the two, when they are apart. */
  far?: number
  /** `who` is not of the size of a building: it is this many times what it should be. */
  times?: number; who?: 'a' | 'b'
  /** Its walls run this many degrees another way, counter-clockwise; without `move`, nobody knows where it goes. */
  turn?: number
  /** It fits, and its floors are this much higher (or lower): metres. */
  floors?: number
  /** The move may be off by this much, in metres: another place nearby is nearly as good. */
  slack?: number
  /** Nothing is against it: it has no walls or posts to be compared, and that proof is missing. */
  likely?: boolean
}
export interface FitFile extends FitFacts { heights: readonly number[]; /** Somebody moved it: it does not say where the others go. */ moved?: boolean; /** All of it moved since the version before, and the others did not (./seats): neither does it. */ strayed?: boolean }

/** As the check of the viewer (`ALIGN_TOL_M`), with the millimetres that a drawing has more. */
export const FIT_M = 0.02
const NEAR_M = 0.025, APART_M = 50, FLOOR_M = 0.4, TURN_DEG = 0.15
const mid = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[l.length >> 1]
const rad = (d: number): number => (d * Math.PI) / 180

/** A point of the file, where the correction puts it. */
export function placed(p: Placing, x: number, y: number): [number, number] {
  const c = Math.cos(rad(p.turnDeg)), s = Math.sin(rad(p.turnDeg)), u = x - p.pivot[0], v = y - p.pivot[1]
  return [p.pivot[0] + u * c - v * s + p.dx, p.pivot[1] + u * s + v * c + p.dy]
}
const turnedMark = (m: Mark, p: Placing): Mark => { const [x, y] = placed(p, m.x, m.y); return { ...m, x, y, z: m.z + p.dz, a: (((m.a + p.turnDeg) % 180) + 180) % 180 } }

// ── How it is turned ─────────────────────────────────────────────────────────

/** The way most of it runs, 0–90, how much of it does, and how fine that is known. */
function mainTurn(f: FitFacts): { a: number; share: number; fine: number } | null {
  // With nothing long in it, by how its posts and slabs are turned.
  const long = f.turned.reduce((n, v) => n + v, 0) >= 20, ways = long ? f.turned : new Array<number>(90).fill(0); if (!long) for (const m of f.marks) if (m.w > 0.1) ways[Math.round(m.a) % 90]++
  const total = ways.reduce((n, v) => n + v, 0); if (total < (long ? 20 : 8)) return null
  const at = (i: number): number => ways[(i + 90) % 90], near = ways.map((_, i) => at(i - 1) + at(i) + at(i + 1)), top = near.reduce((m, v, i) => (v + ways[i] / 10 > near[m] + ways[m] / 10 ? i : m), 0)
  // To the hundredth, from the pieces that are kept.
  const l = f.marks.filter((m) => (long ? m.l > 1.5 * m.w && m.l > 1 : m.w > 0.1)).map((m) => ({ d: ((((m.a - top) % 90) + 135) % 90) - 45, l: m.l })).filter((m) => Math.abs(m.d) <= 1.5).sort((p, q) => p.d - q.d), half = l.reduce((n, m) => n + m.l, 0) / 2
  let sum = 0, fine = 0; for (const m of l) { sum += m.l; if (sum >= half) { fine = m.d; break } }
  return { a: top + fine, share: near[top] / total, fine: l.length >= 5 ? TURN_DEG : 1.5 }
}

// ── Where it is, in plan ─────────────────────────────────────────────────────

/** Posts one over another are one point of the plan. */
function posts(l: readonly Mark[]): Array<[number, number]> {
  const out: Array<[number, number]> = [], seen = new Set<string>()
  for (const m of l) { if (m.k !== 'column') continue; const i = Math.round(m.x / 0.1), j = Math.round(m.y / 0.1); let had = false; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) had ||= seen.has(`${i + a},${j + b}`); if (!had) { seen.add(`${i},${j}`); out.push([m.x, m.y]) } }
  return out
}
interface Step { x: number; y: number; n: number; /** The next best step, for the same pairs. */ next: number; zero: number }
/** The step that most pairs share. Pairs that are at the same distance by chance do not gather. */
function commonStep(pairs: ReadonlyArray<readonly [number, number]>): Step | null {
  if (!pairs.length) return null
  const cell = new Map<string, Array<readonly [number, number]>>()
  for (const p of pairs) { const k = `${Math.round(p[0] / 0.05)},${Math.round(p[1] / 0.05)}`; const l = cell.get(k); if (l) l.push(p); else cell.set(k, [p]) }
  const around = (x: number, y: number): Array<readonly [number, number]> => { const i = Math.round(x / 0.05), j = Math.round(y / 0.05), out: Array<readonly [number, number]> = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const p of cell.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(p[0] - x, p[1] - y) <= NEAR_M) out.push(p); return out }
  const tops = [...cell.values()].sort((a, b) => b.length - a.length).slice(0, 40).map((l) => { const c = [mid(l.map((p) => p[0])), mid(l.map((p) => p[1]))], q = around(c[0], c[1]); return { x: q.length ? mid(q.map((p) => p[0])) : c[0], y: q.length ? mid(q.map((p) => p[1])) : c[1], n: q.length } }).sort((a, b) => b.n - a.n || Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
  const best = tops[0]; return { ...best, next: tops.find((t) => Math.hypot(t.x - best.x, t.y - best.y) > 0.1)?.n ?? 0, zero: around(0, 0).length }
}
function postStep(a: readonly Mark[], b: readonly Mark[]): (Step & { of: number }) | null {
  const p = posts(a), q = posts(b), of = Math.min(p.length, q.length); if (of < 4) return null
  const s = commonStep(q.flatMap((v) => p.map((u) => [u[0] - v[0], u[1] - v[1]] as const))); return s && { ...s, of }
}
const alike = (p: Mark, q: Mark): boolean => p.k === q.k && Math.abs(p.l - q.l) <= NEAR_M && Math.abs(p.w - q.w) <= NEAR_M && Math.abs(p.h - q.h) <= NEAR_M && (p.l < 1.2 * p.w || Math.abs(((p.a - q.a + 270) % 180) - 90) < 0.5)
function pieceStep(a: readonly Mark[], b: readonly Mark[]): (Step & { dz: number }) | null {
  const by = new Map<string, Mark[]>(), key = (m: Mark, i: number, j: number): string => `${m.k}|${Math.round(m.l / 0.05) + i}|${Math.round(m.h / 0.05) + j}`
  for (const m of a) if (m.k !== 'column' && m.l * m.h > 0.2) { const k = key(m, 0, 0), l = by.get(k); if (l) l.push(m); else by.set(k, [m]) }
  const pairs: Array<readonly [number, number, number]> = []
  for (const m of b) { if (m.k === 'column') continue; const l: Mark[] = []; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) l.push(...by.get(key(m, i, j)) ?? []); const same = l.filter((q) => alike(q, m)); if (same.length <= 40) for (const q of same) pairs.push([q.x - m.x, q.y - m.y, q.z - m.z]) }
  const s = commonStep(pairs as unknown as Array<readonly [number, number]>); if (!s) return null
  return { ...s, dz: mid(pairs.filter((p) => Math.hypot(p[0] - s.x, p[1] - s.y) <= NEAR_M).map((p) => p[2])) }
}

/** Faces of the walls and slabs across one direction: where, in centimetres, and how many metres of them. */
function facesOf(l: readonly Mark[], turn: number): Map<number, number> {
  const out = new Map<number, number>(), c = Math.cos(rad(turn)), s = Math.sin(rad(turn))
  for (const m of l) {
    if (m.k === 'column' || m.k === 'stair') continue
    const r = Math.abs((((m.a - turn) % 180) + 180) % 180), across = Math.abs(r - 90) < 0.5, along = Math.min(r, 180 - r) < 0.5; if (!across && !along) continue
    const u = m.x * c + m.y * s, half = (across ? m.w : m.l) / 2, much = Math.min(across ? m.l : m.w, 10)
    for (const f of [u - half, u + half]) { const k = Math.round(f * 100); out.set(k, (out.get(k) ?? 0) + much) }
  }
  return out
}
interface Match { /** Metres to add to b. */ at: number; /** How far from what happens by chance. */ sure: number; /** Lines that agree, and what part they are of the one that has less. */ lines: number; part: number; /** Metres to another place that is nearly as good. */ slack: number }
const REACH_CM = 500
/** Two places are told apart when one is clearly better than the other. */
const NEARLY = 0.85
/** Two buildings that are one have their faces on the same lines: moved a little, they agree much less. */
function linesStep(a: readonly Mark[], b: readonly Mark[], turn: number): { best: Match; zero: Match } | null {
  const p = facesOf(a, turn), q = facesOf(b, turn); if (p.size < 6 || q.size < 6) return null
  const much: number[] = [], near = [...q].map(([k, v]) => [k, v] as const)
  for (let s = -REACH_CM; s <= REACH_CM; s++) { let n = 0; for (const [k, v] of near) { const x = Math.max(p.get(k + s) ?? 0, (p.get(k + s - 1) ?? 0) * 0.8, (p.get(k + s + 1) ?? 0) * 0.8); if (x) n += Math.sqrt(Math.min(x, 60) * Math.min(v, 60)) } much.push(n) }
  const mean = much.reduce((n, v) => n + v, 0) / much.length, sd = Math.sqrt(much.reduce((n, v) => n + (v - mean) ** 2, 0) / much.length) || 1, top = much.indexOf(Math.max(...much)), sure = (i: number): number => (much[i] - mean) / sd
  // The matches of one shift: lines two or three centimetres apart are one.
  const match = (i: number): Match => {
    const at = i - REACH_CM, hit = near.filter(([k]) => p.has(k + at) || p.has(k + at - 1) || p.has(k + at + 1)), lines = hit.map(([k]) => k).sort((x, y) => x - y).filter((k, n, l) => !n || k - l[n - 1] > 2).length, sum = (l: Iterable<number>): number => { let n = 0; for (const v of l) n += v; return n }
    const back = [...p].filter(([k]) => q.has(k - at) || q.has(k - at - 1) || q.has(k - at + 1))
    let slack = 0; for (let k = 0; k < much.length; k++) if (Math.abs(k - i) > 2 && much[k] >= much[i] * NEARLY) slack = Math.max(slack, Math.abs(k - i) / 100)
    return { at: at / 100, sure: sure(i), slack, lines, part: Math.max(sum(hit.map((h) => h[1])) / sum(q.values()), sum(back.map((h) => h[1])) / sum(p.values())) }
  }
  const z = [REACH_CM, REACH_CM - 1, REACH_CM + 1].reduce((m, i) => (much[i] > much[m] ? i : m))
  return { best: match(top), zero: { ...match(z), sure: much[z] >= much[top] * NEARLY ? sure(z) : 0 } }
}

interface InPlan { proofs: FitProof[]; dx: number; dy: number; /** How much is behind it. */ weight: number; dz: number | null; /** Metres that this may be off. */ slack?: number }
/** At the place where they are given: nothing was looked for, so less is needed. */
const agrees = (m: Match): boolean => m.sure >= 3.5 && m.lines >= 5 && m.part >= 0.2
/** Found by looking in a thousand places: chance also finds things there. */
const stands = (m: Match): boolean => m.sure >= 6 && m.lines >= 8 && m.part >= 0.35 && m.slack <= 0.3
/** What is drawn in both says that b, as it is given, is where it should be, or this far. */
function inPlan(a: readonly Mark[], b: readonly Mark[], turn: number, /** It is not where it was given, but somewhere to look: that it agrees there is found, and asks for more. */ tried = false): { here: InPlan | null; there: InPlan | null } {
  const c = postStep(a, b), w = pieceStep(a, b), u = linesStep(a, b, turn), v = linesStep(a, b, turn + 90), here: InPlan = { proofs: [], dx: 0, dy: 0, weight: 0, dz: null }
  if (c && c.zero >= Math.max(4, c.of * 0.4)) { here.proofs.push('columns'); here.weight += c.zero }
  if (w && w.zero >= 4 && w.zero >= w.n * 0.6) { here.proofs.push('pieces'); here.weight += w.zero; if (Math.hypot(w.x, w.y) <= NEAR_M) here.dz = w.dz }
  if (u && v && agrees(u.zero) && agrees(v.zero)) { here.proofs.push('lines'); here.weight += u.zero.sure + v.zero.sure }
  if (here.proofs.length && !tried) return { here, there: null }
  // Somewhere else: only when no other place is nearly as good.
  const there: InPlan[] = []
  if (c && c.n >= Math.max(5, c.of * 0.5) && c.n - c.next >= Math.max(2, c.n * 0.08)) there.push({ proofs: ['columns'], dx: c.x, dy: c.y, weight: c.n, dz: null })
  if (w && w.n >= 5 && w.n >= w.next * 1.5) there.push({ proofs: ['pieces'], dx: w.x, dy: w.y, weight: w.n, dz: w.dz })
  if (u && v && stands(u.best) && stands(v.best) && (tried || Math.hypot(u.best.at, v.best.at) > Math.hypot(u.best.slack, v.best.slack))) { const r = rad(turn), [x, y] = [u.best.at, v.best.at]; there.push({ proofs: ['lines'], dx: x * Math.cos(r) - y * Math.sin(r), dy: x * Math.sin(r) + y * Math.cos(r), weight: u.best.sure + v.best.sure, dz: null, ...(u.best.slack || v.best.slack ? { slack: Math.hypot(u.best.slack, v.best.slack) } : {}) }) }
  there.sort((p, q) => q.weight - p.weight)
  const best = there[0]; if (!best) return { here: null, there: null }
  for (const o of there.slice(1)) if (Math.hypot(o.dx - best.dx, o.dy - best.dy) <= 0.05) { best.proofs.push(...o.proofs); best.weight += o.weight; best.dz ??= o.dz; if (o.proofs[0] !== 'lines') delete best.slack }
  return { here: null, there: best }
}

// ── Height, size and what is declared ────────────────────────────────────────

/** Metres to add to the heights of b, and how many floors agree then. */
export function floorStep(a: readonly number[], b: readonly number[]): { dz: number; n: number; sure: boolean } | null {
  if (!a.length || !b.length) return null
  let best = { dz: 0, n: 0, err: Infinity }
  for (const p of a) for (const q of b) { const dz = p - q, n = b.filter((h) => a.some((z) => Math.abs(z - h - dz) <= FIT_M)).length; if (n > best.n || (n === best.n && Math.abs(dz) < Math.abs(best.dz))) best = { dz, n, err: 0 } }
  return { dz: Math.abs(best.dz) < 1e-6 ? 0 : best.dz, n: best.n, sure: best.n >= 2 && best.n >= Math.min(a.length, b.length) * 0.5 }
}
/** How high a floor is in this file: between storeys, or by its walls and posts. */
function floorHigh(f: FitFile): number | null {
  const z = [...f.heights].sort((a, b) => a - b), gaps = z.slice(1).map((v, i) => v - z[i]).filter((v) => v > 1e-3), tall = f.marks.filter((m) => m.k === 'wall' || m.k === 'column').map((m) => m.h).filter((v) => v > 1e-3)
  return tall.length >= 4 ? mid(tall) : gaps.length ? mid(gaps) : null
}
/** A floor is between these, in metres, in any building. */
const isFloor = (h: number): boolean => h > 1 && h < 30
const UNITS = [1000, 304.8, 100, 25.4, 12, 10, 3.2808]
export function sizeOf(f: FitFile): { times: number } | null {
  const h = floorHigh(f); if (h === null || isFloor(h)) return null
  const real = 3.2, t = h / real, near = [...UNITS, ...UNITS.map((u) => 1 / u)].sort((p, q) => Math.abs(Math.log(p / t)) - Math.abs(Math.log(q / t)))[0]
  return { times: near }
}

const gapOf = (a: FitFile, b: FitFile, k: readonly number[]): number => (a.box && b.box ? Math.hypot(...k.map((i) => Math.max(0, a.box![i] - b.box![i + 3], b.box![i] - a.box![i + 3]))) : 0)
const some = (v: readonly number[]): boolean => v.some((n) => Math.abs(n) > 0.01)
/** Both write the same place, and it is not the one a program writes by itself. */
function sayTheSame(a: FitFile, b: FitFile): boolean | null {
  const ma = a.said.mapConversion, mb = b.said.mapConversion, la = a.said.site?.location, lb = b.said.site?.location, map = ma && mb && (some([ma.eastings, ma.northings]) || some([mb.eastings, mb.northings])) ? Math.hypot(...basePoints(a.said as never, b.said as never)!.pb) : null
  if (map !== null) return map <= FIT_M
  return la && lb && (some(la) || some(lb)) ? Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2]) <= FIT_M : null
}
/** One is written in map coordinates and the other around its own zero, and says where that is. */
function byMap(a: FitFile, b: FitFile): Placing | null {
  const m = a.said.mapConversion, near = (f: FitFile, x: number, y: number): boolean => !!f.box && Math.hypot((f.box[0] + f.box[3]) / 2 - x, (f.box[1] + f.box[4]) / 2 - y) < 5000
  if (m && some([m.eastings, m.northings]) && a.box && b.box && !near(a, m.eastings, m.northings) && near(b, m.eastings, m.northings)) {
    // From the map to the axes of a: back by its place, and turned back.
    return { dx: -m.eastings, dy: -m.northings, dz: -(b.box[2] > m.height - 30 && Math.abs(m.height) > 5 ? m.height : 0), turnDeg: (-Math.atan2(m.xAxisOrdinate, m.xAxisAbscissa) * 180) / Math.PI + 0, pivot: [m.eastings, m.northings] }
  }
  return null
}

const NONE: Placing = { dx: 0, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }
const mm = (v: number): number => Math.round(v * 1000) / 1000 + 0
const tidy = (p: Placing): Placing => ({ dx: mm(p.dx), dy: mm(p.dy), dz: mm(p.dz), turnDeg: Math.round(p.turnDeg * 1000) / 1000 + 0, pivot: [mm(p.pivot[0]), mm(p.pivot[1])] })

/** How b sits against a. */
export function fitOf(a: FitFile, b: FitFile): Fit {
  if (!a.box || !b.box) return { say: 'unknown', move: null, proofs: [] }
  // Another size comes first: nothing else can be looked at.
  const sa = sizeOf(a), sb = sizeOf(b), ha = floorHigh(a), hb = floorHigh(b)
  if (!!sa !== !!sb && (!ha || !hb || Math.max(ha / hb, hb / ha) > 5)) return { say: 'units', move: null, proofs: [], times: (sb ?? sa)!.times, who: sb ? 'b' : 'a' }
  const ta = mainTurn(a), tb = mainTurn(b), dir = ta?.a ?? tb?.a ?? 0, far = gapOf(a, b, [0, 1]), said = sayTheSame(a, b), floors = floorStep(a.heights, b.heights)
  const gp = sharedGridPoint(a.said as never, b.said as never), grid = gp ? [gp.pa[0] - gp.pb[0], gp.pa[1] - gp.pb[1]] : null
  const ends = (move: Placing | null, plan: InPlan | null): { proofs: FitProof[]; move: Placing | null } => ({ move, proofs: [...(plan?.proofs ?? []), ...(grid && Math.hypot(grid[0] - (move?.dx ?? 0), grid[1] - (move?.dy ?? 0)) <= FIT_M && !move?.turnDeg ? ['grid' as const] : []), ...(said && !move ? ['said' as const] : []), ...(floors?.sure && Math.abs(floors.dz - (move?.dz ?? 0)) <= FIT_M ? ['floors' as const] : [])] })
  const off = floors?.sure && Math.abs(floors.dz) > FIT_M ? floors.dz : 0
  const now = inPlan(a.marks, b.marks, dir)
  if (now.here) {
    // The pieces that both have say the height better than the names of the floors.
    const dz = now.here.dz !== null && Math.abs(now.here.dz) > FIT_M ? now.here.dz : Math.abs(off) > FLOOR_M && now.here.dz === null ? off : 0
    if (dz) { const move = tidy({ ...NONE, dz }); return { say: 'height', ...ends(move, now.here) } }
    const { proofs } = ends(null, now.here), high = now.here.dz !== null || proofs.includes('floors') || proofs.includes('said')
    // Floors that are all off by the same are not a proof of the height: it may be the finish of the floor, or an error. It is said.
    // The faces and the pieces are of the same walls: one proof, not two.
    const kinds = new Set(proofs.map((p) => (p === 'pieces' ? 'lines' : p)))
    return kinds.size >= 2 && high ? { say: 'fits', move: null, proofs, ...(off ? { floors: -off } : {}) } : { say: 'unknown', move: null, proofs, likely: true, ...(off ? { floors: -off } : {}) }
  }
  const map = byMap(a, b)
  // Turned: the four ways in which its walls would run as the others.
  const turns = ta && tb && ta.share > 0.3 && tb.share > 0.3, step = turns ? ((((ta.a - tb.a) % 90) + 135) % 90) - 45 : 0, turn = turns && Math.abs(step) > Math.max(ta.fine, tb.fine) ? step : 0
  let best: { p: Placing; plan: InPlan } | null = now.there && { p: { ...NONE, dx: now.there.dx, dy: now.there.dy }, plan: now.there }
  if (!best || turn) for (const t of [turn, turn + 90, turn - 90, turn + 180].filter((v) => v !== 0)) {
    const p: Placing = { ...NONE, turnDeg: t }, r = inPlan(a.marks, b.marks.map((m) => turnedMark(m, p)), dir), plan = r.here ?? r.there
    if (plan && (!best || plan.weight * (r.here ? 1.5 : 1) > best.plan.weight)) best = { p: { ...p, dx: plan.dx, dy: plan.dy }, plan }
  }
  // Lines are looked for a few metres around. Farther away, a building over the other by its middle and by its corners.
  if (!best && far > REACH_CM / 100) {
    const A = a.box, B = b.box, at = (p: number, q: number, f: FitFile['box']): number => (f![p] + f![q]) / 2, places = [[0, 3, 1, 4], [0, 0, 1, 1], [3, 3, 4, 4], [0, 0, 4, 4], [3, 3, 1, 1]].map(([p, q, u, v]) => [at(p, q, A) - at(p, q, B), at(u, v, A) - at(u, v, B)])
    for (const [dx, dy] of places) {
      const p: Placing = { ...NONE, dx, dy }, plan = inPlan(a.marks, b.marks.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy })), dir, true).there
      if (plan && (!best || plan.weight > best.plan.weight)) best = { p: { ...p, dx: dx + plan.dx, dy: dy + plan.dy }, plan }
    }
  }
  if (best) {
    const dz = best.plan.dz ?? (Math.abs(off) > FLOOR_M ? off : 0), move = tidy(central({ ...best.p, dz: Math.abs(dz) > FIT_M ? dz : 0 }, b)), e = ends(move, best.plan)
    return { say: far > APART_M ? 'apart' : best.p.turnDeg ? 'turned' : 'moved', ...e, ...(far > APART_M ? { far } : {}), ...(best.p.turnDeg ? { turn: -best.p.turnDeg } : {}), ...(best.plan.slack ? { slack: best.plan.slack } : {}) }
  }
  if (far > APART_M) return { say: 'apart', move: map && tidy(map), proofs: map ? ['said'] : [], far }
  // Its walls run another way, and nothing else says where it goes.
  if (turn) return { say: 'turned', move: null, proofs: [], turn: -turn }
  // Two floors of one building are often as far apart as two of another: with nothing drawn behind it, three are needed.
  const high = floors?.sure && floors.n >= 3 ? off : 0, up = gapOf(a, b, [2])
  if (Math.abs(high) > FLOOR_M || up > 3) { const e = ends(high ? tidy({ ...NONE, dz: high }) : null, null); return { say: 'height', ...e, ...(high ? {} : { far: up }) } }
  const drawn = (f: FitFile): boolean => f.marks.filter((m) => m.k === 'wall' || m.k === 'column').length >= 20, { proofs } = ends(null, null), within = [0, 1].every((k) => b.box![k] >= a.box![k] - 3 && b.box![k + 3] <= a.box![k + 3] + 3) || [0, 1].every((k) => a.box![k] >= b.box![k] - 3 && a.box![k + 3] <= b.box![k + 3] + 3)
  if (turns && !turn) proofs.push('turn')
  return { say: 'unknown', move: null, proofs, ...(proofs.length >= 2 && within && said !== false && !(drawn(a) && drawn(b)) ? { likely: true } : {}), ...(off && Math.abs(off) <= FLOOR_M ? { floors: -off } : {}) }
}
/** Two versions of one file, the second moved as a whole: what would take it back to where the first was. Null: it was not, or it cannot be told. */
export function strayOf(was: FitFile, now: FitFile): Placing | null {
  const f = fitOf(was, now); if (f.move?.turnDeg || f.say === 'fits' || f.say === 'units' || !was.box || !now.box) return f.move
  // All the sides of what is built moved the same: of pipes, that have no walls to compare, it is all there is, and it says more than their floors.
  const by = [0, 1, 2].map((k) => was.box![k] - now.box![k]), one = by.every((v, k) => Math.abs(was.box![k + 3] - now.box![k + 3] - v) <= FIT_M) && Math.hypot(...by) > FIT_M
  return one ? tidy({ ...NONE, dx: by[0], dy: by[1], dz: by[2] }) : f.move
}
/** Every side of what is built is as many times longer: it is the same thing, written with another unit. Null: it is not that. */
export function scaleOf(was: FitFile, now: FitFile): number | null {
  if (!was.box || !now.box) return null
  // The sides are kept in millimetres: of a building of one centimetre they say little, and there it is the unit that fits best.
  const side = (b: readonly number[]): number[] => [0, 1, 2].map((k) => b[k + 3] - b[k]), a = side(was.box), b = side(now.box), long = a.indexOf(Math.max(...a)), off = 0.0015, least = Math.min(a[long], b[long]); if (least < 0.005) return null
  const by = b[long] / a[long], near = [...UNITS, ...UNITS.map((u) => 1 / u)].find((u) => Math.abs(by / u - 1) <= 0.002 + off / least), n = near ?? by
  return Math.max(n, 1 / n) > 1.5 && b.every((v, k) => Math.abs(v - a[k] * n) <= Math.max(v, a[k] * n) * 0.01 + off * Math.max(1, n)) ? n : null
}
/** The long side is where the short one was: it is turned a quarter. Of a square nothing can be said, and which way is not known. */
export function quarterOf(was: FitFile, now: FitFile): boolean {
  if (!was.box || !now.box) return false
  const [p, q] = [was.box, now.box], side = (b: readonly number[], k: number): number => b[k + 3] - b[k]
  return Math.abs(side(p, 0) - side(p, 1)) > 4 * FIT_M && Math.abs(side(p, 0) - side(q, 1)) <= FIT_M && Math.abs(side(p, 1) - side(q, 0)) <= FIT_M && Math.abs(side(p, 2) - side(q, 2)) <= FIT_M
}
/** What undoes it. */
export const turnedBack = (p: Placing): Placing => ({ dx: -p.dx, dy: -p.dy, dz: -p.dz, turnDeg: -p.turnDeg, pivot: [p.pivot[0] + p.dx, p.pivot[1] + p.dy] })
/** One after the other, told as one. */
export function andThen(p: Placing, q: Placing): Placing { const [x, y] = placed(q, p.pivot[0] + p.dx, p.pivot[1] + p.dy); return tidy({ dx: x - p.pivot[0], dy: y - p.pivot[1], dz: p.dz + q.dz, turnDeg: p.turnDeg + q.turnDeg, pivot: p.pivot }) }
/** The same move told around the middle of the file, so that its numbers are the ones that are seen. */
function central(p: Placing, b: FitFile): Placing {
  if (!p.turnDeg || !b.box) return p
  const pivot: [number, number] = [Math.round((b.box[0] + b.box[3]) / 2), Math.round((b.box[1] + b.box[4]) / 2)], [x, y] = placed(p, pivot[0], pivot[1])
  return { ...p, pivot, dx: x - pivot[0], dy: y - pivot[1] }
}

/** In plan it agrees, and all its floors are this much higher (or lower): the finish of the floor, or an error. Nobody can tell from the files, so it is said and never proposed. */
export const offFloors = (f: Fit | null | undefined): number => (f?.say === 'unknown' && f.floors && f.proofs.some((p) => p === 'columns' || p === 'pieces' || p === 'lines') ? f.floors : 0)

// ── All of them ──────────────────────────────────────────────────────────────

export interface FitOne extends Fit { /** Index of the file it was looked at with; −1: it is the one the others are compared with. */ with: number }
/** Of several files, whatever the order they come in: the biggest group that fits together, and what happens to each of the others. */
export function fitAll(files: readonly FitFile[]): { of: number; each: FitOne[] } {
  const order = files.map((_, i) => i).sort((p, q) => Number(!!files[p].strayed) - Number(!!files[q].strayed) || Number(!!files[p].moved) - Number(!!files[q].moved) || Number(!!sizeOf(files[p])) - Number(!!sizeOf(files[q])) || files[q].marks.length - files[p].marks.length || files[q].elements - files[p].elements || JSON.stringify(files[p].box).localeCompare(JSON.stringify(files[q].box)))
  const each: FitOne[] = files.map(() => ({ say: 'unknown', move: null, proofs: [], with: -1 }))
  if (!files.length) return { of: -1, each }
  // Every two of them, the first of the order as the one that stays.
  const seen = new Map<string, Fit>(), look = (i: number, j: number): Fit => { const k = `${i}|${j}`; let f = seen.get(k); if (!f) { f = fitOf(files[i], files[j]); seen.set(k, f) } return f }, at = (i: number): number => order.indexOf(i)
  const groups: number[][] = []
  for (const i of order) {
    if (groups.some((g) => g.includes(i))) continue
    const g = [i]; for (let k = 0; k < g.length; k++) for (const j of order) if (!groups.flat().includes(j) && !g.includes(j)) { const f = at(g[k]) < at(j) ? look(g[k], j) : look(j, g[k]); if (f.say === 'fits') { each[j] = { ...f, with: g[k] }; g.push(j) } }
    groups.push(g)
  }
  // Of two groups as big, the one that the others contradict less.
  const pair = (i: number, j: number): Fit => (at(i) < at(j) ? look(i, j) : look(j, i)), odds = (g: number[]): number => order.filter((j) => !g.includes(j) && g.some((i) => !['unknown', 'fits'].includes(pair(i, j).say))).length
  const most = Math.max(...groups.map((g) => g.length)), main = groups.filter((g) => g.length === most).map((g) => ({ g, n: groups.length > 1 ? odds(g) + (g.every((i) => files[i].moved) ? files.length : 0) + (g.every((i) => files[i].strayed) ? 2 * files.length : 0) : 0 })).reduce((m, x) => (x.n < m.n ? x : m)).g, of = main[0], rank = (f: Fit): number => (f.say === 'units' ? 6 : f.move ? 5 + f.proofs.length / 10 : f.say === 'unknown' ? (f.likely ? 3 : 1) + f.proofs.length / 10 : 2)
  each[of] = { say: 'fits', move: null, proofs: [], with: -1 }
  // Not in the group: the word of the one that has most to say. A file that is out too may say it, and then never the other way round.
  // First the ones that nothing is against: of two that do not agree, the one out of place is the one that is alone.
  const against = (j: number): number => Number(order.some((i) => i !== j && main.includes(i) && look(i, j).say !== 'unknown')), told = [...main]
  for (const j of order.filter((x) => !main.includes(x)).sort((p, q) => against(p) - against(q))) { const by = told.map((i): FitOne => ({ ...look(i, j), with: i })).sort((p, q) => rank(q) - rank(p) || Number(main.includes(q.with)) - Number(main.includes(p.with)))[0]; each[j] = by.say === 'fits' && !main.includes(by.with) ? { ...each[by.with], with: each[by.with].with } : by; told.push(j) }
  return { of, each }
}
