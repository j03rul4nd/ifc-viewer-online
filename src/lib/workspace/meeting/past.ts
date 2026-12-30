// When the meetings were, the one that is going on, and how somebody likes to go
// through them. In this browser: losing it only makes the next one count from the
// last working day.

import { readDecided, type Decided } from './decided'
import { SAME_MS, type By } from './meeting'

const KEY = 'ifc:workspace-meetings:v1', MOST = 5
interface Kept { by?: By; /** The ends of the last ones, by project; '' is the one of everything. */ past?: Record<string, string[]> }
function read(): Kept { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? v : {} } catch { return {} } }
const keep = (k: Kept): boolean => { try { localStorage.setItem(KEY, JSON.stringify(k)); return true } catch { return false } }

export function pastOf(scope: string): string[] { const p = read().past, l = p && Object.prototype.hasOwnProperty.call(p, scope) ? p[scope] : []; return Array.isArray(l) ? l.filter((x) => typeof x === 'string' && !Number.isNaN(Date.parse(x)) && Date.parse(x) <= Date.now()) : [] }
/** Several in one morning do not push out the one of yesterday. False: it could not be written, and it is said. */
export function endMeeting(scope: string, at = new Date().toISOString()): boolean { const k = read(); return keep({ ...k, past: { ...k.past, [scope]: [...pastOf(scope).filter((x) => Date.parse(at) - Date.parse(x) >= SAME_MS), at].slice(-MOST) } }) }
export const likedBy = (): By => (read().by === 'projects' ? 'projects' : 'people')
export const likeBy = (by: By): void => { keep({ ...read(), by }) }

// ── The one that is going on ──────────────────────────────────────────────────

/** Of this browser and not of a tab: closed by mistake and opened again, it is the same meeting. */
export const GOING_KEY = 'ifc:workspace-meeting-going:v1'
/** Where it was before: of a tab, and without what was decided. */
const OLD = 'ifc:workspace-meeting-now'
export interface Going { start: number; /** The last time somebody touched it. */ last: number; /** Whose turn it is; '' at the beginning. */ at: string; decided: Decided[] }
/** What was decided in one that nobody closed waits this long for the next one. */
const WAITS_MS = 14 * 86_400_000

const readGoing = (v: unknown, now: number): Going | null => {
  const g = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}, last = typeof g.last === 'number' ? g.last : g.start
  return typeof g.start === 'number' && typeof last === 'number' && g.start <= now && last <= now && now - last < WAITS_MS ? { start: g.start, last, at: typeof g.at === 'string' ? g.at : '', decided: readDecided(g.decided) } : null
}
const goings = (): Record<string, unknown> => { try { const v = JSON.parse(localStorage.getItem(GOING_KEY) ?? '{}') as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {} } catch { return {} } }
/** As it was left, however long ago. */
export function goingOn(scope: string, now = Date.now()): Going | null {
  const all = goings(), here = Object.prototype.hasOwnProperty.call(all, scope) ? readGoing(all[scope], now) : null
  if (here) return here
  try { const v = JSON.parse(sessionStorage.getItem(OLD) ?? 'null') as { scope?: unknown } | null; return v && v.scope === scope ? readGoing(v, now) : null } catch { return null }
}
/** Null: it ended. False: it could not be written, and a reload begins again. */
export function keepGoing(scope: string, g: Going | null, now = Date.now()): boolean {
  try {
    sessionStorage.removeItem(OLD)
    const all = Object.fromEntries(Object.entries(goings()).filter(([k, v]) => k !== scope && readGoing(v, now)))
    localStorage.setItem(GOING_KEY, JSON.stringify(g ? { ...all, [scope]: g } : all)); return true
  } catch { return false }
}
export const isStale = (g: { start: number; last?: number }, now = Date.now()): boolean => now - (g.last ?? g.start) >= SAME_MS
export const begun = (now = Date.now()): Going => ({ start: now, last: now, at: '', decided: [] })
/** For whoever opens the page: the same one, or another with its clock at zero that still has what was decided in the one nobody closed. */
export function takeUp(scope: string, now = Date.now()): Going {
  const g = goingOn(scope, now)
  return !g ? begun(now) : isStale(g, now) ? { ...begun(now), decided: g.decided } : g
}
