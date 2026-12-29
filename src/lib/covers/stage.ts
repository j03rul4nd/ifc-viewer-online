// ─── What is on the set, before any camera ────────────────────────────────────
// The models of a picture, each one where it goes, and one list of elements for
// all of them. What does not change between two pictures of the same models is
// worked out once: the second element of a file is a matter of milliseconds.

import { extremes, grow, planOf, subjectOf, type Box, type Item, type Plan, type Subject, type V3 } from './camera'
import { byClass, grade, ink, isPlain } from './grade'
import { CORE, GROUND, SERVICE, SPACE, type Model } from './read'
import type { Studio } from './studio'

/** Where somebody put a model: metres, z up, counter-clockwise around the pivot and then moved. The same words as lib/evidence/fit. */
export interface Placing { dx: number; dy: number; dz: number; turnDeg: number; pivot: readonly [number, number] }
export interface Placed { model: Model; move: V3; turn: number }
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
/** Each model is written around its own origin, and turned around it. */
export function standOf(model: Model, p: Placing | undefined, origin: V3): Placed {
  let [x, y, z] = model.origin; const t = ((p?.turnDeg ?? 0) * Math.PI) / 180
  if (p) { const u = x - p.pivot[0], v = -z - p.pivot[1], c = Math.cos(t), s = Math.sin(t); x = p.pivot[0] + u * c - v * s + p.dx; z = -(p.pivot[1] + u * s + v * c + p.dy); y += p.dz }
  return { model, move: [x - origin[0], y - origin[1], z - origin[2]], turn: t }
}
function boxesOf({ model: m, move, turn }: Placed): Box[] {
  const c = Math.cos(turn), s = Math.sin(turn)
  return Array.from({ length: m.flags.length }, (_, e) => {
    const [a, b, d, x, y, z] = m.boxes.subarray(e * 6, e * 6 + 6)
    if (!turn) return { min: add([a, b, d], move), max: add([x, y, z], move) }
    const out: Box = { min: [Infinity, b + move[1], Infinity], max: [-Infinity, y + move[1], -Infinity] }
    for (const [p, q] of [[a, d], [a, z], [x, d], [x, z]]) { const u = p * c + q * s + move[0], v = q * c - p * s + move[2]; grow(out, { min: [u, out.min[1], v], max: [u, out.max[1], v] }) }
    return out
  })
}

export interface Stage {
  placed: Placed[]; base: number[]; items: Item[]; flags: number[]; of: Array<[number, number]>
  subject: Subject
  /** The corners that stick out of what is framed, and its plan. */
  rim: Float64Array; plan: Plan
  /** The same, of the building without its garden and its street. */
  trunk?: Float64Array
  classes: string[][]
  plain: boolean[]
  colours: Array<Array<Array<readonly [number, number, number, number]>> | undefined>
}
let last: { sign: unknown[]; stage: Stage } | null = null
/** With `extra`, a model that is only of this picture: the pins. */
export function stageOf(placed: Placed[], extra = false): Stage {
  const sign = placed.flatMap((p) => [p.model, ...p.move, p.turn])
  if (last && !extra && last.sign.length === sign.length && last.sign.every((x, i) => x === sign[i])) return last.stage
  const base: number[] = [], items: Item[] = [], flags: number[] = [], of: Array<[number, number]> = []
  // Air has no surface: a room is not part of what is framed.
  placed.forEach((p, k) => { base.push(items.length); boxesOf(p).forEach((box, e) => { const f = p.model.flags[e]; items.push({ box, area: f & SPACE ? NaN : p.model.areas[e], ground: (f & GROUND) !== 0, service: (f & SERVICE) !== 0, core: (f & CORE) !== 0 }); flags.push(f); of.push([k, e]) }) })
  const subject = subjectOf(items), rim = rimOf(placed, base, new Set(subject.keep))
  const plain = placed.map(({ model: m }) => { const w = new Float32Array(m.partElement.length); m.partElement.forEach((e, i) => { w[i] = m.flags[e] & SPACE ? 0 : m.areas[e] }); return isPlain(m.partColor, w) })
  const stage: Stage = { placed, base, items, flags, of, subject, rim, plan: planOf(rim), classes: placed.map((p) => p.model.classes.split('\n')), plain, colours: [] }
  if (!extra) last = { sign, stage }
  return stage
}
/** The models go with the worker's memory: nothing of them stays here. */
export const forget = (): void => { last = null }

