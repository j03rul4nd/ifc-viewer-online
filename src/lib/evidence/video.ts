// ─── A 360 video, as the pictures of a walk ──────────────────────────────────
// Pure. The video is not kept: pictures are taken out of it, and each one is
// written as the panorama it is, with its hour inside. So everything that works
// with a panorama works with them, and also outside of here.

import { dateInName, hasHour, later } from './facts'

export const isVideo = (f: Pick<File, 'name' | 'type'>): boolean => /^video\//i.test(f.type) || /\.(mp4|mov|m4v|webm|mkv|insv|360)$/i.test(f.name)
/** Two fisheye pictures that nobody has joined: what the camera keeps, not what its app exports. */
export const isUnjoined = (name: string): boolean => /\.(insv|insp|360|lrv)$/i.test(name)

export interface VideoSays {
  /** When the file says that it was made, in UTC by the standard. Many cameras write their own hour there. */
  made: string | null
  /** `other`: a cube, or another way of folding the sphere. Null: it does not say that it is 360. */
  round: 'equirectangular' | 'other' | null
  /** One picture for each eye. */
  twoEyes: boolean
}
const latin = (b: Uint8Array): string => new TextDecoder('latin1').decode(b)
/** `moov`: the box of an MP4 or a MOV that tells of the rest. */
export function saysOf(moov: Uint8Array): VideoSays {
  const s = latin(moov), dv = new DataView(moov.buffer, moov.byteOffset, moov.byteLength)
  let made: string | null = null
  const h = s.indexOf('mvhd')
  if (h >= 0 && h + 16 <= moov.length) {
    const v = moov[h + 4], t = v === 1 ? dv.getUint32(h + 8) * 2 ** 32 + dv.getUint32(h + 12) : dv.getUint32(h + 8), at = new Date((t - 2_082_844_800) * 1000)
    // Zero, or the year of the clock with no battery, is that nobody wrote it.
    if (t && !Number.isNaN(+at) && at.getUTCFullYear() >= 2005 && at.getUTCFullYear() < 2100) made = at.toISOString().slice(0, 19)
  }
  const xmp = (k: string): string | null => new RegExp(`<GSpherical:${k}>\\s*([^<]{0,60}?)\\s*<`, 'i').exec(s)?.[1]?.toLowerCase() ?? null, box = s.includes('sv3d'), eyes = s.indexOf('st3d')
  const said = xmp('Spherical') === 'true', kind = xmp('ProjectionType')
  return {
    made, round: box ? (s.includes('equi', s.indexOf('sv3d')) ? 'equirectangular' : 'other') : said ? (!kind || kind === 'equirectangular' ? 'equirectangular' : 'other') : null,
    twoEyes: (eyes >= 0 && eyes + 8 < moov.length && moov[eyes + 8] > 0) || /^(top-bottom|left-right)$/.test(xmp('StereoMode') ?? ''),
  }
}
const MOST_MOOV = 64 << 20
/** The box, wherever it is: many cameras write it at the end. Null: it is not an MP4. */
export async function moovOf(f: Blob): Promise<Uint8Array | null> {
  let at = 0
  for (let n = 0; n < 200 && at + 8 <= f.size; n++) {
    const b = new Uint8Array(await f.slice(at, at + 16).arrayBuffer()), dv = new DataView(b.buffer), type = latin(b.subarray(4, 8))
    if (!n && type !== 'ftyp' && type !== 'moov' && type !== 'wide' && type !== 'mdat' && type !== 'free') return null
    let size = dv.getUint32(0); if (size === 1 && b.length >= 16) size = dv.getUint32(8) * 2 ** 32 + dv.getUint32(12); else if (size === 0) size = f.size - at
    if (size < 8) return null
    if (type === 'moov') return new Uint8Array(await f.slice(at, at + Math.min(size, MOST_MOOV)).arrayBuffer())
    at += size
  }
  return null
}

/** Which video it is, without reading it whole: 45 GB do not fit in memory. */
export async function videoId(f: Blob): Promise<string> {
  const N = 1 << 20, parts = [0, Math.floor(f.size / 2), Math.max(0, f.size - N)].map((a) => f.slice(a, a + N)), b = await new Blob([String(f.size), ...parts]).arrayBuffer()
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), (x) => x.toString(16).padStart(2, '0')).join('')
}

