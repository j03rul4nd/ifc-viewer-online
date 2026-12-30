// ─── What is kept of what somebody brings ────────────────────────────────────
// Maps go on in the map of the project (`own`) and data too (`land`): the doors
// of before and the list of here are the same things. What those records have no
// room for goes beside, in a row; and a drawing on the ground is a row whole.
// One is taken away by saying it, so that it can be taken back.

import { dayIn } from '../revisions'
import { layPairs, type Laid, type Pair } from '../place'
import { valueOf, type Row } from '../rows'
import type { Frame } from '../frame'
import type { PlanPoint } from '../types'
import type { World } from '../world'
import type { Corners } from './seat'
import type { Limits } from '../weather/days'

/** What is taken from each side, in parts of the drawing: left, top, right, bottom. */
export type Cut = [number, number, number, number]
/** The same point on the drawing, in widths of it from its top left corner with y up, and in the world. */
export interface Pin { from: PlanPoint; to: World }
export interface BroughtSaid {
  of: 'drawing' | 'map' | 'land' | /** Where the project is, when no model says it. */ 'place' | /** What somebody does not want to go over. */ 'weather'
  name: string; on: boolean; opacity: number
  /** Of a drawing: its file, its page, and what puts it in its place: its corners, or what somebody pressed. */
  proof: string; page: number; corners: Corners | null; pins: Pin[]
  /** The system its numbers were read in, and whether its file says it. */
  system: string; guessed: boolean
  cut: Cut | null
  /** The highest is on top. */ up: number
  /** A map that is drawn over the ground, and is not the ground. */ over: boolean
  day: string; /** 'name': nobody said it, it was read in the name of its file. */ dayBy: 'name' | ''; source: string; licence: string
  at: World; gone: boolean
  limits: Limits
}
export interface Drawing { id: string; name: string; proof: string; page: number; on: boolean; opacity: number; corners: Corners | null; pins: Pin[]; system: string; guessed: boolean; cut: Cut | null; up: number; day: string; dayBy: 'name' | ''; source: string; licence: string; /** When and who. */ when: string; by: string }

export const WEATHER_ID = 'brought:the-weather'
export const broughtId = (id: string): string => `brought:${id}`
const PLACE = 'the-place'
export const PLACE_ID = broughtId(PLACE)
type Said = Partial<BroughtSaid>
const saidOf = (rows: readonly Row[]): Array<{ id: string; v: Said; row: Row<'brought'> }> => rows.flatMap((r) => { if (r.kind !== 'brought' || !r.id.startsWith('brought:')) return []; const v = valueOf(r as Row<'brought'>); return v ? [{ id: r.id.slice(8), v, row: r as Row<'brought'> }] : [] })
const isWorld = (w: unknown): w is World => { const o = w as World | null; return !!o && Number.isFinite(o.lat) && Number.isFinite(o.lon) }

/** The drawings that are here, the lowest first. */
export function drawingsOf(rows: readonly Row[]): Drawing[] {
  return saidOf(rows).flatMap(({ id, v, row }): Drawing[] => {
    if (v.of !== 'drawing' || v.gone || typeof v.proof !== 'string' || !v.proof) return []
    const corners = Array.isArray(v.corners) && v.corners.length === 4 && v.corners.every(isWorld) ? v.corners : null, pins = Array.isArray(v.pins) ? v.pins.filter((p) => p && isWorld(p.to) && Number.isFinite(p.from?.x) && Number.isFinite(p.from?.y)) : []
    if (!corners && pins.length < 2) return []
    const first = row.said[0]
    const named = dayIn(v.name ?? '')
    return [{ id, name: v.name ?? '', proof: v.proof, page: v.page ?? 1, on: v.on !== false, opacity: v.opacity ?? 1, corners, pins, system: v.system ?? '', guessed: !!v.guessed, cut: v.cut ?? null, up: v.up ?? 0, day: v.day ?? named ?? '', dayBy: v.dayBy === 'name' || (v.day === undefined && named) ? 'name' : '', source: v.source ?? '', licence: v.licence ?? '', when: first?.at ?? '', by: first?.by ?? '' }]
  }).sort((a, b) => a.up - b.up || (a.when < b.when ? -1 : 1))
}
/** What is said beside a map or some data, by its id. */
export const besideOf = (rows: readonly Row[]): ReadonlyMap<string, Said> => new Map(saidOf(rows).filter((x) => x.v.of === 'map' || x.v.of === 'land').map((x) => [x.id, x.v]))
export const placeSaid = (rows: readonly Row[]): World | null => { const p = saidOf(rows).find((x) => x.id === PLACE)?.v; return p && !p.gone && isWorld(p.at) ? p.at : null }

/** The points as they fall on a plan. Null: one of them is out of where its map is good. */
export function pairsOn(pins: readonly Pin[], frame: Pick<Frame, 'toPlan'>): Pair[] | null { const l = pins.map((p) => ({ from: p.from, to: frame.toPlan(p.to.lat, p.to.lon) })); return l.every((p): p is Pair => !!p.to) ? l as Pair[] : null }
export const laidOn = (pins: readonly Pin[], frame: Pick<Frame, 'toPlan'>): Laid | null => { const p = pairsOn(pins, frame); return p && layPairs(p) }
/** Never so much that nothing is left. */
export const cutTo = (c: Cut, side: 0 | 1 | 2 | 3, n: number): Cut => { const out = [...c] as Cut; out[side] = Math.max(0, Math.min(0.95 - c[(side + 2) % 4], n)); return out }
export const NO_CUT: Cut = [0, 0, 0, 0]
