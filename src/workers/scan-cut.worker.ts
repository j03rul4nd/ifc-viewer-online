// ─── scan-cut.worker.ts ──────────────────────────────────────────────────────
// A scan → the drawing of one of its floors; and the walls of a scan → where
// they go on a plan. The points never leave here: only a picture does.

import { createReader, detectFormat } from '../lib/pointcloud/pc-format'
import type { PointConsumer, PointReader } from '../lib/pointcloud/pc-reader'
import { CutGrid, inkOf, standing, Survey, thicker, type ScanFacts } from '../lib/evidence/scan-cut'
import { fitScan, type ScanFit } from '../lib/evidence/scan-fit'

export type ScanIn = { type: 'cut'; file: Blob; name: string; page: number } | { type: 'fit'; walls: Float32Array; lines: Float32Array; origin: readonly [number, number] }
export type ScanOut = { type: 'progress'; f: number } | { type: 'cut'; w: number; h: number; ink: Uint8ClampedArray; tall: number; facts: ScanFacts; walls: Float32Array; ground: Float32Array } | { type: 'fit'; fit: ScanFit | null } | { type: 'error'; why: 'no-floor' | 'broken' | 'not-one'; message: string }
const post = (m: ScanOut, move: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, move)
/** More than these are not needed to draw a wall, and take minutes. */
const MOST = 30_000_000

async function cut(blob: Blob, name: string, page: number): Promise<void> {
  const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer()), kind = detectFormat(name, head), file = new File([blob], name)
  if (!kind.ok || !kind.format) { post({ type: 'error', why: 'not-one', message: name }); return }
  // The reader of the ones in pieces wants the network or its own way of asking; the file is a LAZ all the same.
  const open = async (): Promise<{ r: PointReader; h: Awaited<ReturnType<PointReader['open']>> }> => { const r = createReader(kind.format === 'copc' ? 'laz' : kind.format!, file); return { r, h: await r.open() } }
  const pass = async (r: PointReader, to: PointConsumer, from: number): Promise<number> => r.read(to, { maxPoints: MOST, onProgress: (f) => post({ type: 'progress', f: from + f / 2 }), shouldStop: () => false })
  const a = await open(), f = a.h.frame, size = Math.max(f.max.x - f.min.x, f.max.y - f.min.y, f.max.z - f.min.z)
  // A file that says no unit and is a kilometre long is a room in millimetres.
  const small = f.unitSource === 'assumed' && size > 1000, k = small ? 0.001 : f.unitScale, survey = new Survey(k), read = await pass(a.r, survey, 0)
  if (!survey.count) { post({ type: 'error', why: 'broken', message: 'no points' }); return }
  const up = f.upAxisSource === 'declared' ? f.upAxis : survey.up(), floors = survey.floors(up), floor = floors[Math.min(floors.length, Math.max(1, page)) - 1]
  if (floor === undefined) { post({ type: 'error', why: 'no-floor', message: '' }); return }
  const box = survey.box(up), b = await open(), grid = new CutGrid(k, up, floor, box); await pass(b.r, grid, 0.5)
  const g = thicker(grid), ink = inkOf(g), walls = standing(g, box), all = a.h.declaredCount
  post({ type: 'cut', w: g.w, h: g.h, ink, tall: (g.h * g.cell) / (g.w * g.cell), walls, ground: grid.ground(), facts: { wide: g.w * g.cell, x0: box.x0, y1: box.y1, floors, up, sureUp: f.upAxisSource === 'declared', unit: f.unitSource === 'declared' ? 'said' : small ? 'mm' : 'm', points: read, some: !!a.r.thinned || (all !== null && read < all * 0.98) } }, [ink.buffer, walls.buffer])
}

self.onmessage = (e: MessageEvent<ScanIn>): void => {
  const m = e.data
  if (m.type === 'fit') { try { post({ type: 'fit', fit: fitScan(m.walls, m) }) } catch { post({ type: 'fit', fit: null }) } return }
  cut(m.file, m.name, m.page).catch((x: unknown) => post({ type: 'error', why: 'broken', message: String((x as Error)?.message ?? x) }))
}
