// ─── What joins the levels: stairs, escalators, lifts, ramps and ways in ─────
// Pure. A thing with its code, where it stops on each level, and whether it
// works. The file only proposes it: which levels it joins is said by a person.
// Photos hang from it with the link of always.

import type { LevelFloor, Levels } from './levels'
import type { Plan } from './plan'
import type { Row, Telling } from './rows'
import { valueOf } from './rows'
import type { PlanPoint } from './types'

export type ConnectorType = 'stair' | 'escalator' | 'lift' | 'ramp' | 'access'
export const CONNECTOR_TYPES: readonly ConnectorType[] = ['stair', 'escalator', 'lift', 'ramp', 'access']
export interface Stop { level: string; x: number; y: number }
export interface Connector {
  code: string; type: ConnectorType
  /** One for each level. */
  stops: Stop[]
  runs: 'up' | 'down' | 'both' | null
  /** Out of service. Null: it works. */
  out: { since: string; why: string } | null
  /** With `out: null`: the day it worked again, that may be before the one when it is said. */
  back?: string
  off?: true
  /** The element it came from. */
  from?: { stream: string; g: string }
}
/** One time that it did not work. `until`: the day it worked again; null while it does not. */
export interface Outage { since: string; until: string | null; why: string }
export interface Joined extends Connector { /** Every time, the oldest first: the report of a past night says what was true that night. */ outages: Outage[]; id: string; /** Its stops, on the levels that are there now. From the lowest to the highest. */ at: Array<Stop & { floor: LevelFloor }>; /** When it was said to be out of service, and by whom. */ told: { at: string; by: string } | null }

/** How far from a stop somebody may be when they say "at the escalator". */
export const AT_STOP_M = 5
/** May it be said that a place `d` metres from a stair is next to it? Only when a person put it there, or when it still is after its whole margin. */
export const isBeside = (d: number, where: { how: string; margin: number | null }): boolean => where.how === 'by-hand' || where.how === 'at-connector' || (where.margin !== null && d + where.margin <= AT_STOP_M)
export const connectorId = (stream: string, g: string): string => `cn${stream}:${g}`
export const newConnector = (id: string, c: Pick<Connector, 'code' | 'type' | 'stops'> & Partial<Connector>): Telling<'connector'> => ({ id, kind: 'connector', set: { runs: null, out: null, ...c } })

/** What was said, read in its order. The same one said again is that one corrected. */
export function outagesOf(said: ReadonlyArray<{ at: string; undone?: string; set: Partial<Connector> }>): Outage[] {
  const out: Outage[] = [], day = (iso: string): string => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10) }
  let now: Outage | null = null
  for (const l of said) {
    if (l.undone || l.set.out === undefined) continue
    const last = now ?? (l.set.out === null && l.set.back ? out[out.length - 1] : undefined)
    if (l.set.out) { if (now) Object.assign(now, l.set.out); else out.push(now = { since: l.set.out.since, why: l.set.out.why, until: null }) }
    else if (last) { const back = l.set.back ?? day(l.at); last.until = back < last.since.slice(0, 10) ? last.since.slice(0, 10) : back; now = null }
  }
  return out
}

export function connectorsOf(rows: readonly Row[], levels: Pick<Levels, 'floors'>): Joined[] {
  const { floors } = levels, order = new Map(floors.map((f, i) => [f.key, i])), out: Joined[] = []
  for (const r of rows) {
    if (r.kind !== 'connector') continue
    const v = valueOf(r as Row<'connector'>); if (!v || v.off || !v.type || !Array.isArray(v.stops)) continue
    const at: Joined['at'] = []
    for (const s of v.stops) { const floor = floors.find((f) => f.ids.includes(s.level)); if (floor && !at.some((x) => x.floor.key === floor.key)) at.push({ ...s, floor }) }
    at.sort((a, b) => order.get(a.floor.key)! - order.get(b.floor.key)!)
    const told = v.out ? (r as Row<'connector'>).said.filter((l) => !l.undone && l.set.out).slice(-1)[0] : undefined
    out.push({ code: '', runs: null, out: null, ...v, type: v.type, stops: v.stops, id: r.id, at, outages: outagesOf((r as Row<'connector'>).said), told: told ? { at: told.at, by: told.by } : null })
  }
  return out.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }) || (a.id < b.id ? -1 : 1))
}

const TYPES: Array<[RegExp, ConnectorType]> = [[/^IFCSTAIR$/, 'stair'], [/^IFCRAMP$/, 'ramp']]
const typeOf = (c: string, n: string): ConnectorType | null => {
  const plain = n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (/^IFCTRANSPORTELEMENT/i.test(c)) return /ascensor|elevator|\blift|aufzug|ascenseur|elevador/.test(plain) ? 'lift' : /escalator|mecanica|rolltreppe|escalier (mecanique|roulant)|scala mobile|escada rolante/.test(plain) ? 'escalator' : null
  return TYPES.find(([re]) => re.test(c.toUpperCase()))?.[1] ?? null
}
/** Found in the plans, and nobody has said anything of it yet. `type` null: it is one of these, and the file does not say which. */
export interface Found { id: string; code: string; type: ConnectorType | null; stream: string; g: string; at: Stop[] }

/** `plans`: of each level, the plan of each discipline. */
export function foundIn(plans: ReadonlyArray<{ level: string; stream: string; plan: Plan }>, rows: readonly Row[]): Found[] {
  // Also the ones that somebody took off: they are not proposed again.
  const said = new Set(rows.filter((r) => r.kind === 'connector' && valueOf(r as Row)).map((r) => r.id)), out = new Map<string, Found>()
  for (const { level, stream, plan } of plans) {
    const boxes = new Map<number, [number, number, number, number]>()
    plan.elements.forEach((e, i) => { if (e.g && (typeOf(e.c, e.n) || /^IFCTRANSPORTELEMENT/i.test(e.c))) boxes.set(i, [Infinity, Infinity, -Infinity, -Infinity]) })
    if (!boxes.size) continue
    for (let k = 0; k < plan.of.length; k++) { const b = boxes.get(plan.of[k]); if (b) for (const j of [0, 2]) { const x = plan.origin[0] + plan.lines[k * 4 + j], y = plan.origin[1] + plan.lines[k * 4 + j + 1]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y) } }
    for (const [i, b] of boxes) {
      if (!Number.isFinite(b[0])) continue
      const e = plan.elements[i], id = connectorId(stream, e.g); if (said.has(id)) continue
      const f = out.get(id) ?? { id, code: e.n, type: typeOf(e.c, e.n), stream, g: e.g, at: [] }
      f.at.push({ level, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }); out.set(id, f)
    }
  }
  return [...out.values()]
}

/** The nearest one with a stop on this level. */
export function nearest(list: readonly Joined[], floor: string, p: PlanPoint, within = Infinity): Joined | null {
  let best: Joined | null = null, most = within
  for (const c of list) for (const s of c.at) if (s.floor.key === floor) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d <= most) { most = d; best = c } }
  return best
}
