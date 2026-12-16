// ─── scene-presets ────────────────────────────────────────────────────────────
// Four ready-made answers to "what should the map look like?".
//
// The map has some twenty independent controls, and every one of them is there
// for a reason — but a first-time user does not want twenty decisions, they
// want "show me my building in its street". A preset is a bundle of the four
// settings that change the picture most (relief, surroundings, detail, scenery)
// named after the job it does, with an honest cost next to it.
//
// Presets never own state: applying one writes the ordinary preferences, and
// the active preset is DERIVED from those preferences. Touch any control by
// hand and the panel says "Custom" — there is no second source of truth that
// could disagree with what is on screen.

import type { BuildingDetail } from './building-mesh'

export type ScenePresetId = 'plan' | 'relief' | 'city' | 'showcase'

import type { MapLookId } from './map-look'

export interface ScenePreset {
  id: ScenePresetId
  terrain: boolean
  buildings: boolean
  detail: BuildingDetail
  /** Invented scenery (cars, lamps, boats). Only the presentation preset. */
  vehicles: boolean
  /** Relative weight on the device and the network, 1 (light) – 3 (heavy). */
  cost: 1 | 2 | 3
  /**
   * The look this view is presented in, when it has one. Only Showcase does:
   * the working views keep whatever look the user chose. Not part of
   * matchPreset — changing the look never turns a preset into "Custom".
   */
  look?: MapLookId
}

export const SCENE_PRESETS: readonly ScenePreset[] = [
  // The flat map under the model: nothing to fetch but tiles, nothing to build.
  { id: 'plan', terrain: false, buildings: false, detail: 'simple', vehicles: false, cost: 1 },
  // Real elevation, draped with the basemap. One DEM fetch, one mesh.
  { id: 'relief', terrain: true, buildings: false, detail: 'simple', vehicles: false, cost: 1 },
  // The working view: relief plus the surrounding masses, plain and fast.
  { id: 'city', terrain: true, buildings: true, detail: 'simple', vehicles: false, cost: 2 },
  // The one to bring to a client: lit facades and surfaces, authored props.
  { id: 'showcase', terrain: true, buildings: true, detail: 'showcase', vehicles: true, cost: 3, look: 'golden' },
]

export interface PresetState {
  terrainEnabled: boolean
  buildingsEnabled: boolean
  contextDetail: BuildingDetail
  vehicles: boolean
}

/**
 * The preset the current preferences describe, or null for "Custom".
 *
 * Detail and scenery only matter when the surroundings are on — with no
 * buildings there is nothing for them to change, so a flat map with a leftover
 * Showcase preference is still, visibly, the flat map.
 */
export function matchPreset(state: PresetState): ScenePresetId | null {
  for (const p of SCENE_PRESETS) {
    if (p.terrain !== state.terrainEnabled || p.buildings !== state.buildingsEnabled) continue
    if (p.buildings && (p.detail !== state.contextDetail || p.vehicles !== state.vehicles)) continue
    return p.id
  }
  return null
}

export function presetById(id: ScenePresetId): ScenePreset {
  return SCENE_PRESETS.find((p) => p.id === id) ?? SCENE_PRESETS[0]
}

// ─── Fidelity profiles (T-359a, FUSION F6) ───────────────────────────────────
// A second, orthogonal axis to the view presets above. A view preset says WHAT
// the picture shows (flat map, relief, city, presentation); a fidelity profile
// says HOW MUCH of the free data sources the scene may pull in to draw it, with
// a budget in downloaded MB, estimated memory and frame time.
//
// The four view presets keep working untouched. `migrateFidelityProfile` also
// reads a legacy view-preset id (plan/relief -> fast, city -> balanced,
// showcase -> high), so a stored value of either kind lands on a valid profile.
//
// Layers always arrive progressively: the first scene is the cheap one (OSM),
// Catastro's late pass, the ortho squares and the Barcelona inventory land
// after it. A profile only decides which of them may start at all.