export interface Began { at: string; by: 'name' | 'file' }
/** When it began, to propose it: what the name says, that is of the clock of the camera, before what the file says. */
export function beganOf(name: string, says: Pick<VideoSays, 'made'>, local: (utc: string) => string): Began | null {
  const n = dateInName(name)
  if (n && hasHour(n.value)) return { at: n.value, by: 'name' }
  return says.made ? { at: local(says.made), by: 'file' } : null
}
export const localOf = (utc: string): string => { const d = new Date(`${utc}Z`), p = (n: number): string => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` }

/** Somebody who walks and looks does a metre and a half in two seconds. */
export const EVERY_S = 2, MOST_SHOTS = 1600
export const stepOf = (seconds: number): number => Math.max(EVERY_S, Math.ceil(seconds / MOST_SHOTS))
/** The seconds that are wanted, in the order they are taken: first a few along all of it, both ends among them, and then the ones between. */
export function wantedOf(seconds: number): number[] {
  const step = stepOf(seconds), n = Math.max(1, Math.floor(seconds / step) + 1), out: number[] = [], seen = new Set<number>()
  const put = (i: number): void => { if (i < n && !seen.has(i)) { seen.add(i); out.push(i * step) } }
  put(0); put(n - 1)
  for (let gap = 2 ** Math.ceil(Math.log2(n)); gap >= 1; gap /= 2) for (let i = 0; i < n; i += gap) put(i)
  return out
}
/** The ones that are not here yet. */
export const missingOf = (wanted: readonly number[], had: readonly number[], step: number): number[] => wanted.filter((t) => !had.some((h) => Math.abs(h - t) <= step / 2 + 0.05))

/** Of 4096 across, between 0.2 and 0.9 MB each, as measured with pictures of a site. */
export const bytesOf = (n: number, w: number): [number, number] => { const k = Math.min(1, (w / 4096) ** 2); return [n * 0.2e6 * k, n * 0.9e6 * k] }
export const MOST_W = 4096
export const sizeFor = (w: number, h: number): { w: number; h: number } => (w <= MOST_W ? { w, h } : { w: MOST_W, h: Math.round((h * MOST_W) / w) })
/** The shape of a whole turn. It does not prove it. */
export const looksRound = (w: number, h: number): boolean => Math.abs(w / h - 2) < 0.02

const bytes = (s: string): Uint8Array => new TextEncoder().encode(s)
const segment = (id: string, body: Uint8Array): Uint8Array => { const i = bytes(id), n = i.length + body.length + 2, out = new Uint8Array(n + 2); out.set([0xff, 0xe1, n >> 8, n & 255]); out.set(i, 4); out.set(body, 4 + i.length); return out }
/** Its hour and that it is a whole turn, written in the picture as a camera does. */
export function stamped(jpeg: Uint8Array, at: string, size: { w: number; h: number }): Uint8Array<ArrayBuffer> {
  const day = bytes(`${at.slice(0, 10).replace(/-/g, ':')} ${at.slice(11, 19)}\0`), tiff = new Uint8Array(8 + 18 + 18 + day.length), dv = new DataView(tiff.buffer)
  tiff.set([0x49, 0x49, 42, 0]); dv.setUint32(4, 8, true)
  // One directory with only where the other one is, and that one with the date.
  dv.setUint16(8, 1, true); dv.setUint16(10, 0x8769, true); dv.setUint16(12, 4, true); dv.setUint32(14, 1, true); dv.setUint32(18, 26, true)
  dv.setUint16(26, 1, true); dv.setUint16(28, 0x9003, true); dv.setUint16(30, 2, true); dv.setUint32(32, day.length, true); dv.setUint32(36, 44, true); tiff.set(day, 44)
  const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:GPano="http://ns.google.com/photos/1.0/panorama/" GPano:ProjectionType="equirectangular" GPano:UsePanoramaViewer="True" GPano:FullPanoWidthPixels="${size.w}" GPano:FullPanoHeightPixels="${size.h}" GPano:CroppedAreaImageWidthPixels="${size.w}" GPano:CroppedAreaImageHeightPixels="${size.h}" GPano:CroppedAreaLeftPixels="0" GPano:CroppedAreaTopPixels="0"/></rdf:RDF></x:xmpmeta>`
  const a = segment('Exif\0\0', tiff), b = segment('http://ns.adobe.com/xap/1.0/\0', bytes(xmp)), out = new Uint8Array(jpeg.length + a.length + b.length)
  out.set(jpeg.subarray(0, 2)); out.set(a, 2); out.set(b, 2 + a.length); out.set(jpeg.subarray(2), 2 + a.length + b.length)
  return out
}
/** "VID_0012 00.01.35.jpg": with it, whoever has the video finds the moment. */
export const shotName = (video: string, t: number): string => `${video.replace(/\.[^.]+$/, '')} ${later('2000-01-01T00:00:00', Math.round(t)).slice(11).replace(/:/g, '.')}.jpg`