/** The corners that stick out of these elements. Their own, and not the ones of their boxes: a beam that goes across has a box as big as the building. */
export function rimOf(placed: readonly Placed[], base: readonly number[], keep: ReadonlySet<number>): Float64Array {
  const step = keep.size < 50 ? 1 : Math.max(1, Math.floor(placed.reduce((n, p) => n + p.model.part.length, 0) / 120_000))
  return extremes((take) => placed.forEach(({ model: m, move, turn }, k) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = m.positions, mine = Uint8Array.from(m.partElement, (e) => (keep.has(base[k] + e) ? 1 : 0))
    for (let v = 0; v < m.part.length; v += step) if (mine[m.part[v]]) { const x = at[v * 3], z = at[v * 3 + 2]; take((turn ? x * c + z * s : x) + move[0], at[v * 3 + 1] + move[1], (turn ? z * c - x * s : z) + move[2]) }
  }))
}

/** Colours: of the file, or by class when it has none. Each one worked out once, that a picture is painted ten times before it is taken. */
export function coloursOf(g: Stage, services: boolean): Parameters<Studio['paint']>[1] {
  const kept = (g.colours[services ? 1 : 0] ??= g.placed.map(() => [])), of = (k: number, e: number, c: readonly [number, number, number, number]): readonly [number, number, number, number] => {
    if (!g.plain[k] && !(services && Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 0.1)) return services ? ink(grade(c)) : grade(c)
    const cls = g.classes[k][e], [r, b, d] = byClass(cls); return [r, b, d, /^IFC(WINDOW|CURTAINWALL)/.test(cls) ? Math.min(c[3], 0.5) : c[3]]
  }
  return (k, e, c, i) => (kept[k][i] ??= of(k, e, c))
}

// ── Who is who ────────────────────────────────────────────────────────────────

interface Names { at: Map<string, number>; wholes: Map<string, number[]>; bare: Set<string>; light: Set<string> }
const names = new WeakMap<Model, Names>()
function namesOf(m: Model): Names {
  let n = names.get(m)
  if (!n) {
    n = { at: new Map(m.guids.split('\n').map((g, e) => [g, e] as const)), wholes: new Map(), bare: new Set(m.bare ? m.bare.split('\n') : []), light: new Set(m.light ? m.light.split('\n') : []) }
    if (m.wholes) m.wholes.split('\n').forEach((l, e) => { if (l) for (const g of l.split('>')) { const x = n!.wholes.get(g); if (x) x.push(e); else n!.wholes.set(g, [e]) } })
    names.set(m, n)
  }
  return n
}
/** The elements that are drawn for a GlobalId: itself, its parts when it is made of others, or all of a floor. */
export function drawnFor(m: Model, guid: string): number[] {
  if (!guid) return []
  const n = namesOf(m), e = n.at.get(guid); if (e !== undefined) return [e]
  const parts = n.wholes.get(guid); if (parts) return parts
  const s = m.storeys.findIndex((x) => x.guid === guid); return s < 0 ? [] : Array.from(m.storey.keys()).filter((i) => m.storey[i] === s && !(m.flags[i] & SPACE))
}
/** Of these, the ones that were left out of this model for being small in a heavy file. */
export const leftOut = (m: Model, guids: readonly string[]): string[] => { const { light, at } = namesOf(m); return light.size ? [...new Set(guids)].filter((g) => light.has(g) && !at.has(g)) : [] }
/** Why there is nothing to see of it. `gone`: this file does not have it. */
export function whyNot(models: readonly Model[], guids: readonly string[]): 'no-shape' | 'heavy' | 'gone' {
  for (const why of ['light', 'bare'] as const) if (models.some((m) => { const s = namesOf(m)[why]; return guids.some((g) => s.has(g)) })) return why === 'light' ? 'heavy' : 'no-shape'
  return 'gone'
}
