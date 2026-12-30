// ─── Papers in the 3D (docs/PAPERS.md, "Into a scene") ───────────────────────
// Pure. Where each one is, in metres of the project, and which kind of thing it
// is there: a plan lies, a photo stands, and the rest are pins.

import { layPairs } from '../../evidence/place'
import { toModel } from '../../drawing/types'
import { valueOf, type Row } from '../../evidence/rows'
import type { Over, Proof } from '../../evidence/types'
import { shapeOf } from './face'
import type { SeatSaid } from './order'

export type P3 = [number, number, number]
export interface V { x: number; y: number; z: number }
export interface Seat extends SeatSaid { id: string }
/** The scene has y up and z to the south; the project, x to the east, y to the north and z up. `shift`: what the viewer moved the model. */
export const toScene = ([x, y, z]: P3, shift: V): V => ({ x: x + shift.x, y: z + shift.y, z: -y + shift.z })
export const toProject = (v: V, shift: V): P3 => [v.x - shift.x, -(v.z - shift.z), v.y - shift.y]

export function seatsOf(rows: readonly Row[]): Seat[] {
  return rows.flatMap((r) => { if (r.kind !== 'paperseat') return []; const v = valueOf(r as Row<'paperseat'>); return v?.paper && !v.gone && Array.isArray(v.at) && v.at.length === 3 && v.at.every(Number.isFinite) ? [{ id: r.id, paper: v.paper, at: v.at, d: v.d ?? '', as: v.as ?? 'pin', page: v.page ?? 1, wide: v.wide ?? 0, turn: v.turn ?? 0, sure: !!v.sure, over: v.over ?? '', gone: false }] : [] })
}
/** The four corners of a sheet, from its top left one and to the right, in metres of the project. */
export function cornersOf(s: Pick<Seat, 'at' | 'wide' | 'turn' | 'over'>, tall: number, over: readonly Over[]): P3[] {
  const o = s.over ? over.find((x) => x.id === s.over) : undefined, laid = o && !o.tilt ? layPairs(o.pairs)?.placement : undefined
  if (laid) return [[0, 0], [1, 0], [1, -tall], [0, -tall]].map(([x, y]) => { const m = toModel(laid, { x, y }); return [m.x, m.y, s.at[2]] })
  const a = (s.turn * Math.PI) / 180, w = s.wide / 2, h = (s.wide * tall) / 2
  return [[-w, h], [w, h], [w, -h], [-w, -h]].map(([x, y]) => [s.at[0] + x * Math.cos(a) - y * Math.sin(a), s.at[1] + x * Math.sin(a) + y * Math.cos(a), s.at[2]])
}
/** Its scale, when the paper says one and only one. */
export function scaleIn(text: string): number | null {
  const l = new Set([...text.matchAll(/(?:^|[^\d:/.,])1\s?[:/]\s?(\d{1,2}[.,]?000|\d{2,4})(?![\d:/])/g)].map((m) => Number(m[1].replace(/[.,]/g, ''))).filter((n) => n >= 10 && n <= 50_000 && (n % 5 === 0)))
  return l.size === 1 ? [...l][0] : null
}
/** What somebody would call a plan by its name, in the seven languages it can be written in. */
const PLAN = /(?:^|[^a-zà-ÿ])(plano|planta|pl[aà]nol|plan|floor|grundriss|lageplan|pianta|planimetria|alzado|secci[oó]n|section|coupe|fa[cç]ade)s?(?![a-zà-ÿ])/i
export function kindIn3d(p: Pick<Proof, 'id' | 'name' | 'kind'>, over: readonly Over[], note: boolean): SeatSaid['as'] {
  if (p.kind === 'photo' || p.kind === 'panorama') return 'photo'
  const s = shapeOf(p.name)
  return over.some((o) => o.proof === p.id) || s === 'plan' || (s === 'svg' || s === 'pdf' || s === 'picture') && !note && PLAN.test(p.name) ? 'sheet' : 'pin'
}
/** The floor something is on: the highest one that is not over it. */
export const floorAt = <F extends { y: number }>(levels: readonly F[], y: number): F | null => [...levels].sort((a, b) => b.y - a.y).find((l) => l.y <= y + 0.4) ?? null
