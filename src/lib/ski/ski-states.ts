// ─── ski-states ───────────────────────────────────────────────────────────────
// What each lift and piste of the MAP is doing, from an answer of the shape a resort
// status source gives (connectors/lift-status, the one the Grandvalira twin reads):
// { updatedAt, lifts: [{ id, osmRef?, name, status }], runs: [...] }.
//
// Two rules the map keeps:
//   • what nobody reported is UNKNOWN and is drawn as unknown: not as closed (the
//     twin's reader takes a word it does not know for "closed"; `readState` does not)
//   • an answer that stopped coming is unknown too, once it is older than STALE_MS
//
// `simulateSkiDay` answers in the same shape with a day in fast motion. It says
// `simulated: true` and the interface repeats the word for as long as it shows.
//
// PURE.

import { matchStatusToOsm, normaliseState, type LiftRunState, type StatusEntry } from '../layers/connectors/lift-status'

export type SkiState = LiftRunState | 'unknown'
export interface SkiThing { id: string; name?: string; ref?: string }
export interface SkiStates { lifts: ReadonlyMap<string, SkiState>; runs: ReadonlyMap<string, SkiState> }
export interface SkiAnswer {
  resortId: string; updatedAt: string; simulated?: boolean
  /** Time of day at the resort, minutes after midnight (the simulator's own clock). */
  minute?: number
  lifts: SkiEntry[]
  runs: SkiEntry[]
}
/** One lift or run of an answer; with a time of its own where the source keeps one. */
export type SkiEntry = Omit<StatusEntry, 'status'> & { status: string; updatedAt?: string }

/** Old enough that it says nothing about now. */
export const STALE_MS = 15 * 60_000

const SHUT = /^(clos|shut|tanca|cerrad|ferm|geschl|chius|encerrad|fechad|false$|0$|no$|off$)/
/** A source's word as a state; a word nobody knows is unknown. */
export function readState(raw: unknown): SkiState {
  if (raw === undefined || raw === null || raw === '') return 'unknown'
  const s = normaliseState(raw)
  return s === 'closed' && raw !== false && !SHUT.test(String(raw).trim().toLowerCase()) ? 'unknown' : s
}

/** Cabins and chairs move only when somebody said the lift is open. */
export const runs = (s: SkiState | undefined): boolean => s === 'open'

function match(entries: readonly SkiEntry[], things: readonly SkiThing[]): Map<string, SkiState> {
  const out = new Map<string, SkiState>(things.map((t) => [t.id, 'unknown']))
  const rest: StatusEntry[] = [], said = new Map<string, SkiState>()
  for (const e of entries) {
    if (out.has(e.id)) out.set(e.id, readState(e.status))
    else { said.set(e.id, readState(e.status)); rest.push({ ...e, status: 'closed' }) }
  }
  if (rest.length > 0) {
    for (const m of matchStatusToOsm(rest, things.map((t) => ({ id: t.id, properties: { name: t.name, ref: t.ref } })))) {
      const id = String(m.featureId)
      if (out.get(id) === 'unknown') out.set(id, said.get(m.entry.id) ?? 'unknown')
    }
  }
  // A run is mapped in pieces with one name: what is said of it is said of all of them.
  const known = new Map<string, SkiState>()
  for (const t of things) { const s = out.get(t.id)!, k = whole(t); if (s !== 'unknown' && !known.has(k)) known.set(k, s) }
  for (const t of things) if (out.get(t.id) === 'unknown') out.set(t.id, known.get(whole(t)) ?? 'unknown')
  return out
}
/** What pieces of one thing share: its name and number, or nothing but itself. */
const whole = (t: SkiThing): string => (t.name || t.ref ? `${t.ref ?? ''}|${t.name ?? ''}` : t.id)

/** The answer laid over the lifts and pistes of the map; null or too old = nothing is known. */
export function statesOf(answer: Pick<SkiAnswer, 'updatedAt' | 'lifts' | 'runs'> | null, lifts: readonly SkiThing[], pistes: readonly SkiThing[], now: number): SkiStates {
  const age = answer ? now - Date.parse(answer.updatedAt) : Infinity
  const fresh = (list: readonly SkiEntry[]): SkiEntry[] => list.filter((e) => !e.updatedAt || now - Date.parse(e.updatedAt) <= STALE_MS)
  const ok = answer && age <= STALE_MS
  return { lifts: match(ok ? fresh(answer.lifts) : [], lifts), runs: match(ok ? fresh(answer.runs) : [], pistes) }
}