export type FidelityProfileId = 'fast' | 'balanced' | 'high' | 'offline'

/** The optional free sources a profile admits or not. */
export type FidelityLayerId = 'catastro' | 'ortho' | 'bcnTrees' | 'provenance'

export interface FidelityProfile {
  id: FidelityProfileId
  /** Download budget for the optional sources, MB. 0 = no new requests. */
  downloadMB: number
  /** Estimated memory the scene may add over the bare map, MB. */
  memoryMB: number
  /** Frame-time target, ms (33 = 30 fps, 16.7 = 60 fps). */
  frameMs: number
  /** Multiplier on the device's triangle budget (scene-budget). */
  triangleScale: number
  /** May the scene make NEW network requests for context data? */
  network: boolean
  /** Catastro query half-size, metres (0 = off). Clamped to the OSM box. */
  catastroRadiusM: number
  /** Highest WMTS level the close-up ortho may ask for; 0 = no ortho squares. */
  orthoLevelCap: number
  /** Barcelona tree inventory: 'download' may stream the 43 MB CSV, 'cache' reads only IndexedDB. */
  bcnTrees: 'off' | 'cache' | 'download'
  /** Provenance map (feature outlines by data class). */
  provenance: boolean
}

export const FIDELITY_PROFILES: readonly FidelityProfile[] = [
  { id: 'fast', downloadMB: 5, memoryMB: 120, frameMs: 33, triangleScale: 0.5, network: true,
    catastroRadiusM: 0, orthoLevelCap: 18, bcnTrees: 'off', provenance: false },
  { id: 'balanced', downloadMB: 25, memoryMB: 300, frameMs: 16.7, triangleScale: 1, network: true,
    catastroRadiusM: 450, orthoLevelCap: 19, bcnTrees: 'cache', provenance: true },
  { id: 'high', downloadMB: 80, memoryMB: 800, frameMs: 16.7, triangleScale: 1, network: true,
    catastroRadiusM: 700, orthoLevelCap: 19, bcnTrees: 'download', provenance: true },
  { id: 'offline', downloadMB: 0, memoryMB: 300, frameMs: 16.7, triangleScale: 1, network: false,
    catastroRadiusM: 700, orthoLevelCap: 0, bcnTrees: 'cache', provenance: true },
]

export function fidelityProfileById(id: FidelityProfileId): FidelityProfile {
  return FIDELITY_PROFILES.find((p) => p.id === id) ?? FIDELITY_PROFILES[0]
}

const LEGACY_PRESET_PROFILE: Record<ScenePresetId, FidelityProfileId> = {
  plan: 'fast', relief: 'fast', city: 'balanced', showcase: 'high',
}

/** A stored value (profile id, legacy view-preset id or junk) to a profile id, or null. */
export function migrateFidelityProfile(raw: string | null | undefined): FidelityProfileId | null {
  if (!raw) return null
  if (FIDELITY_PROFILES.some((p) => p.id === raw)) return raw as FidelityProfileId
  if (Object.prototype.hasOwnProperty.call(LEGACY_PRESET_PROFILE, raw)) return LEGACY_PRESET_PROFILE[raw as ScenePresetId]
  return null
}

/** The default when the user has never chosen: Fast on low-memory phones, Balanced elsewhere. */
export function defaultFidelityProfile(lowMemory: boolean): FidelityProfileId {
  return lowMemory ? 'fast' : 'balanced'
}

/**
 * The profile actually in force. iPhone / low-memory devices are FORCED to
 * Fast (Offline is allowed: it is cheaper still) - a heavier profile there is
 * what makes iOS kill and reload the tab.
 */
export function effectiveFidelityProfile(
  chosen: FidelityProfileId | null, lowMemory: boolean,
): { id: FidelityProfileId; forced: boolean } {
  const wanted = chosen ?? defaultFidelityProfile(lowMemory)
  if (lowMemory && (wanted === 'balanced' || wanted === 'high')) return { id: 'fast', forced: true }
  return { id: wanted, forced: false }
}

