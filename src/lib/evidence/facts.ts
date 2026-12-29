// ─── When, where, on which storey and which way ──────────────────────────────
// Pure. The last thing a person said, then the file, then what can be deduced.
// Null is an answer: nobody knows.

import { DRONE_COMPASS, FLAT_M, groundBetween, SLOPPY_COMPASS, UNTURNED_COMPASS, type Frame } from './frame'
import { fieldDown, type PhotoCamera } from './camera'
import type { Fact, Link, PlanPoint, Proof, Said, Storey } from './types'

type Of<W extends Said['what']> = Extract<Said, { what: W }>
const numbers = (l: unknown): boolean => Array.isArray(l) && l.length === 3 && l.every(Number.isFinite)
const isCamera = (v: PhotoCamera | null): v is PhotoCamera => !!v && numbers(v.eye) && [v.look, v.tilt, v.roll, v.field, v.shape, v.metres, v.degrees].every(Number.isFinite) && v.field > 0 && v.field < 180 && v.shape > 0 && Array.isArray(v.pairs)
/** Laid over the model, while nobody took it back or put the photo by hand after it. One that this version cannot read is as if it was not there. */
export function cameraSaid(p: Pick<Proof, 'said'>): (Of<'camera'> & { value: PhotoCamera }) | null {
  for (let i = p.said.length - 1; i >= 0; i--) { const s = p.said[i]; if (s.undone) continue; if (s.what === 'where') return null; if (s.what === 'camera') return isCamera(s.value) ? { ...s, value: s.value } : null }
  return null
}
/** The last one said that nobody took back. Where a photo was and where it looked are also what its camera says. */
export function saidOf<W extends Said['what']>(p: Pick<Proof, 'said'>, what: W): Of<W> | null {
  const c = what === 'where' || what === 'look' ? cameraSaid(p) : null
  if (c) { const { id, at, by, d, value: v } = c; return (what === 'where' ? { id, at, by, what, value: { x: v.eye[0], y: v.eye[1] }, d, margin: v.metres, how: 'over-model' } : { id, at, by, what, value: v.look, margin: v.degrees, how: 'over-model' }) as unknown as Of<W> }
  for (let i = p.said.length - 1; i >= 0; i--) { const s = p.said[i]; if (s.what === what && !s.undone) return s as Of<W> }
  return null
}

/** What it is about, without what was taken back. */
/** The element that somebody said a photo shows: the last word counts, and an empty one takes it off. Never deduced. */
export const thingOf = (p: Pick<Proof, 'said'>): string | null => { const l = linksOf(p).filter((s) => s.value.to === 'element' && s.from === 'person'); return l.length ? l[l.length - 1].value.id || null : null }
/** The same, with what it was called and where it was when it was said. */
export const thingSaid = (p: Pick<Proof, 'said'>): Link | null => { const l = linksOf(p).filter((s) => s.value.to === 'element' && s.from === 'person'); return l.length && l[l.length - 1].value.id ? l[l.length - 1].value : null }
export const linksOf = (p: Pick<Proof, 'said'>): Array<Of<'link'>> => p.said.filter((s): s is Of<'link'> => s.what === 'link' && !s.undone)

const real = (y: number, m: number, d: number): boolean => { const t = new Date(Date.UTC(y, m - 1, d)); return y >= 1990 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d }

/**
 * What the name says, when it is written as phones and chats do. WhatsApp puts
 * the day it was sent, and a Pixel the hour of another zone: only the day is
 * taken of those, and both are "probable".
 */
