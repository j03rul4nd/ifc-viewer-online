// ─── Visits: the photos, in the order they were taken ────────────────────────
// Pure and always the same for the same photos. A visit has no gap of an hour and
// a half, and is in one place. One that goes past midnight is one: it has the day
// it began. Dropping more photos later adds
// visits or joins two; what somebody named follows its photos.

import { hasHour, seconds } from './facts'

export const GAP_S = 90 * 60, APART_M = 300

export interface Shot { id: string; /** On the clock of its camera; only the day when that is all there is. */ at: string | null; place?: { lat: number; lon: number; errorM: number | null } | null }
export interface Visit {
  /** Of its first photo: the same while that one is in it. */
  id: string
  day: string
  /** Null when all that is known is the day. */
  from: string | null
  to: string | null
  /** From the first to the last. */
  ids: string[]
}
/** What somebody said of a visit. It goes with a photo and not with the visit, which has no life of its own. */
export interface VisitNote { photo: string; name?: string; at: string; by: string }

const RAD = Math.PI / 180
export function metresApart(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const x = (((b.lon - a.lon + 540) % 360) - 180) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD), y = (b.lat - a.lat) * RAD
  return Math.hypot(x, y) * 6371008.8
}

/** `tray`: the ones without a date, in the order they came. */
export function visitsOf(shots: readonly Shot[]): { visits: Visit[]; tray: string[] } {
  type Open = { v: Visit; last: number; place: { lat: number; lon: number; errorM: number | null } | null }
  const tray = shots.filter((s) => !s.at).map((s) => s.id), open: Open[] = [], days = new Map<string, Visit>()
  const dated = shots.filter((s): s is Shot & { at: string } => !!s.at)
  const timed = dated.filter((s) => hasHour(s.at)).map((s) => ({ s, t: seconds(s.at) })).sort((a, b) => a.t - b.t || (a.s.id < b.s.id ? -1 : 1))
  for (const { s, t } of timed) {
    const day = s.at.slice(0, 10), place = s.place ?? null
    // What the device itself says it may be off does not make it another place.
    const away = (o: Open): number => (place && o.place ? Math.max(0, metresApart(place, o.place) - (place.errorM ?? 0) - (o.place.errorM ?? 0)) : 0)
    const mine = open.filter((o) => t - o.last <= GAP_S && away(o) <= APART_M).sort((a, b) => away(a) - away(b) || b.last - a.last)[0]
    if (!mine) { open.push({ v: { id: s.id, day, from: s.at, to: s.at, ids: [s.id] }, last: t, place }); continue }
    mine.v.ids.push(s.id); mine.v.to = s.at; mine.last = t
    if (place) mine.place = place
  }
  // Only the day: together and apart from the visits of that day, because nobody knows at what time they were.
  for (const s of dated.filter((x) => !hasHour(x.at)).sort((a, b) => (a.at + a.id < b.at + b.id ? -1 : 1))) {
    const v = days.get(s.at)
    if (v) v.ids.push(s.id); else days.set(s.at, { id: s.id, day: s.at, from: null, to: null, ids: [s.id] })
  }
  const visits = [...open.map((o) => o.v), ...days.values()].sort((a, b) => (a.from ?? `${a.day}T99`) < (b.from ?? `${b.day}T99`) ? -1 : 1)
  return { visits, tray }
}

/** The names of a visit: two that became one keep both. */
export const namesOf = (v: Pick<Visit, 'ids'>, notes: readonly VisitNote[]): string[] => { const mine = new Set(v.ids); return [...new Set(notes.filter((n) => mine.has(n.photo) && n.name).map((n) => n.name!))] }