/**
 * What each optional source costs, from the FUSION QA measurements:
 * Catastro cold = 18 requests / 0.7 MB / +25 MB heap (T-355g); ortho close-up
 * terrain +31 MB (T-357e, level 18); BCN CSV 43 MB / +103 MB heap (T-358c).
 * The level-19 ortho is x4 the tiles of level 18, so roughly x2 memory.
 * T-359c measured High peaking at 690 MB heap (T-359d: 603 MB vs 553 estimated) while the CSV streams, settling
 * at ~328 MB: BCN_DOWNLOAD_PEAK_MB is that transient, counted against the
 * budget and shown as the peak, not hidden in the steady figure.
 */
export const BCN_DOWNLOAD_PEAK_MB = 450

export const BASE_COST = { downloadMB: 2, memoryMB: 60 } as const

/**
 * Page heap calibration (T-361). The layer costs above are the context's own
 * share and drive what a profile admits; the page as a whole holds far more:
 * the viewer, the loaded IFC, three.js buffers and the parsed OSM. T-360
 * measured `performance.memory` peaks against the plan's context figure at
 * five sites (Hotel Vela A-0002 loaded): Fast 60 MB → 335–498 MB, High
 * 65–255 MB → 354–739 MB. A line through them gives the base (viewer + a
 * mid-size model) and the multiplier on the context estimate; the panel shows
 * this heap so "60–255 MB" no longer reads as what the tab will take.
 */
export const HEAP_CALIBRATION = { baseMB: 300, perContextMB: 1.7 } as const

/** Expected page heap for a context estimate, MB (T-361 calibration). */
export function expectedHeapMB(contextMB: number): number {
  return Math.round(HEAP_CALIBRATION.baseMB + HEAP_CALIBRATION.perContextMB * contextMB)
}

export function fidelityLayerCost(layer: FidelityLayerId, p: FidelityProfile): { downloadMB: number; memoryMB: number } {
  switch (layer) {
    case 'catastro': return { downloadMB: 0.7 * Math.min(1, (p.catastroRadiusM / 700) ** 2), memoryMB: 25 }
    case 'ortho': return p.orthoLevelCap >= 19 ? { downloadMB: 12, memoryMB: 62 }
      : p.orthoLevelCap >= 18 ? { downloadMB: 4, memoryMB: 31 } : { downloadMB: 1.5, memoryMB: 12 }
    case 'bcnTrees': return p.bcnTrees === 'download' ? { downloadMB: 43, memoryMB: 103 } : { downloadMB: 0, memoryMB: 8 }
    case 'provenance': return { downloadMB: 0, memoryMB: 5 }
  }
}

export type FidelitySkipReason = 'profile' | 'device' | 'budget' | 'offline' | 'coverage' | 'needsHybridTerrain'

export interface FidelityLayerPlan {
  id: FidelityLayerId
  on: boolean
  /** Why it is left out, when it is. */
  reason?: FidelitySkipReason
  downloadMB: number
  memoryMB: number
}

export interface FidelityPlan {
  profile: FidelityProfileId
  forced: boolean
  layers: FidelityLayerPlan[]
  /** Estimated totals of what is admitted, base included. */
  downloadMB: number
  memoryMB: number
  /** Estimated transient peak while a download is parsed (BCN CSV), MB. */
  peakMemoryMB: number
  /** Expected page heap (viewer + model + context), calibrated on T-360, MB. */
  heapMB: number
  /** Expected page heap at the transient peak, MB. */
  peakHeapMB: number
  /** The profile's limits (download includes the base map). */
  downloadLimitMB: number
  memoryLimitMB: number
  frameMs: number
}

/** Order the optional layers are admitted in: cheapest / most useful first. */
const LAYER_ORDER: readonly FidelityLayerId[] = ['catastro', 'ortho', 'provenance', 'bcnTrees']

