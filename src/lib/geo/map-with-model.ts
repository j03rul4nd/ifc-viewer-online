// ─── map-with-model ───────────────────────────────────────────────────────────
// One card, two tenants: the model somebody came to see, and the city round it.
//
// Each had a budget of its own and neither knew of the other. The engine may
// keep 1.5 GB of a big model on a desktop, the map asked for its full share on
// top, and with two or three files open every one of them asked for a full
// budget too. This module is the one place that divides: what the device has,
// less what the models take, is the map's.
//
// The share comes in LEVELS and not as a number, because each change of it
// builds the district again. It gets lighter at once and richer only with room
// to spare, so a figure that wavers does not rebuild the city twice.
//
// PURE: figures in, a decision out. geo-system applies it.

import type { DeviceTier } from './scene-budget'

const MB = 1e6

/** What one loaded model holds. */
export interface ModelLoad {
  /** Bytes of its tiles on the card now. */
  gpuBytes: number
  /** Triangles in those tiles. */
  triangles: number
  tiles: number
  /** Its file, when known: tiles arrive with the camera, the file says how much may still come. */
  fileBytes?: number
}

export interface ShareInputs {
  tier: DeviceTier
  constrained: boolean
  /** Phone or tablet, or a browser that hides its memory: null. */
  memoryGb: number | null
  models: readonly ModelLoad[]
  /** Most the engine may keep for one model (engine-budget). */
  engineBytes: number
  /** WebGL contexts lost in this session with the map on. */
  losses: number
  pressure: MemoryPressure
}

export type MemoryPressure = 'none' | 'tight' | 'critical'

/** What is visibly less than without the model; what the panel tells. */
export type Reduced = 'area' | 'detail' | 'far'

export type ShareLevel = 0 | 1 | 2 | 3

export interface MapShare {
  level: ShareLevel
  /** Of TRIANGLE_BUDGET. */
  triangles: number
  /** Of the far city's budgets (triangles and bytes). */
  city: number
  /** Half side of the detailed district, metres. */
  halfM: number
  /** Detailed blocks that follow the camera. */
  extraBlocks: number
  /** Showcase is a street of authored props: only with the card to itself. */
  authored: boolean
  /** Of the basemap's tile cache (count and bytes). */
  tiles: number
  /** Side of the wide shadow map against the usual one. */
  farShadow: number
  reduced: readonly Reduced[]
  why: 'model' | 'memory' | null
}

/** The district as it has always been, metres from the middle to a side. */
export const FULL_HALF_M = 700

const LEVELS: Record<ShareLevel, Omit<MapShare, 'level' | 'reduced' | 'why'>> = {
  0: { triangles: 1, city: 1, halfM: FULL_HALF_M, extraBlocks: 2, authored: true, tiles: 1, farShadow: 1 },
  // What nobody sees go: tiles kept for later, blocks fetched for a walk, the soft far shadows.
  1: { triangles: 0.8, city: 0.7, halfM: FULL_HALF_M, extraBlocks: 1, authored: true, tiles: 0.6, farShadow: 0.5 },
  2: { triangles: 0.55, city: 0.45, halfM: 450, extraBlocks: 0, authored: false, tiles: 0.45, farShadow: 0.5 },
  3: { triangles: 0.3, city: 0.25, halfM: 300, extraBlocks: 0, authored: false, tiles: 0.3, farShadow: 0.5 },
}

/**
 * What the page may keep on the card in all, model and map. The engine's own
 * ceiling is what the model gets when it needs it; the rest was always the map's.
 */
const ROOM_BYTES: Record<DeviceTier, number> = { low: 560 * MB, mid: 1500 * MB, high: 2400 * MB }
/** What a whole district with its relief, far city and tiles takes at level 0. */
const MAP_BYTES: Record<DeviceTier, number> = { low: 300 * MB, mid: 800 * MB, high: 1000 * MB }
/** Triangles a frame of this class of card draws and stays fluid, model and map. */
const ROOM_TRIANGLES: Record<DeviceTier, number> = { low: 3_500_000, mid: 8_000_000, high: 16_000_000 }
const MAP_TRIANGLES: Record<DeviceTier, number> = { low: 2_000_000, mid: 4_000_000, high: 7_000_000 }

/** Bytes on the card for each byte of file, as far as the engine ever goes. */
export const CARD_PER_FILE = 1.2