export function sameStates(a: SkiStates | null, b: SkiStates | null): boolean {
  if (!a || !b) return a === b
  const same = (x: ReadonlyMap<string, SkiState>, y: ReadonlyMap<string, SkiState>): boolean => {
    if (x.size !== y.size) return false
    for (const [k, v] of x) if (y.get(k) !== v) return false
    return true
  }
  return same(a.lifts, b.lifts) && same(a.runs, b.runs)
}

export function countStates(m: ReadonlyMap<string, SkiState>): { open: number; shut: number; unknown: number } {
  const n = { open: 0, shut: 0, unknown: 0 }
  for (const s of m.values()) n[s === 'open' ? 'open' : s === 'unknown' ? 'unknown' : 'shut']++
  return n
}

// ── A day in fast motion ─────────────────────────────────────────────────────

/** Seconds a simulated day takes, and the hours it covers. */
export const SIM_DAY_S = 24
const DAY_FROM = 8 * 60, DAY_TO = 17 * 60 + 30
/** When the wind stops the lifts that stand in it. */
export const WIND_FROM = 12 * 60 + 15, WIND_TO = 13 * 60 + 45

const share = (id: string, salt = 0): number => {
  let h = 2166136261 ^ salt
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12
  return (h >>> 0) / 4294967296
}

export const dayMinute = (nowMs: number): number => DAY_FROM + (((nowMs / 1000) % SIM_DAY_S) / SIM_DAY_S) * (DAY_TO - DAY_FROM)

export interface SimLift extends SkiThing { lengthM: number }

export function simulateSkiDay(lifts: readonly SimLift[], pistes: readonly SkiThing[], nowMs: number): SkiAnswer {
  const m = dayMinute(nowMs)
  const at = [...lifts].sort((a, b) => b.lengthM - a.lengthM)
  // The long lifts reach the windy tops: they are the ones that stop.
  const windy = new Set(at.slice(0, Math.max(1, Math.round(at.length * 0.45))).map((l) => l.id))
  const liftState = (l: SimLift): string | null => {
    // One in twelve has nobody reporting, the way it goes. Never one of the big ones.
    if (!windy.has(l.id) && share(l.id, 1) < 0.16) return null
    const opens = 8 * 60 + 35 + share(l.id, 2) * 50, shuts = 16 * 60 + 25 + share(l.id, 3) * 30
    if (m < opens) return 'scheduled'
    if (m >= shuts) return 'closed'
    const late = share(l.id, 4) * 12
    return windy.has(l.id) && m >= WIND_FROM + late && m < WIND_TO + late ? 'hold' : 'open'
  }
  const runState = (p: SkiThing): string | null => {
    const id = whole(p)
    if (!p.name && !p.ref) return share(p.id, 5) < 0.35 ? null : m >= 9 * 60 && m < 16 * 60 + 50 ? 'open' : 'closed'
    if (share(id, 6) < 0.10) return null
    if (share(id, 7) < 0.18) return 'closed'
    return m >= 8 * 60 + 55 + share(id, 8) * 35 && m < 16 * 60 + 40 + share(id, 9) * 20 ? 'open' : 'closed'
  }
  const updatedAt = new Date(nowMs).toISOString()
  const entries = <T extends SkiThing>(list: readonly T[], state: (x: T) => string | null) =>
    list.flatMap((x) => { const status = state(x); return status === null ? [] : [{ id: x.id, osmRef: x.ref, name: x.name ?? x.ref ?? x.id, status, updatedAt }] })
  return { resortId: 'simulated', updatedAt, simulated: true, minute: Math.floor(m), lifts: entries(lifts, liftState), runs: entries(pistes, runState) }
}

// ── The simulator on whatever ski area the map shows ─────────────────────────

let here: { lifts: readonly SimLift[]; pistes: readonly SkiThing[] } = { lifts: [], pistes: [] }
export function setSimulatedSkiArea(lifts: readonly SimLift[], pistes: readonly SkiThing[]): void { here = { lifts, pistes } }
/** `sim:ski-day`: the twin's device source for it. */
export const simulateSkiDayHere = (nowMs: number): SkiAnswer => simulateSkiDay(here.lifts, here.pistes, nowMs)