export interface FidelitySite {
  lowMemory: boolean
  inCatastro: boolean
  inBcn: boolean
  /** The basemap style drapes an ortho (PNOA / ICGC). */
  orthoStyle: boolean
  /** 3D terrain is on (the close-up ortho is painted on the relief). Absent = on. */
  terrainOn?: boolean
}

/**
 * Which optional layers this profile admits at this site, and why each one
 * left out was left out. Pure: the panel shows it as is.
 */
export function planFidelity(chosen: FidelityProfileId | null, ctx: FidelitySite): FidelityPlan {
  const eff = effectiveFidelityProfile(chosen, ctx.lowMemory)
  const p = fidelityProfileById(eff.id)
  const dlLimit = p.network ? p.downloadMB + BASE_COST.downloadMB : 0
  let dl = p.network ? BASE_COST.downloadMB : 0
  let mem = BASE_COST.memoryMB
  let peakExtra = 0
  const layers: FidelityLayerPlan[] = []
  for (const id of LAYER_ORDER) {
    const cost = fidelityLayerCost(id, p)
    const d = p.network ? cost.downloadMB : 0
    const want = id === 'catastro' ? p.catastroRadiusM > 0
      : id === 'ortho' ? p.orthoLevelCap > 0 || !p.network
      : id === 'bcnTrees' ? p.bcnTrees !== 'off'
      : p.provenance
    const covered = id === 'catastro' ? ctx.inCatastro : id === 'bcnTrees' ? ctx.inBcn : true
    // The close-up ortho is painted on the relief, from the Hybrid style only.
    const orthoReady = id !== 'ortho' || (ctx.orthoStyle && ctx.terrainOn !== false)
    // On a low-memory phone the profile IS the device's limit: say so.
    let reason: FidelitySkipReason | undefined = !want ? (ctx.lowMemory ? 'device' : 'profile')
      : !covered ? 'coverage'
      : !orthoReady ? 'needsHybridTerrain'
      : id === 'ortho' && !p.network ? 'offline'
      : undefined
    const transient = id === 'bcnTrees' && p.network && p.bcnTrees === 'download' ? BCN_DOWNLOAD_PEAK_MB : 0
    if (!reason && (dl + d > dlLimit || mem + cost.memoryMB + peakExtra + transient > p.memoryMB)) reason = 'budget'
    if (reason) { layers.push({ id, on: false, reason, memoryMB: cost.memoryMB, downloadMB: d }); continue }
    dl += d
    mem += cost.memoryMB
    peakExtra = Math.max(peakExtra, transient)
    layers.push({ id, on: true, memoryMB: cost.memoryMB, downloadMB: d })
  }
  return {
    profile: p.id, forced: eff.forced, layers,
    downloadMB: Math.round(dl * 10) / 10, memoryMB: Math.round(mem), peakMemoryMB: Math.round(mem + peakExtra),
    heapMB: expectedHeapMB(mem), peakHeapMB: expectedHeapMB(mem) + Math.round(peakExtra),
    downloadLimitMB: dlLimit, memoryLimitMB: p.memoryMB, frameMs: p.frameMs,
  }
}

/** What the buildings worker is told for a plan: the request fields of F6. */
export interface FidelitySourceFields {
  /** Context data from caches only - no new requests at all. */
  offline: boolean
  /** Catastro query half-size, metres; 0 = no Catastro. */
  catastroHalfM: number
  allowBcnDownload: boolean
  /** Read the BCN inventory at all (cache or download). */
  bcnTrees: boolean
}

export function fidelitySourceFields(plan: FidelityPlan): FidelitySourceFields {
  const p = fidelityProfileById(plan.profile)
  const on = (id: FidelityLayerId) => plan.layers.some((l) => l.id === id && l.on)
  return {
    offline: !p.network,
    catastroHalfM: on('catastro') ? p.catastroRadiusM : 0,
    allowBcnDownload: p.network && p.bcnTrees === 'download' && on('bcnTrees'),
    bcnTrees: on('bcnTrees'),
  }
}