/** What the models take of the card, now or soon. */
export function modelBytes(models: readonly ModelLoad[], engineBytes: number): number {
  let sum = 0
  for (const m of models) sum += Math.min(engineBytes, Math.max(m.gpuBytes, (m.fileBytes ?? 0) * CARD_PER_FILE))
  // Several files share one ceiling (engineShare).
  return Math.min(sum, engineBytes * Math.max(1, models.length * engineShare(models.length)))
}

/**
 * Part of the engine's budget each open model may use. The engine counts bytes
 * in each of its workers and there is a worker per model: three files of a
 * federation were each allowed the whole. Never under two fifths: past the
 * budget a tile off screen is freed, and one far too small streams for ever.
 */
export function engineShare(models: number): number {
  return Math.max(0.4, 1 / Math.max(1, models))
}

/** The map's part, 0 (nothing left) to 1 (all it asks for). */
export function mapRoom(i: ShareInputs): number {
  const bytes = (ROOM_BYTES[i.tier] - modelBytes(i.models, i.engineBytes)) / MAP_BYTES[i.tier]
  const drawn = i.models.reduce((n, m) => n + m.triangles, 0)
  const triangles = (ROOM_TRIANGLES[i.tier] - drawn) / MAP_TRIANGLES[i.tier]
  return Math.max(0, Math.min(1, bytes, triangles))
}

/** From this much room down, each level. */
const FLOORS = [0.95, 0.6, 0.3] as const
/** A richer level must fit with this much to spare. */
export const SPARE = 0.12

function levelFor(room: number, spare = 0): ShareLevel {
  const i = FLOORS.findIndex((f) => room >= f + spare * (1 - f))
  return (i < 0 ? 3 : i) as ShareLevel
}

export function mapShare(i: ShareInputs, before: ShareLevel | null = null): MapShare {
  const room = i.models.length ? mapRoom(i) : 1
  let level = levelFor(room)
  // Richer than now: only with room to spare, and never two levels in one go.
  if (before !== null && level < before) level = Math.max(level, Math.min(before, levelFor(room, SPARE))) as ShareLevel
  const byModel = level
  const worse = Math.min(2, i.losses) + (i.pressure === 'critical' ? 2 : i.pressure === 'tight' ? 1 : 0)
  level = Math.min(3, level + worse) as ShareLevel
  const reduced: Reduced[] = []
  if (LEVELS[level].halfM < FULL_HALF_M) reduced.push('area')
  if (!LEVELS[level].authored) reduced.push('detail')
  if (level >= 2) reduced.push('far')
  return { level, ...LEVELS[level], reduced, why: level === 0 ? null : level > byModel ? 'memory' : 'model' }
}

/** The share with nothing beside the map: what a page without a model gets. */
export const WHOLE_MAP: MapShare = { level: 0, ...LEVELS[0], reduced: [], why: null }

// ── Signs that memory is running out ─────────────────────────────────────────

export interface MemorySigns {
  /** performance.memory of the page, where the browser has it. */
  heapUsed: number | null
  heapLimit: number | null
  /** The card said OUT_OF_MEMORY, or an array could not be made, since the last look. */
  refused: boolean
}

/**
 * No browser says "memory is short" before it ends the tab. What it does show
 * is a heap close to its limit and an allocation refused; the second is late,
 * and worth twice the first.
 */
export function memoryPressure(s: MemorySigns): MemoryPressure {
  if (s.refused) return 'critical'
  if (s.heapUsed === null || !s.heapLimit) return 'none'
  const full = s.heapUsed / s.heapLimit
  return full > 0.85 ? 'critical' : full > 0.7 ? 'tight' : 'none'
}

export function readHeap(g: unknown = globalThis): Pick<MemorySigns, 'heapUsed' | 'heapLimit'> {
  const m = (g as { performance?: { memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number } } })?.performance?.memory
  return { heapUsed: m?.usedJSHeapSize ?? null, heapLimit: m?.jsHeapSizeLimit ?? null }
}

/** True for what an allocation throws when there is no room for it. */
export function isOutOfMemory(err: unknown): boolean {
  return err instanceof RangeError || /out of memory|allocation failed/i.test(err instanceof Error ? err.message : String(err))
}

/** The parts of the agreement that can be switched off, to compare. */
export type SharePart = 'budget' | 'pace' | 'seen' | 'strip'

/** `?mapshare=0` turns all of it off; `?mapshare=no-seen,no-strip` only those. */
export function mapShareOff(part: SharePart, search = globalThis.location?.search ?? ''): boolean {
  try {
    const v = new URLSearchParams(search).get('mapshare')
    return v === '0' || !!v?.split(',').includes(`no-${part}`)
  } catch { return false }
}
