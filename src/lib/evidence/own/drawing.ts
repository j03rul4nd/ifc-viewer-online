// ─── A drawing, or a photo of the ground, from a file ────────────────────────
// What can be drawn of it, and what it says of its own place. The file is kept as
// it is; what is seen is made from it each time.

import { paperFrom, paperOf, type NoPaper, type Paper } from '../paper'
import { isLandFile } from '../land'
import { isScanFile } from '../scan'
import { fileOf } from '../store'
import type { World } from '../world'
import { cornersOf, guessSystem, isPrj, isWorldFile, middleOf, readSix, stem, systemOf, type Corners, type Guess, type Six } from './seat'
import { levelFor, openTiff, readTiff, type NoTiff } from './tiff'
import { groundBetween } from '../frame'

export type FileKind = 'drawing' | 'data' | 'beside' | 'scan' | 'model' | 'other'
const isTiff = (name: string): boolean => /\.tiff?$/i.test(name)
export const kindOf = (f: Pick<File, 'name' | 'type'>): FileKind => (isWorldFile(f.name) || isPrj(f.name) ? 'beside' : isTiff(f.name) || /\.(pdf|png|jpe?g|webp|svg|dxf|hei[cf])$/i.test(f.name) ? 'drawing' : isScanFile(f) ? 'scan' : /\.(ifc|ifczip|ifcxml|dwg|rvt)$/i.test(f.name) ? 'model' : isLandFile(f.name) ? 'data' : /^(image\/|application\/pdf)/.test(f.type) ? 'drawing' : 'other')

export interface Look extends Pick<Paper, 'url' | 'tall' | 'lines' | 'pages' | 'less' | 'mm'> { ink: boolean; /** Dots of the file, for its world file; null when it has none of its own. */ dots: [number, number] | null; six: Six | null; epsg: number | null }
export type NoLook = NoPaper | NoTiff

const SIDE = 4096
const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d', { willReadFrequently: false })!] }
async function tiffLook(b: Blob): Promise<Look | NoTiff> {
  const t = await openTiff(b); if (typeof t === 'string') return t
  const l = levelFor(t, Math.min(SIDE, Math.max(t.w, t.h))), k = Math.min(1, SIDE / Math.max(l.w, l.h)), [out, c] = canvas(l.w * k, l.h * k)
  const why = await readTiff(t, l, async (p) => {
    // A dot more on each side when it is made smaller: there are no lines between one piece and the next.
    const to = [p.x * k, p.y * k, p.w * k, p.h * k] as const
    if ('rgba' in p) { const [e, d] = canvas(p.w, p.h); d.putImageData(new ImageData(p.rgba, p.w, p.h), 0, 0); c.drawImage(e, ...to); e.width = 0; return }
    const i = await createImageBitmap(p.picture); if (!p.mask) { c.drawImage(i, 0, 0, p.w, p.h, ...to); i.close(); return }
    const [e, d] = canvas(p.w, p.h); d.drawImage(i, 0, 0); i.close(); const px = d.getImageData(0, 0, p.w, p.h); p.mask.forEach((m, n) => { if (!m) px.data[n * 4 + 3] = 0 }); d.putImageData(px, 0, 0); c.drawImage(e, ...to); e.width = 0
  }).catch(() => 'broken' as const)
  if (why) return why
  const png = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png')); out.width = 0; if (!png) return 'too-big'
  return { url: URL.createObjectURL(png), ink: false, tall: t.h / t.w, lines: new Float32Array(0), pages: 1, mm: null, dots: [t.w, t.h], six: t.six, epsg: t.epsg }
}
/** The size that a PNG, a JPG or a WebP says at its beginning. */
export async function dotsOf(b: Blob): Promise<[number, number] | null> {
  const a = new Uint8Array(await b.slice(0, 256 * 1024).arrayBuffer()), v = new DataView(a.buffer), is = (at: number, s: string): boolean => [...s].every((c, i) => a[at + i] === c.charCodeAt(0))
  if (a.length > 24 && is(1, 'PNG')) return [v.getUint32(16), v.getUint32(20)]
  if (a[0] === 0xff && a[1] === 0xd8) for (let i = 2; i + 9 < a.length && a[i] === 0xff;) { const m = a[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [v.getUint16(i + 7), v.getUint16(i + 5)]; i += 2 + v.getUint16(i + 2) }
  if (is(0, 'RIFF') && is(8, 'WEBP')) { if (is(12, 'VP8X')) return [1 + a[24] + (a[25] << 8) + (a[26] << 16), 1 + a[27] + (a[28] << 8) + (a[29] << 16)]; if (is(12, 'VP8L')) { const n = v.getUint32(21, true); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1] } if (is(12, 'VP8 ')) return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff] }
  return null
}
/** Black on white: the white lets see the ground. */
async function onWhite(url: string): Promise<boolean> {
  try { const i = new Image(); i.src = url; await i.decode(); const [e, c] = canvas(64, 64); c.drawImage(i, 0, 0, 64, 64); const { data } = c.getImageData(0, 0, 64, 64); let n = 0; for (let k = 0; k < data.length; k += 4) if (data[k] > 235 && data[k + 1] > 235 && data[k + 2] > 235 && data[k + 3] > 250) n++; return n > 64 * 64 * 0.55 } catch { return false }
}