/** Highest ortho WMTS level for the close-up squares; 0 = none. */
export function fidelityOrthoCap(plan: FidelityPlan): number {
  const p = fidelityProfileById(plan.profile)
  return plan.layers.some((l) => l.id === 'ortho' && l.on) ? p.orthoLevelCap : 0
}

/** Is a layer admitted by the plan? */
export function fidelityAllows(plan: FidelityPlan, id: FidelityLayerId): boolean {
  return plan.layers.some((l) => l.id === id && l.on)
}

/**
 * The F6 fields of a buildings-worker request with their defaults: absent
 * means the pre-F6 behaviour (network, Catastro over the whole box, BCN read).
 */
export function fidelityWorkerPlan(req: {
  offline?: boolean; catastroHalfM?: number; bcnTrees?: boolean; halfSizeM: number
}): { offline: boolean; catastroHalfM: number; bcnTrees: boolean } {
  return {
    offline: req.offline === true,
    catastroHalfM: Math.max(0, Math.min(req.halfSizeM, req.catastroHalfM ?? req.halfSizeM)),
    bcnTrees: req.bcnTrees !== false,
  }
}

// ─── Place presets (E-SKI, T-385j) ───────────────────────────────────────────
// A place preset is a named location with the view that suits it. Grandvalira
// opens with `?scene=grandvalira` (public/scenes/grandvalira.scene.json): the
// relief view, the ski snapshot as data layers, and avalanche slope classes.

/** Avalanche-terrain slope classes, degrees (lower bound inclusive). */
export const SLOPE_CLASSES_DEG: readonly number[] = [30, 35, 40, 45]

export const SLOPE_CLASS_COLORS: readonly string[] = ['#f5e663', '#f39c34', '#e0412b', '#8e2a8f']

/** Class index for a slope angle: -1 below 30°, 0 = 30–35, 1 = 35–40, 2 = 40–45, 3 = ≥45. */
export function slopeClass(deg: number): number {
  let c = -1
  for (let i = 0; i < SLOPE_CLASSES_DEG.length; i++) if (deg >= SLOPE_CLASSES_DEG[i]) c = i
  return c
}

/**
 * Slope angles over a regular height grid (row-major, `spacingM` apart):
 * central differences. One pass over a DEM tile already in memory.
 */
export function slopeGridDeg(heights: ArrayLike<number>, w: number, h: number, spacingM: number): Float32Array {
  const out = new Float32Array(w * h)
  const at = (x: number, y: number): number => heights[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) / ((x === 0 || x === w - 1 ? 1 : 2) * spacingM)
    const dy = (at(x, y + 1) - at(x, y - 1)) / ((y === 0 || y === h - 1 ? 1 : 2) * spacingM)
    out[y * w + x] = Math.atan(Math.hypot(dx, dy)) * 180 / Math.PI
  }
  return out
}

export interface PlacePreset {
  id: string
  name: string
  lat: number
  lon: number
  /** [west, south, east, north] degrees. */
  bbox: readonly [number, number, number, number]
  /** View preset it opens in. */
  view: ScenePresetId
  /** Shade slopes by SLOPE_CLASSES_DEG. */
  slopeClasses: boolean
  /** The scene document `?scene=<id>` opens. */
  sceneUrl: string
}

export const PLACE_PRESETS: readonly PlacePreset[] = [
  {
    id: 'grandvalira', name: 'Grandvalira (Andorra)', lat: 42.553, lon: 1.69,
    bbox: [1.55, 42.48, 1.8, 42.6], view: 'relief', slopeClasses: true,
    sceneUrl: '/scenes/grandvalira.scene.json',
  },
]

export function placePresetById(id: string): PlacePreset | null {
  return PLACE_PRESETS.find((p) => p.id === id.toLowerCase()) ?? null
}
