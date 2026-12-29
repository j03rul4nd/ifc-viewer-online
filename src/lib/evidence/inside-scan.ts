// ─── The photos of a scan, on the plan where the scan is laid ────────────────
// The scanner says where its camera was in the metres of the scan, and the scan
// is laid on a floor: with the two, each photo goes to its place by itself. It
// is as good as the scan is laid, and what somebody put by hand is not moved.

import type { InsidePhoto } from './e57-photos'
import { layPairs } from './place'
import type { Reading } from './meta'
import { saidOf } from './facts'
import type { ScanFacts } from './scan-cut'
import type { Over, PlanPoint, Proof } from './types'

/** Metres that it may be off when the walls of the scan found their place, and when nobody measured how far off it was laid. */
const FOUND_M = 0.1, NOBODY_M = 0.3
/** A tripod under the slab by this is the scan of a floor that is not level. */
const UNDER_M = 0.3
export interface Seat { at: PlanPoint; /** Clockwise from the top of the plan. Null: it looks up or down, or it is a whole turn. */ look: number | null; margin: number; degrees: number }

/** Which of the floors of the scan a photo is of: the last one under its camera. Null: it does not say its height, or it is under all of them. */
export function pageOf(p: Pick<InsidePhoto, 'at'>, floors: readonly number[]): number | null {
  if (!p.at) return null
  let best: number | null = null
  floors.forEach((z, i) => { if (z <= p.at![2] + UNDER_M && (best === null || z > floors[best])) best = i })
  return best === null ? null : best + 1
}

/** Null: neither of the two says enough. */
export function seatOf(p: Pick<InsidePhoto, 'at' | 'look' | 'kind'>, facts: Pick<ScanFacts, 'wide' | 'x0' | 'y1'>, o: Pick<Over, 'pairs' | 'fit' | 'tilt' | 'loose'>): Seat | null {
  const laid = o.tilt || o.loose ? null : layPairs(o.pairs), l = laid?.placement; if (!p.at || !laid || !l || !(facts.wide > 0)) return null
  const c = Math.cos(l.rotation), s = Math.sin(l.rotation), u = (p.at[0] - facts.x0) / facts.wide * l.scale, v = (p.at[1] - facts.y1) / facts.wide * l.scale
  const to = p.kind === 'flat' ? p.look?.to : null, far = to ? Math.hypot(to[0], to[1]) : 0, x = to ? to[0] * c - to[1] * s : 0, y = to ? to[0] * s + to[1] * c : 0
  const margin = Math.max(o.fit ? FOUND_M : NOBODY_M, ...(laid.off ?? []))
  return { at: { x: l.x + u * c - v * s, y: l.y + u * s + v * c }, look: far > 0.2 ? ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360 : null, margin, degrees: o.fit ? 2 : 5 }
}

const two = (n: number): string => String(Math.trunc(Math.abs(n))).padStart(2, '0')
/** What the scan says of a photo and the photo does not say itself. Its hour is of the satellites: it is told on the clock of whoever brings it. */
export function readingOf(p: Pick<InsidePhoto, 'kind' | 'field' | 'taken'>): Partial<Reading> {
  const d = p.taken ? new Date(p.taken) : null, off = d ? -d.getTimezoneOffset() : 0, r: Partial<Reading> = {}
  if (d) { r.at = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; r.zone = `${off < 0 ? '-' : '+'}${two(off / 60)}:${two(off % 60)}` }
  if (p.kind === 'sphere') r.pano = { projection: 'equirectangular', heading: null, pitch: null, roll: null, acrossDeg: p.field ? Math.round(p.field[0]) : null }
  else if (p.kind === 'flat' && p.field) r.fov = { h: Math.round(p.field[0]), v: Math.round(p.field[1]) }
  return r
}
/** What the photo says of itself wins. */
export function withReading(own: Reading, more: Partial<Reading>): Reading {
  const clock = own.at === null && more.at ? { at: more.at, zone: more.zone ?? null } : {}
  return { ...own, ...clock, pano: own.pano ?? more.pano ?? null, fov: own.fov ?? (own.pano || more.pano ? null : more.fov ?? null) }
}

/** `why.jpg`, with a name that says of which scan it is and without what a file cannot be called. */
export const nameOf = (scan: string, p: Pick<InsidePhoto, 'name' | 'type'>, i: number): string => `${scan.replace(/\.e57$/i, '')} ${p.name.replace(/\.(jpe?g|png)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() || i + 1}.${p.type === 'image/png' ? 'png' : 'jpg'}`

/** Somebody put it by hand, or over the model: the scan does not move it. */
export const mayPlace = (p: Pick<Proof, 'said'> | undefined): boolean => { const s = p && saidOf(p, 'where'); return !s || s.how === 'in-scan' }