async function fromPaper(q: Paper | NoPaper, b: Blob): Promise<Look | NoPaper> {
  if (typeof q === 'string') return q
  return { url: q.url, tall: q.tall, lines: q.lines, pages: q.pages, less: q.less, mm: q.mm, ink: q.ink || (!!q.url && await onWhite(q.url)), dots: q.url && !q.ink ? await dotsOf(b) : null, six: null, epsg: null }
}
/** Of one that is only being looked at: nothing is kept. */
export const lookAt = async (f: File, page = 1): Promise<Look | NoLook> => (isTiff(f.name) ? tiffLook(f) : fromPaper(await paperFrom(f, f.name, page), f))

const made = new Map<string, Promise<Look | NoLook>>()
/** Of a file that is kept already. */
export function lookOf(proof: string, name: string, page: number): Promise<Look | NoLook> {
  const key = `${proof}|${page}`, had = made.get(key); if (had) return had
  const p = (async (): Promise<Look | NoLook> => {
    const b = await fileOf(proof, 'original'); if (!b) return 'gone'
    return isTiff(name) ? tiffLook(b) : fromPaper(await paperOf(proof, name, page), b)
  })().catch(() => 'broken' as const)
  made.set(key, p); void p.then((x) => { if (typeof x === 'string') made.delete(key) }); if (made.size > 24) made.delete(made.keys().next().value!)
  return p
}

/** Where a drawing says that it goes. `said`: its file says the system too. */
export interface Seat { guesses: Guess[]; said: boolean }
export async function seatFrom(l: Look, beside: readonly File[], name: string, near: World, own: string | null): Promise<Seat | null> {
  const mine = beside.filter((f) => stem(f.name) === stem(name)), of = (is: (n: string) => boolean): File | undefined => (mine.length ? mine : beside).find((f) => is(f.name))
  const world = of(isWorldFile), prj = of(isPrj), six = (world && readSix(await world.text())) || l.six
  if (!six || !l.dots) return null
  // Turned by its camera, its dots are not the ones that were measured.
  if (Math.abs(l.dots[1] / l.dots[0] / l.tall - 1) > 0.02) return null
  const code = l.epsg ? `EPSG:${l.epsg}` : prj ? systemOf(await prj.text()) : null, corners = code && cornersOf(six, l.dots[0], l.dots[1], code)
  return corners ? { said: true, guesses: [{ code: code!, km: groundBetween(middleOf(corners), near) / 1000, corners }] } : { said: false, guesses: guessSystem(six, l.dots[0], l.dots[1], near, own) }
}
export type { Corners, Guess }
