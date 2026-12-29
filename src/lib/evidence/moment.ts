// ─── One picture of a video, kept as a photo ─────────────────────────────────
// With the hour and the place only when somebody wrote them: the name of the
// file, or the track that a drone leaves beside its video (.SRT). The hour that
// the video itself carries is often of another country, so it is not used here.

import { parseDjiSrt } from '../addmedia/dji-track'
import { shotName } from './video'

export interface Moment { /** Local, "2026-12-01T10:00:35". */ at: string | null; place: { lat: number; lon: number } | null }

const TIME = /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->/, DAY = /(20\d\d)[-./](\d\d)[-./](\d\d)[ T](\d\d):(\d\d):(\d\d)/
/** Further than this from the moment, the track says nothing of it. */
const NEAR = 2
const plus = (at: string, s: number): string => new Date(Date.parse(`${at}Z`) + s * 1000).toISOString().slice(0, 19)
const near = <T extends { t: number }>(l: readonly T[], t: number): T | null => { const b = l.reduce<T | null>((a, x) => (!a || Math.abs(x.t - t) < Math.abs(a.t - t) ? x : a), null); return b && Math.abs(b.t - t) <= NEAR ? b : null }

/** What a track says of the second `t`. */
export function inTrack(srt: string, t: number): Moment {
  const days = srt.replace(/\r/g, '').split(/\n\s*\n/).flatMap((c) => { const m = TIME.exec(c), d = DAY.exec(c); return m && d ? [{ t: Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000, at: `${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}:${d[6]}` }] : [] })
  const p = near(parseDjiSrt(srt), t), d = near(days, t); return { at: d?.at ?? null, place: p && { lat: p.lat, lon: p.lon } }
}
/** "VID_20261201_100000.mp4", "DJI_20261201100000_0001.MP4": the hour it began. */
export function inName(name: string, t: number): string | null {
  const m = /(?:^|\D)(20\d\d)[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])[-_. ]?([01]\d|2[0-3])[-_.]?([0-5]\d)[-_.]?([0-5]\d)(?:\D|$)/.exec(name)
  return m ? plus(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`, Math.round(t)) : null
}
/** The track of a video is the .srt that has its name. */
export const trackOf = <T extends { name: string }>(all: readonly T[], video: string): T | null => { const stem = (n: string): string => n.replace(/\.[^.]+$/, '').toLowerCase(); return all.find((x) => /\.srt$/i.test(x.name) && stem(x.name) === stem(video)) ?? null }

const ASCII = 2, LONG = 4, RATIO = 5
/** Its hour and its place, written in the picture as a camera does. */
export function written(jpeg: Uint8Array, { at, place }: Moment): Uint8Array {
  if (!at && !place) return jpeg
  const text = (s: string): Uint8Array => new TextEncoder().encode(`${s}\0`)
  const degrees = (v: number): Uint8Array => { const b = new Uint8Array(24), d = new DataView(b.buffer), n = Math.round(Math.abs(v) * 3600 * 1000), s = n % 60000, m = Math.floor(n / 60000) % 60; [Math.floor(n / 3600000), 1, m, 1, s, 1000].forEach((x, i) => d.setUint32(i * 4, x, true)); return b }
  type Tag = [id: number, type: number, count: number, value: Uint8Array | number]
  const exif: Tag[] = at ? [[0x9003, ASCII, 20, text(`${at.slice(0, 10).replace(/-/g, ':')} ${at.slice(11, 19)}`)]] : []
  const gps: Tag[] = place ? [[1, ASCII, 2, text(place.lat < 0 ? 'S' : 'N')], [2, RATIO, 3, degrees(place.lat)], [3, ASCII, 2, text(place.lon < 0 ? 'W' : 'E')], [4, RATIO, 3, degrees(place.lon)]] : []
  const size = (l: Tag[]): number => (l.length ? 6 + l.length * 12 + l.reduce((n, [, , , v]) => n + (typeof v !== 'number' && v.length > 4 ? v.length : 0), 0) : 0)
  const main: Tag[] = [], start = 8, one = 6 + (Number(!!at) + Number(!!place)) * 12, exifAt = start + one, gpsAt = exifAt + size(exif)
  if (at) main.push([0x8769, LONG, 1, exifAt]); if (place) main.push([0x8825, LONG, 1, gpsAt])
  const tiff = new Uint8Array(gpsAt + size(gps)), d = new DataView(tiff.buffer); tiff.set([0x49, 0x49, 42, 0]); d.setUint32(4, start, true)
  const put = (l: Tag[], o: number): void => { if (!l.length) return; let far = o + 6 + l.length * 12; d.setUint16(o, l.length, true); l.forEach(([id, type, count, v], i) => { const p = o + 2 + i * 12; d.setUint16(p, id, true); d.setUint16(p + 2, type, true); d.setUint32(p + 4, count, true); if (typeof v === 'number') d.setUint32(p + 8, v, true); else if (v.length <= 4) tiff.set(v, p + 8); else { d.setUint32(p + 8, far, true); tiff.set(v, far); far += v.length } }) }
  put(main, start); put(exif, exifAt); put(gps, gpsAt)
  const n = tiff.length + 8, out = new Uint8Array(jpeg.length + n + 2)
  out.set(jpeg.subarray(0, 2)); out.set([0xff, 0xe1, n >> 8, n & 255, 0x45, 0x78, 0x69, 0x66, 0, 0], 2); out.set(tiff, 12); out.set(jpeg.subarray(2), 12 + tiff.length)
  return out
}

/** `srt`: the text of its track, if there is one. */
export function photoOf(jpeg: Uint8Array, video: string, t: number, srt: string | null): { file: File; moment: Moment } {
  const said = srt ? inTrack(srt, t) : { at: null, place: null }, moment = { at: said.at ?? inName(video, t), place: said.place }
  return { file: new File([written(jpeg, moment) as BlobPart], shotName(video, t), { type: 'image/jpeg' }), moment }
}