export function dateInName(name: string): { value: string; margin: number | null } | null {
  const chat = /(?:^|[^0-9])(?:IMG|VID|PTT|AUD)-(\d{4})(\d\d)(\d\d)-WA\d+/i.exec(name) ?? /WhatsApp (?:Image|Video) (\d{4})-(\d\d)-(\d\d) at/i.exec(name) ?? /(?:^|[^0-9A-Z])PXL_(\d{4})(\d\d)(\d\d)_\d{6}/i.exec(name)
  if (chat) return real(+chat[1], +chat[2], +chat[3]) ? { value: `${chat[1]}-${chat[2]}-${chat[3]}`, margin: null } : null
  const m = /(?:^|[^0-9])(\d{4})-?(\d\d)-?(\d\d)[ _-]?(\d\d)[.-]?(\d\d)[.-]?(\d\d)/.exec(name)
  return m && real(+m[1], +m[2], +m[3]) && +m[4] < 24 && +m[5] < 60 && +m[6] < 60 ? { value: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`, margin: null } : null
}

/** On the clock of the camera: "2026-12-24T10:31:05", or only the day, "2026-12-24". */
export function whenOf(p: Pick<Proof, 'said' | 'read' | 'name'>): Fact<string> | null {
  const s = saidOf(p, 'when')
  if (s) return { value: s.value, from: 'person', how: s.how, margin: null }
  if (p.read.at) return { value: p.read.at, from: 'file', how: 'camera-clock', margin: null }
  const n = dateInName(p.name)
  return n ? { value: n.value, from: 'deduced', how: 'file-name', margin: n.margin } : null
}
/** Has it an hour, or only the day? */
export const hasHour = (at: string): boolean => at.length > 10

/** Seconds of a time on the clock of a camera: only to compare two of them. */
export const seconds = (at: string): number => Date.parse(`${at.length > 10 ? at : `${at}T12:00:00`}Z`) / 1000

/** The same clock, `s` seconds later. */
export const later = (at: string, s: number): string => new Date((seconds(at) + s) * 1000).toISOString().slice(0, 19)

/** What a photo says took it, as it is written: "Apple iPhone 13". Two people may have the same one. */
export const deviceOf = (p: Pick<Proof, 'read'>): string => { const { make, model } = p.read; return model ? (make && !model.toLowerCase().startsWith(make.toLowerCase()) ? `${make} ${model}` : model) : '' }
/** The others of the same device whose hour is still the one of its clock: what was put by hand is not of the clock any more. */
export function sameClock(p: Proof, all: readonly Proof[]): Proof[] {
  const d = deviceOf(p)
  return d ? all.filter((x) => { const w = whenOf(x); return x.id !== p.id && deviceOf(x) === d && !!w && hasHour(w.value) && (w.how === 'camera-clock' || w.how === 'clock-corrected') }) : []
}

/**
 * How far the clock of the camera is from the satellites, in seconds; positive
 * when it is ahead. With the zone written it is exact. Without it, whole
 * quarters of an hour are the zone and what is left is the clock, so an error
 * of an hour cannot be told from another zone: `sure` is false. More than any
 * zone, and it is surely wrong, but by how much is only known to that zone.
 */
export function clockOff(p: Pick<Proof, 'read'>): { seconds: number; sure: boolean } | null {
  const { at, zone, gpsAt } = p.read
  if (!at || !gpsAt) return null
  const diff = seconds(at) - Date.parse(gpsAt.endsWith('Z') ? gpsAt : `${gpsAt}Z`) / 1000
  if (!Number.isFinite(diff)) return null
  if (zone) { const m = /^([+-])(\d\d):(\d\d)$/.exec(zone); if (m) return { seconds: diff - (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 3600 + Number(m[3]) * 60), sure: true } }
  const quarter = 900
  return Math.abs(diff) > 15 * 3600 ? { seconds: diff, sure: false } : { seconds: diff - Math.round(diff / quarter) * quarter, sure: false }
}

/** Seconds that the clock was ahead, when its satellites say it was wrong by more than five minutes; `null` in `by`: wrong, and nobody knows by how much. */
const CLOCK_S = 300
export function clockWrong(p: Pick<Proof, 'read'>): { by: number | null } | null {
  const o = clockOff(p)
  return !o || Math.abs(o.seconds) <= CLOCK_S ? null : { by: o.sure ? o.seconds : null }
}

export interface Box { x0: number; y0: number; x1: number; y1: number }
/** Farther than this from the building, in metres, a photo is not of its plan: it may be of the street, but not of another one. */
export const BESIDE_M = 50
/** Metres from the building to where the phone says, when it is too far to be on its plan. Null: it is on it, or nobody knows. */
export function awayOf(p: Pick<Proof, 'said' | 'read'>, frame: Frame | null, box: Box | null): number | null {
  const w = p.read.place
  if (!w || !frame || !box || saidOf(p, 'where')) return null
  const at = frame.toPlan(w.lat, w.lon)
  if (!at) return null
  const m = Math.hypot(Math.max(box.x0 - at.x, 0, at.x - box.x1), Math.max(box.y0 - at.y, 0, at.y - box.y1))
  if (m <= BESIDE_M + (w.errorM ?? 0) + (frame.margin ?? 0)) return null
  const near = m > FLAT_M ? frame.toWorld({ x: Math.min(box.x1, Math.max(box.x0, at.x)), y: Math.min(box.y1, Math.max(box.y0, at.y)) }) : null
  return near ? groundBetween(w, near) : m
}

/** On the plan. `frame`: how the world falls on this model; null when it has no place on the map. `box`: what the building takes. */
export function whereOf(p: Pick<Proof, 'said' | 'read'>, frame: Frame | null, box: Box | null = null): Fact<PlanPoint> | null {
  const s = saidOf(p, 'where')
  if (s) return { value: s.value, from: 'person', how: s.how ?? 'by-hand', margin: s.margin }
  const w = p.read.place
  if (!w || !frame || awayOf(p, frame, box) !== null) return null
  const value = frame.toPlan(w.lat, w.lon)
  if (!value) return null
  return { value, from: 'file', how: 'device-place', margin: w.errorM === null ? null : w.errorM + (frame.margin ?? 0), ...(w.errorM !== null && frame.margin === null ? { atLeast: true as const } : {}) }
}

const turn = (d: number): number => ((d % 360) + 360) % 360

/** Which way it looked, in degrees clockwise from the y of the project. */
export function lookOf(p: Pick<Proof, 'said' | 'read'>, frame: Frame | null): Fact<number> | null {
  const s = saidOf(p, 'look')
  if (s) return { value: turn(s.value), from: 'person', how: s.how ?? 'by-hand', margin: s.margin }
  const { look, drone, pano } = p.read
  if (!look || !frame || pano) return null
  // North of the compass is not the north of the map: how far apart depends on the place, and we do not turn it, so it counts as error.
  const margin = drone ? DRONE_COMPASS : look.north === 'true' ? SLOPPY_COMPASS : UNTURNED_COMPASS
  return { value: turn(look.deg + frame.northDeg), from: 'file', how: drone ? 'drone-camera' : 'device-compass', margin }
}

/** What the compass of the file says, from the north: for a model without a place on the map, which has no way to turn it to its plan. */
export function compassOf(p: Pick<Proof, 'read'>): Fact<number> | null {
  const { look, drone, pano } = p.read
  return look && !pano ? { value: turn(look.deg), from: 'file', how: drone ? 'drone-camera' : 'device-compass', margin: null } : null
}

/** Somebody standing on a floor has the eyes over it; on the ground, a little under what the file calls zero. */
const CROUCH_M = 0.3
/** Higher than this over the last floor it was taken from the air, and it is of none. */
const ALOFT_M = 6
/** The floor under a height, in the metres of the project. */
export function floorUnder<S extends Storey & { unknown?: true }>(z: number, storeys: readonly S[]): S | null {
  const l = storeys.filter((s) => !s.unknown && Number.isFinite(s.z)).sort((a, b) => a.z - b.z), on = l.filter((s) => s.z <= z + CROUCH_M).pop()
  return !on || (on === l[l.length - 1] && z - on.z > ALOFT_M) ? null : on
}

/** How high the camera was, in the metres of the project, when its place over the model is the last word of where it is. */
export function heightSaid(p: Pick<Proof, 'said'>): number | null {
  const c = cameraSaid(p), told = saidOf(p, 'storey')
  return c && !(told && p.said.indexOf(told) > p.said.findIndex((x) => x.what === 'camera' && x.id === c.id)) ? c.value.eye[2] : null
}
/** Never from the height of the GPS: inside a building it is off by more than a storey. A photo laid over the model does know its height, and what a person says after it wins. */
export function storeyOf(p: Pick<Proof, 'said'>, storeys: readonly Storey[]): Fact<Storey> | null {
  const z = heightSaid(p), told = saidOf(p, 'storey'), on = z === null ? null : floorUnder(z, storeys)
  if (on) return { value: on, from: 'person', how: 'over-model', margin: null }
  const s = told, known = s && storeys.find((x) => x.key === s.value)
  // Put with its place, in one go, by the scan that has it inside: nobody put it by hand.
  const place = saidOf(p, 'where'), how = s?.how === 'by-hand' && place?.how === 'in-scan' && place.id === s.id ? 'in-scan' as const : s?.how
  if (known) return { value: known, from: 'person', how: how!, margin: null }
  return !s && storeys.length === 1 ? { value: storeys[0], from: 'deduced', how: 'only-storey', margin: null } : null
}

/** Field across, in degrees, and whether the file said it. Without it a phone held upright or lying is drawn as a guess. */
export function fieldOf(p: Pick<Proof, 'read'> & Partial<Pick<Proof, 'said'>>): { h: number; v: number; known: boolean } {
  const c = p.said && cameraSaid({ said: p.said }); if (c) return { h: c.value.field, v: fieldDown(c.value), known: true }
  return p.read.fov ? { ...p.read.fov, known: true } : { h: 65, v: 50, known: false }
}

/** What is told of the floor of a photo that is put on it. That it was the only one there was is not enough: the day there are others, nobody would know. */
export const floorTold = (p: Pick<Proof, 'said'> | undefined, key: string): Array<Told<'storey'>> => (p && saidOf(p, 'storey')?.value === key ? [] : [{ what: 'storey', value: key, how: 'by-hand' }])

/** Put on the plan by a person, or laid over the model, place and direction: the only ones that say that something "is seen". */
export const placedByHand = (p: Pick<Proof, 'said'>): boolean => !!saidOf(p, 'where') && !!saidOf(p, 'look')

type Told<W extends Said['what']> = Omit<Of<W>, 'id' | 'at' | 'by' | 'undone'>
/** How far off a photo framed by eye over another one may be: metres and degrees. */
const REFRAMED = { m: 0.5, deg: 5 }
/**
 * What a photo that repeats another one takes from it: which one it is, its
 * floor, and its place and direction when a person had put them. What the phone
 * said of the first one is not passed on: the second has its own.
 */
export function repeats(first: Proof, /** The floor it is on, when it comes from its height. */ floor?: string): Array<Told<'link'> | Told<'storey'> | Told<'where'> | Told<'look'>> {
  const w = saidOf(first, 'where'), l = saidOf(first, 'look'), s = saidOf(first, 'storey')
  return [{ what: 'link', value: { to: 'proof', id: first.id }, from: 'person' }, ...(s || floor ? [{ what: 'storey' as const, value: floor ?? s!.value, how: 'repeated' as const }] : []),
    ...(w && l ? [{ what: 'where' as const, value: w.value, d: w.d, margin: w.margin + REFRAMED.m, how: 'repeated' as const }, { what: 'look' as const, value: l.value, margin: l.margin + REFRAMED.deg, how: 'repeated' as const }] : [])]
}
