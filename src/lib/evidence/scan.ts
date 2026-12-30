// ─── A scan, as a sheet: asked to its worker ─────────────────────────────────

import type { ScanIn, ScanOut } from '../../workers/scan-cut.worker'
import { lateOf, type Late } from './arrive'
import type { ScanFacts } from './scan-cut'
import type { ScanFit } from './scan-fit'
import { layPairs, type Pair } from './place'

/** What a phone or a scanner writes. A .csv or a .txt can be anything: the free viewer opens those. */
export const isScanFile = (f: Pick<File, 'name'>): boolean => /\.(las|laz|e57|ply|pcd|xyz|pts)$/i.test(f.name)
/** It is kept whole in this browser, and read twice. */
export const MOST_SCAN = 300 * 1024 * 1024
/** A burnt red: the lines of the plans are dark grey, and the photos teal. */
export const INK = [178, 52, 12] as const
/** Reading one says how far it goes; longer than this without a word it is not coming back. */
const SILENCE_MS = 120_000

export interface ScanSheet { png: Blob; tall: number; facts: ScanFacts; walls: Float32Array; /** x, y of where its floor was seen. */ ground: Float32Array }
export type NoScan = 'no-floor' | 'big-scan' | 'broken' | 'not-one' | Late

const ask = (m: ScanIn, tell?: (f: number) => void, move: Transferable[] = []): Promise<ScanOut> => new Promise((res) => {
  const w = new Worker(new URL('../../workers/scan-cut.worker.ts', import.meta.url), { type: 'module', name: 'scan-cut' })
  let t: ReturnType<typeof setTimeout>; const end = (o: ScanOut): void => { clearTimeout(t); w.terminate(); res(o) }, wait = (): void => { clearTimeout(t); t = setTimeout(() => end({ type: 'error', why: 'broken', message: 'silence' }), SILENCE_MS) }
  w.onmessage = (e: MessageEvent<ScanOut>) => { if (e.data.type === 'progress') { wait(); tell?.(e.data.f) } else end(e.data) }
  w.onerror = (e) => { e.preventDefault(); end({ type: 'error', why: 'broken', message: e.message || 'Failed to fetch' }) }
  wait(); w.postMessage(m, move)
})

export async function readScan(b: Blob, name: string, page: number, tell?: (f: number) => void): Promise<ScanSheet | NoScan> {
  if (b.size > MOST_SCAN) return 'big-scan'
  const got = await ask({ type: 'cut', file: b, name, page }, tell)
  if (got.type !== 'cut') return got.type === 'error' ? (got.why === 'broken' ? lateOf(new Error(got.message)) ?? 'broken' : got.why) : 'broken'
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = got.w; c.height = got.h; if (!g) return 'broken'
  // Ink on white, as the rest of the drawings, and of another colour: what is built, over what was drawn.
  const im = g.createImageData(got.w, got.h); for (let i = 0; i < got.ink.length; i++) { const k = got.ink[i] / 255; for (let q = 0; q < 3; q++) im.data[i * 4 + q] = 255 - (255 - INK[q]) * k; im.data[i * 4 + 3] = 255 } g.putImageData(im, 0, 0)
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png')); c.width = 0
  return out ? { png: out, tall: got.tall, facts: got.facts, walls: got.walls, ground: got.ground } : 'broken'
}

/** Two points far apart, each one where the search says. In widths of the sheet, as when they are pressed. */
export function pairsOf(fit: Pick<ScanFit, 'turn' | 'x' | 'y'>, facts: Pick<ScanFacts, 'wide' | 'x0' | 'y1'>, tall: number): Pair[] {
  const c = Math.cos(fit.turn), s = Math.sin(fit.turn)
  return [{ x: 0, y: 0 }, { x: 1, y: -tall }].map((from) => { const x = facts.x0 + from.x * facts.wide, y = facts.y1 + from.y * facts.wide; return { from, to: { x: x * c - y * s + fit.x, y: x * s + y * c + fit.y } } })
}
/** What stands in a scan that is laid already, as something to lay another one on. Near its own place, so that what is far from zero keeps its centimetres. */
export function laidWalls(scan: Pick<ScanFacts, 'wide' | 'x0' | 'y1'> & { walls: ArrayLike<number> }, pairs: readonly Pair[]): { lines: Float32Array; origin: readonly [number, number] } | null {
  const l = layPairs(pairs)?.placement; if (!l) return null
  const c = Math.cos(l.rotation) * l.scale, s = Math.sin(l.rotation) * l.scale, w = scan.walls, seen = new Set<string>(), lines: number[] = []
  // One for every 5 cm is enough to find the place. A point is a line that ends where it begins.
  for (let i = 0; i < w.length; i += 2) { const k = `${Math.floor(w[i] * 20)}|${Math.floor(w[i + 1] * 20)}`; if (seen.has(k)) continue; seen.add(k); const u = (w[i] - scan.x0) / scan.wide, v = (w[i + 1] - scan.y1) / scan.wide, x = u * c - v * s, y = u * s + v * c; lines.push(x, y, x, y) }
  return { lines: Float32Array.from(lines), origin: [l.x, l.y] }
}
/** Its walls on the lines of a plan. Null: there is no place clearly better than the others. */
export async function placeScan(walls: Float32Array, floor: { lines: Float32Array; origin: readonly [number, number] }): Promise<ScanFit | null> { const o = await ask({ type: 'fit', walls, lines: floor.lines, origin: floor.origin }); return o.type === 'fit' ? o.fit : null }
