// ─── geo-terrain ──────────────────────────────────────────────────────────────
// Main-thread side of the 3×3 terrain patch (docs/TERRAIN_3D_IMPROVEMENT_PLAN.md):
// runs geo-terrain.worker, then assembles ONE seamless mesh in the NORMALIZED
// planar frame (same frame as the basemap tiles — parented under geoRoot, so
// it inherits placement/scale/yaw for free).
//
// Design (plan D1-D5):
//   • ONE unified height grid → ONE geometry → cracks are impossible.
//   • Heights and drape have SEPARATE lifecycles: redrape() swaps only the
//     imagery texture — that is what keeps the terrain in sync when the user
//     switches basemap providers (BUG-1).
//   • Relief is baked into vertex colours (hillshade × edge fade) — map
//     imagery already carries its own shading; scene lights would double-shade.
//   • DEM zoom is adaptive (z15 default, z14 for big models/high latitudes).
//
// Vertical convention: heights are offset by the anchor elevation, so the
// terrain surface passes through the map ground plane exactly at the anchor —
// the model base keeps sitting on the ground (plan §4.5). Scene metres map to
// normalized z through 1/(WORLD × cosφ₀).

import { demSourceFor, markDemSourceFailed } from './dem-sources'
import { missingLaser, rememberMissingLaser } from './gsi-laser'
import * as THREE from 'three'
import { WEB_MERCATOR_WORLD_M, cosLatScale, latLonToNormalized, normalizedToLatLon } from './geo-math'
import {
  terrainZoomFor, imageryZoomFor, hillshader, hypsometricColor,
  slopeColor, slopeFraction, occlusionFactor, contourFactor,
  ecosystemBlender, ecosystemMixColor, ecosystemMixGround, beltJitterM, patchMix,
  computeNormals, vertexSpacingM, clampTerrainLook, DEFAULT_TERRAIN_LOOK,
  SHADE_AMBIENT_IMAGERY, SHADE_AMBIENT_RELIEF,
} from './terrain-sampling'
import { createTerrainMaterial } from './surface-shaders'
import type { SurfaceQuality } from './osm-scene'
import { createLogger } from '../logger'
import type { GeoPlacement, MapProvider, TerrainStyle, TerrainLook } from './geo-types'
import { latticeSurfaceN, type CoarseDem } from './coarse-dem'
import { runToEnd, type Steps } from './steps'
import { sampleField, samplePatchM, type GroundSamples, type PatchSamples } from './ground-samples'
import { curveReader, nearMeshSteps, nearSplit, refineSteps, untouched, type NearGround, type NearMesh } from './ground-near'
import type { TerrainWorkerIn, TerrainWorkerOut, VectorDrape } from '../../workers/geo-terrain.worker'
import { createTerrainDetailLayer, type TerrainDetailView } from './terrain-detail-layer'
import { naturalGroundColor, natureLines, wildGround } from './natural-ground'
import { TILE_NATURE, attachNature, createNatureUniforms, natureOffset, setNatureMontane, setNatureStyle } from './natural-ground-shader'
import { isMontane, vegetationRegion } from './feature-variation'
import { WATER_BED_DEPTH_M, WATER_EDGE_DEPTH_M } from './water-bed'
import { mendBanks } from './bank-mend'
import { attachShore, shoreWall, type ShoreEdge, type ShoreMap } from './shoreline'
import { attachLevelWater, createLevelWaterUniforms, isPhotoMap, setLevelWater } from './map-water'

/**
 * Multiplier for a city drape in Presentation: light warm stone, not snow. For
 * the ready-made raster maps; our own style is painted in that stone already.
 */
const PAVEMENT_TINT = 0xb9b2a6
import { isMemoryConstrained } from '../loading/device-profile'
import { loadTileJson } from './basemap/tilejson'
import type { Provenance, ProviderRef } from './elevation/types'
import { isNetOffline } from './net-gate'

const log = createLogger('GeoTerrain')

const BUILD_TIMEOUT_MS = 60_000
const DRAPE_TIMEOUT_MS = 45_000
/** Vertex segments per patch side → 385² vertices ≈ 295k triangles (~9.5 m
 *  vertex spacing at z15 — matches the best regional DEM sources). */
const GRID_SEGMENTS = 384
/**
 * Fraction of the patch half-width over which the outer edge fades out.
 * Exported: geo-system insets the flat-basemap clipping hole by this amount
 * so the faded terrain rim overlaps the flat tiles instead of a void.
 */
export const TERRAIN_EDGE_FADE = 0.12
/**
 * THE RIM: where measured relief hands over to the flat map.
 *
 * The patch is a square of real ground set into a map that has none. Left
 * alone, its edge is wherever the land happens to be — tens of metres above or
 * below the plane around it — and the hole cut in the flat tiles shows the gap:
 * from a hillside site, a band of sky between the last hill and a map floating
 * above it.
 *
 * So the outer part of the patch eases onto the plane. From `RIM_START` (as a
 * fraction of the half-width, measured in from the edge) the relief is blended
 * toward the level of the flat map, reaching it exactly at `RIM_CONTACT`, just
 * inside the hole; beyond that the mesh dips under the tiles, so the seam is a
 * line where one surface passes below another rather than two edges that have
 * to meet. The band is drawn for continuity, not measured, and it never
 * reaches into the district the scene builds around the anchor (`keepHalfM`):
 * where the site sits near one side of the patch, the easing on that side
 * starts at the district's edge and is correspondingly steeper.
 *
 * The level it eases TO is the patch's own — `rimDatumM`, the median of the
 * ground around its edge — and geo-system moves the flat map to it. Easing to
 * the anchor's elevation instead would ring a hilltop site with a rim as high
 * as the hill: a crater, drawn around the one place being shown.
 */
const RIM_START = 0.42
const RIM_CONTACT = TERRAIN_EDGE_FADE * 1.1
/** How far under the flat tiles the outermost vertices sit, metres. */
const RIM_DIP_M = 4
/**
 * The same dip when the flat map stands on the coarse relief (WP2). There the
 * rim and the tiles follow one surface, so the dip only has to hide the two
 * grids' interpolation, not tens of metres of relief; at 4 m it would itself
 * be the visible step at the hole (≈1.2 m on the hole's line). Measured on
 * Plaça de Catalunya, 200 points of the hole's line against the worst tile
 * z13–z17 (scripts/geo/relief-measure.mjs, global DEM): 4 m → median
 * 1.34 m; 0.3 m → median 0.53 m. With the rim on the tiles' own lattice
 * surface (latticeSurfaceN) the step is the dip alone: 0.09 m at all three
 * sites, p95 0.09 m.
 */
export const RIM_DIP_COARSE_M = 0.3
/** Fraction of the contact band over which that dip is reached. */
const RIM_DIP_RAMP = 0.3
/**
 * How far under the flat tiles the patch sits at edge fraction `t` (0 at the
 * patch edge), metres. Exported so the seam can be measured on the CPU.
 */
export function rimDipM(t: number, dipM = RIM_DIP_M): number {
  return t < RIM_CONTACT ? dipM * Math.min(1, (RIM_CONTACT - t) / (RIM_CONTACT * RIM_DIP_RAMP)) : 0
}
/** The easing always has at least this much run, metres, however tight the patch. */
const RIM_MIN_EASE_M = 150
/** Half-side of the square around the anchor whose relief is never eased, metres. */
const DEFAULT_KEEP_HALF_M = 750
const UNTEXTURED_COLOR = 0x3a414d
/** Neutral base for the imagery-less "shaded relief" style. */
const SHADED_BASE_COLOR = 0xb8bec6
/** Anisotropy cap — the single biggest drape-quality win at oblique angles. */
const MAX_ANISOTROPY = 8

export interface TerrainBuildOptions {
  /** Plan-diagonal of the model (m) — drops DEM zoom for big sites (D3). */
  modelSpanM?: number | null
  /** renderer.capabilities.getMaxAnisotropy() — clamped to 8. */
  maxAnisotropy?: number
  /**
   * Half-side, metres, of the square around the anchor that the scene builds
   * on. The relief inside it is left exactly as measured (see the rim).
   */
  keepHalfM?: number
  /**
   * An elevation provider (lib/geo/elevation) for the heights. Absent = the
   * site's RGB tile source, exactly as before.
   */
  elevation?: ProviderRef | null
  /**
   * Highest ortho WMTS level the close-up squares may ask for (fidelity
   * profile, T-359a); 0 = no imagery requests. Absent = the device default.
   */
  orthoLevelCap?: number
}

/** Provenance of the last patch built from a named provider (null = the default path). */
let lastProvenance: Provenance | null = null
export function getLastTerrainProvenance(): Provenance | null {
  return lastProvenance
}

/** Normalized position and measured height, metres → the height to show. */
export type GroundCorrection = (nx: number, ny: number, measuredM: number) => number
/** Points the drawn ground may not stand above: normalized position and metres. */
export type GroundUnder = (visit: (nx: number, ny: number, maxM: number) => void) => Steps<void>

export interface TerrainPatch {
  /** Where the heights came from, when the patch was built from a named provider. */
  provenance?: Provenance | null
  group: THREE.Group
  /** Terrain elevation at the anchor (metres) — for the height-offset UI. */
  anchorElevation: number
  /**
   * Ground elevation in METRES at a normalized planar position, bilinearly
   * interpolated from the patch grid. Outside the patch it clamps to the edge.
   * Used to sit context buildings on the terrain.
   */
  sampleGroundM(nx: number, ny: number): number
  /** The elevation as it came: no street graded, no bank mended. */
  sampleSurveyM(nx: number, ny: number): number
  /**
   * Take the elevation's own river off the land beside the mapped one (bank-mend).
   * Shows with the next ground correction; true when it differs from the last one.
   */
  mendBanks(water: { key: string; levelAt: (nx: number, ny: number) => number | null; lowAt: (nx: number, ny: number) => boolean } | null): boolean
  /**
   * The same ground as data, for a worker to read (ground-samples). `version`
   * changes when the heights do; the arrays are the live ones, to be copied.
   */
  groundSamples(): PatchSamples & Pick<GroundSamples, 'version'>
  zoom: number
  centerTx: number
  centerTy: number
  /**
   * Swap the imagery drape to a new provider WITHOUT refetching the DEM.
   * Token-guarded: overlapping calls keep only the latest; safe after dispose.
   */
  redrape(provider: MapProvider | null): Promise<void>
  /** Switch visualization style (imagery / shaded relief / hypsometric / slope). */
  setStyle(style: TerrainStyle): void
  /**
   * Flat vertex colours, or procedural ground materials.
   *
   * 'detailed' only bites on the ECOSYSTEM style, and that is deliberate rather
   * than a limitation. Imagery is real photography — inventing a texture over it
   * would be a lie about the site. Hypsometric and slope are cartography, where
   * a flat readable tint IS the product. Ecosystems is already a plausible model
   * of what the ground is, so drawing it as real ground is the honest upgrade.
   */
  setQuality(quality: SurfaceQuality): void
  /** Vertical exaggeration ×k — live (scales displacement + re-bakes shading). */
  setExaggeration(k: number): void
  /**
   * Advanced look (sun, softness, occlusion, synthetic detail, contours).
   * Live: colours re-bake always; geometry re-displaces only when the synthetic
   * detail blend changes. No refetch in either case.
   */
  setLook(look: TerrainLook): void
  /**
   * Presentation only (T-364): tint the near-white basemap drape of a city to
   * a warm paving tone, so pavements and plazas do not read as snow. Montane
   * sites keep their natural-ground palette.
   */
  setPavement(on: boolean): void
  /** The ground shows the map itself, not a colour for its height or slope. */
  readonly showsMap: boolean
  /** The look's tint on the map drape — the same one the flat tiles take. */
  setTint(hex: string): void
  /**
   * Correct the measured ground where the map KNOWS better than the DEM — the
   * sand of a beach lies below its promenade wall, a step a grid of a few
   * metres smears into a ramp (beach-carve). `fn` gets each vertex's
   * normalized position and measured height (m) and returns the height to
   * show; null restores the measurement. The mesh, its shading and
   * sampleGroundM all follow, so anything sat on the ground afterwards sits on
   * the corrected one. `under` lists the surfaces it must stay below (the
   * asphalt), where a triangle of ground is wider than the step beside them.
   */
  setGroundOverride(fn: GroundCorrection | null, under?: GroundUnder | null): void
  /** The same, worked out in steps; what is on screen changes in the last one. */
  groundOverrideSteps(fn: GroundCorrection | null, under?: GroundUnder | null): Steps<void>
  /**
   * Hold the drawn mesh under the mapped water (water-bed). `level` answers with
   * the water's level in metres, or null on land. The mesh only: sampleGroundM
   * and the shading still describe the ground as it was measured.
   */
  setWaterLevel(level: ((nx: number, ny: number) => number | null) | null): void
  /**
   * End the ground at the mapped shore (shoreline): the bank keeps its height up to
   * the line and a wall goes down from it. Only while the water is on screen, or
   * there would be a hole where the ground was. Null: as `setWaterLevel` leaves it.
   */
  setShore(shore: { map: ShoreMap; edges: ReadonlyArray<ShoreEdge>; ox: number; oy: number; mToN: number; softAt?: (nx: number, ny: number) => boolean } | null): void
  /**
   * The MEASURED ground at a normalized position, metres: what `sampleGroundM`
   * would answer with no override and no rim. A correction is always worked
   * out from this, so applying one twice cannot carve twice.
   */
  sampleMeasuredM(nx: number, ny: number): number
  /**
   * Elevation, metres, of the level the patch's rim eases onto — the median of
   * the measured ground around its edge. The flat map belongs at this height
   * while the patch is up (see RIM_START).
   */
  rimDatumM: number
  /**
   * The whole city's relief, coarse (coarse-dem, WP2), or null when it could
   * not be fetched. When present the rim eases onto IT, point by point, instead
   * of onto `rimDatumM`, and `sampleGroundM` answers from it beyond the patch.
   */
  coarse: CoarseDem | null
  /** That relief as light for the ground materials (mountain-relief), where it is fine. */
  mountain: Uint8Array | null
  /** Distance between neighbouring vertices of the patch mesh, metres. */
  spacingM: number
  /** The same inside the cells the graded ground splits (ground-near). */
  nearSpacingM: number
  /**
   * The part of the patch whose relief is MEASURED, in normalized planar
   * units: the square around the anchor that the rim never eases. Outside it
   * the surface is drawn for continuity with the flat map and is not ground a
   * road can be laid on (way-clip).
   */
  measuredBox: { minNx: number; maxNx: number; minNy: number; maxNy: number }
  /**
   * Per frame: where the camera is looking and how much ground one device
   * pixel covers there. The relief repaints the map sharper around that point
   * (terrain-detail). null = the view is not on the relief.
   */
  setDetailView(view: TerrainDetailView | null): void
  /** A sharp square is arriving or fading in: draw every frame. */
  detailChanging(): boolean
  /** Dev diagnosis of the sharp close-up squares. */
  detailDebug(): unknown
  dispose(): void
}

/** Slippy tile → centred-normalized centre + size (exported for tests). */
export function tileNormalizedCenter(tx: number, ty: number, zoom: number): { nx: number; ny: number; size: number } {
  const n = Math.pow(2, zoom)
  return {
    nx: (tx + 0.5) / n - 0.5,
    ny: 0.5 - (ty + 0.5) / n, // slippy y grows south; normalized ny grows north
    size: 1 / n,
  }
}

/**
 * Build the patch for a placement. Throws on worker failure/timeout.
 * The caller owns the returned group (parent it under geoRoot) and MUST call
 * dispose() when done.
 */
/**
 * For a vector provider, the drape is painted in its own style (worker side).
 * A TileJSON failure falls back to the raster template — a drape that does
 * not match is better than an untextured patch.
 */
async function vectorDrapeFor(provider: MapProvider | null): Promise<VectorDrape | null> {
  if (!provider?.vector) return null
  try {
    const tj = await loadTileJson(provider.vector.tileJsonUrl)
    return {
      template: tj.tiles[0],
      styleId: provider.vector.styleId,
      language: (typeof document !== 'undefined' && document.documentElement.lang) || 'en',
    }
  } catch {
    return null
  }
}

/** The patch whose country the far tiles show. */
let wildOwner: object | null = null

export async function buildTerrainPatch(
  placement: GeoPlacement,
  provider: MapProvider | null,
  opts: TerrainBuildOptions = {},
): Promise<TerrainPatch> {
  // The best elevation source for the site (dem-sources.ts), never asked for
  // a zoom it does not serve: ICGC stops at 14, so a patch there is one level
  // wider and coarser — still finer than the source's own 5 m.
  const dem = demSourceFor(placement.lat, placement.lon)
  try {
    return await buildTerrainPatchFrom(dem, placement, provider, opts)
  } catch (err) {
    if (dem.id === 'terrarium') throw err
    // One regional tile failing stops the whole build; the global mosaic is
    // the fallback (dem-sources).
    log.warn(`${dem.id} unavailable, building the terrain from the global DEM:`, err instanceof Error ? err.message : err)
    markDemSourceFailed(dem.id)
    return buildTerrainPatchFrom(demSourceFor(placement.lat, placement.lon), placement, provider, opts)
  }
}

async function buildTerrainPatchFrom(
  dem: ReturnType<typeof demSourceFor>,
  placement: GeoPlacement,
  provider: MapProvider | null,
  opts: TerrainBuildOptions,
): Promise<TerrainPatch> {
  const zoom = Math.min(terrainZoomFor(placement.lat, opts.modelSpanM ?? null), dem.maxZoom)
  const imageryZoom = provider ? imageryZoomFor(zoom, provider.id, provider.maxZoom) : null
  const vector = await vectorDrapeFor(provider)

  const result = await runTerrainWorker({
    type: 'build-terrain',
    id: crypto.randomUUID(),
    lat: placement.lat,
    lon: placement.lon,
    zoom,
    dem: dem.id,
    grid: GRID_SEGMENTS,
    imageryTemplate: provider?.urlTemplate ?? null,
    imageryZoom,
    vector,
    ...(opts.elevation ? { provider: opts.elevation } : {}),
    ...(dem.id === 'gsi-dem10b' ? { noLaser: missingLaser() } : {}),
  }, BUILD_TIMEOUT_MS)
  if (result.type !== 'done') throw new Error('unexpected terrain worker reply')
  rememberMissingLaser(result.noLaser ?? [])

  lastProvenance = result.provenance ?? null
  const patch = assemblePatch(
    result, placement.lat, Math.min(MAX_ANISOTROPY, opts.maxAnisotropy ?? 1),
    latLonToNormalized(placement.lat, placement.lon), opts.keepHalfM ?? DEFAULT_KEEP_HALF_M,
    vector, opts.orthoLevelCap, isPhotoMap(provider),
  )
  patch.provenance = lastProvenance
  return patch
}

/** Most a slope facing the sun may brighten the map drape: more bleaches the paint. */
const MAX_DRAPE_LIGHT = 1.1

/** Steepness ramp needs a fixed reference; 45° reads as "cliff" on any site. */
const SLOPE_MAX_DEG = 45

// ── Assembly (single seamless mesh) ─────────────────────────────────────────────

function assemblePatch(
  data: Extract<TerrainWorkerOut, { type: 'done' }>,
  anchorLat: number,
  anisotropy: number,
  anchorN: { nx: number; ny: number } | null = null,
  keepHalfM: number = DEFAULT_KEEP_HALF_M,
  vector: VectorDrape | null = null,
  orthoLevelCap?: number,
  /** The drape is a photograph: its paving has its own colour, and so has its sea. */
  photo = false,
): TerrainPatch {
  const { zoom, grid, centerTx, centerTy, anchorElevation, heights, normals, detail, sky } = data
  const coarse = data.coarse ?? null
  const verts = grid + 1
  const metresToNormalized = 1 / (WEB_MERCATOR_WORLD_M * cosLatScale(anchorLat))
  const spacingM = vertexSpacingM(anchorLat, zoom, grid)

  const centre = tileNormalizedCenter(centerTx, centerTy, zoom)
  const patchSize = centre.size * 3

  // PlaneGeometry vertices are row-major starting at +y (north) — exactly the
  // worker's height/normal layout (row 0 = north edge).
  const geometry = new THREE.PlaneGeometry(patchSize, patchSize, grid, grid)
  const pos = geometry.attributes.position
  const nrm = geometry.attributes.normal
  const colors = new Float32Array(pos.count * 4)

  // Working buffers: `heights` stays the untouched MEASURED surface; `effective`
  // is what the mesh actually shows (measured + synthetic detail × blend).
  const effective = Float32Array.from(heights)
  const samples: PatchSamples & { version: number } = { centre, sizeN: patchSize, grid, heights: effective, coarse, near: null, version: 0 }
  let effectiveNormals = normals
  let minH = 0
  let maxH = 0
  let heightRange = 1

  const colorAttr = new THREE.BufferAttribute(colors, 4)
  geometry.setAttribute('color', colorAttr)

  const material = new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true })
  // The sharp close-up: squares of the same map repainted around the view and
  // mixed over the big texture by this material (terrain-detail).
  let baseTexelN = patchSize / 3072
  const detailLayer = createTerrainDetailLayer({
    patch: {
      minNx: centre.nx - patchSize / 2, maxNx: centre.nx + patchSize / 2,
      minNy: centre.ny - patchSize / 2, maxNy: centre.ny + patchSize / 2,
    },
    baseTexelN: () => baseTexelN,
    anisotropy,
    constrained: isMemoryConstrained(),
    orthoLevelCap,
  })
  detailLayer.attach(material)
  detailLayer.setSource(vector)
  // Open ground the map left empty, drawn as meadow/turf/rock/snow by altitude
  // and slope instead of the near-white that reads as snow (natural-ground.ts).
  const natureUniforms = createNatureUniforms(1 / metresToNormalized)
  // The drape mixes a hillshade raster into the style's paint, so empty land
  // is the background colour times a shade: match it loosely (see the shader).
  natureUniforms.uNatureLoose.value = 0.02
  setNatureStyle(natureUniforms, vector?.styleId)
  setNatureMontane(natureUniforms, isMontane(anchorLat, anchorElevation))
  natureUniforms.uTownGround.value = isMontane(anchorLat, anchorElevation) ? 0 : 1
  // A photograph has its own ground.
  const wild = photo ? { show: 0, dry: 0 } : wildGround(vegetationRegion(anchorLat, normalizedToLatLon(centre.nx, centre.ny).lon, anchorElevation))
  natureUniforms.uWildGround.value.set(wild.show, wild.dry)
  // The far hills are the same country.
  TILE_NATURE.uWildGround.value.copy(natureUniforms.uWildGround.value)
  wildOwner = natureUniforms
  attachNature(material, natureUniforms, natureOffset(centre.nx, centre.ny))
  const levelWater = createLevelWaterUniforms()
  setLevelWater(levelWater, vector?.styleId)
  attachLevelWater(material, levelWater)
  const natureLinesHere = natureLines(anchorLat)
  const natureColors = new Float32Array(pos.count * 3)
  const natureAttr = new THREE.BufferAttribute(natureColors, 3)
  geometry.setAttribute('aNature', natureAttr)
  const natureTone = new THREE.Color()
  /**
   * Built on first use: allocating its attribute costs ~2.4 MB on a 385² patch,
   * which is not worth paying for every user who never turns detail up.
   */
  let terrainMaterial: THREE.MeshStandardMaterial | null = null
  let groundAttr: THREE.BufferAttribute | null = null
  /**
   * The ecosystem belts of the CURRENT surface: tint per vertex (r, g, b),
   * and whether aGround.xyz already holds the matching make-up. A belt depends
   * on height, slope and position only — not on the sun and not on
   * exaggeration — yet it is ~80 % of a re-bake, and the exaggeration slider
   * re-bakes on every step. So it is worked out once per surface and reused
   * until `applyHeights` moves the ground. Float64, so what comes back out is
   * the exact number the bake would have computed.
   */
  let beltTint: Float64Array | null = null
  let beltTintValid = false
  let beltGroundValid = false
  // Typed loosely on purpose: the mesh swaps between the flat-colour material
  // and the procedural one, so it cannot be pinned to either.
  const mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> =
    new THREE.Mesh(geometry, material)
  mesh.position.set(centre.nx, centre.ny, 0)
  mesh.onBeforeRender = (renderer) => { detailLayer.upload(renderer) }
  // Draw above the flat basemap tiles to avoid z-fighting at elevation ≈ 0.
  mesh.renderOrder = 1

  const group = new THREE.Group()
  group.name = 'terrain-patch'
  group.add(mesh)

  // The district's finer cells (ground-near): a mesh of their own over the holes
  // they leave in the grid, in the same material. Built when the ground is
  // corrected; without a correction there is none.
  const wholeIndex = geometry.index!
  const nearCells = nearSplit(spacingM, isMemoryConstrained() ? 7 : undefined)
  let near: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>; plan: NearMesh; normals: Float32Array } | null = null
  /** How bright each vertex of the grid was baked, for the finer cells to start from. */
  const baseShade = new Float32Array(verts * verts).fill(1)

  // ── Visual state (style / exaggeration / drape — all swappable live) ──────────
  let disposed = false
  let drapeToken = 0
  /** The drape is one of our own vector styles. */
  let drawn = !!vector
  let texture: THREE.Texture | null = null
  let bitmap: ImageBitmap | null = null
  let style: TerrainStyle = 'imagery'
  let quality: SurfaceQuality = 'simple'
  let pavement = false
  const tint = new THREE.Color(1, 1, 1)
  let exaggeration = 1
  let look: TerrainLook = { ...DEFAULT_TERRAIN_LOOK }
  let groundOverride: GroundCorrection | null = null
  /** The correction `samples.near` was made with. */
  let nearOf: GroundCorrection | null = null
  let groundUnder: GroundUnder | null = null

  // The two things the rim needs per vertex: how much of the relief survives,
  // and how far the mesh sits under the flat tiles. Fixed for the life of the
  // patch. Worked in metres from the patch centre (x east, y north).
  const rimKeep = new Float32Array(verts * verts)
  const rimDipN = new Float32Array(verts * verts)
  const rimSamples: number[] = []
  const halfM = patchSize / metresToNormalized / 2
  /** Half-extent of the line where the relief has reached the flat map. */
  const contactM = halfM * (1 - RIM_CONTACT)
  const bandM = halfM * (RIM_START - RIM_CONTACT)
  // THE DISTRICT IS NOT IN THE MIDDLE. The patch is centred on a tile and the
  // anchor is wherever in that tile the site happens to be — up to half a tile
  // off, so the scene built around it can reach most of the way to one edge.
  // The ground under it is measured and stays measured: the easing starts at
  // the district's own edge on that side, and takes whatever room is left.
  const anchorX = anchorN ? (anchorN.nx - centre.nx) / metresToNormalized : 0
  const anchorY = anchorN ? (anchorN.ny - centre.ny) / metresToNormalized : 0
  const keepSpan = (a: number): [number, number] => {
    const lo = Math.max(a - keepHalfM, -contactM + RIM_MIN_EASE_M)
    const hi = Math.min(a + keepHalfM, contactM - RIM_MIN_EASE_M)
    if (lo <= hi) return [lo, hi]
    const mid = Math.min(contactM, Math.max(-contactM, a))
    return [mid, mid]
  }
  const [keepX0, keepX1] = keepSpan(anchorX)
  const [keepY0, keepY1] = keepSpan(anchorY)
  for (let j = 0; j < verts; j++) {
    for (let i = 0; i < verts; i++) {
      const idx = j * verts + i
      const t = Math.min(1 - Math.abs((2 * i) / grid - 1), 1 - Math.abs((2 * j) / grid - 1))
      const x = (i / grid - 0.5) * 2 * halfM
      const y = (0.5 - j / grid) * 2 * halfM
      const toContact = contactM - Math.max(Math.abs(x), Math.abs(y))
      const outside = Math.max(keepX0 - x, x - keepX1, keepY0 - y, y - keepY1, 0)
      const k = toContact <= 0 ? 0
        : outside <= 0 ? 1
        : Math.min(1, toContact / Math.min(toContact + outside, bandM))
      rimKeep[idx] = k * k * (3 - 2 * k)
      rimDipN[idx] = rimDipM(t, coarse ? RIM_DIP_COARSE_M : RIM_DIP_M) * metresToNormalized
      // The datum is read off the band the easing ends in: the ground that is
      // actually about to meet the map.
      if (t <= RIM_CONTACT * 2 && (i + j) % 3 === 0) rimSamples.push(heights[idx])
    }
  }
  rimSamples.sort((a, b) => a - b)
  const rimDatumM = rimSamples.length > 0 ? rimSamples[rimSamples.length >> 1] : anchorElevation
  /**
   * What the rim eases ONTO, per vertex: the city's coarse relief at that
   * point when there is one, read as the tiles draw it (latticeSurfaceN, WP2 —
   * the flat map is displaced by that same surface, so the two meet), else the single level of the edge.
   */
  const rimTarget = new Float32Array(verts * verts).fill(rimDatumM)
  /** Highest the mesh may stand at each vertex, metres; null = no open water. */
  let waterBedM: Float32Array | null = null
  let waterLevel: ((nx: number, ny: number) => number | null) | null = null
  type Shore = Parameters<TerrainPatch['setShore']>[0]
  let shore: Shore = null
  /** Height of the bank carried on over the water's side of the shore, at the vertices beside it; NaN elsewhere. */
  let bankM: Float32Array | null = null
  let wall: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null
  if (coarse) {
    const x0 = centre.nx - patchSize / 2, y0 = centre.ny + patchSize / 2, step = patchSize / grid
    for (let idx = 0; idx < verts * verts; idx++) {
      rimTarget[idx] = latticeSurfaceN(coarse, x0 + (idx % verts) * step, y0 - Math.floor(idx / verts) * step)
    }
  }

  /** Where a vertex of ground height `h` is drawn: under the water, and under the tiles at the rim. */
  function drawnZ(idx: number, h: number): number {
    const m = bankM && !Number.isNaN(bankM[idx]) ? bankM[idx] : waterBedM ? Math.min(h, waterBedM[idx]) : h
    return (m - anchorElevation) * metresToNormalized - rimDipN[idx]
  }

  /**
   * Re-displace the mesh from measured heights + the synthetic detail blend,
   * then recompute normals. Called on build and whenever `look.detail` moves —
   * normals must follow the geometry or the shading would describe a surface
   * the user is not looking at.
   */
  function applyHeights(made: CorrectedGround = runToEnd(correctSteps(groundOverride, groundUnder))): void {
    samples.version++
    minH = Infinity
    maxH = -Infinity
    for (let idx = 0; idx < verts * verts; idx++) {
      const h = made.heights[idx]
      effective[idx] = h
      if (h < minH) minH = h
      if (h > maxH) maxH = h
    }
    findBanks()
    for (let idx = 0; idx < verts * verts; idx++) {
      const h = effective[idx]
      // The dip is the mesh's alone: `effective` (and so sampleGroundM) stays
      // at the datum, which is where anything standing out there belongs.
      pos.setZ(idx, drawnZ(idx, h))
    }
    pos.needsUpdate = true
    heightRange = Math.max(1, maxH - minH) // guard: dead-flat patches

    // Always recomputed: the rim moves the surface even when nothing else
    // does, and the worker's normals describe the ground before it.
    effectiveNormals = made.normals
    beltTintValid = false
    beltGroundValid = false
    for (let idx = 0; idx < verts * verts; idx++) {
      const o = idx * 3
      // Tile-local axes (X east, Y north, Z up) ARE the plane's local axes.
      nrm.setXYZ(idx, effectiveNormals[o], effectiveNormals[o + 1], effectiveNormals[o + 2])
    }
    nrm.needsUpdate = true
    natureColors.set(made.nature)
    natureAttr.needsUpdate = true
    geometry.computeBoundingSphere()
    buildNear(made)
    buildShoreWall()
  }

  /** The vertices in the water beside dry ones: there the bank goes on, level, and the shore cuts it. */
  function findBanks(): void {
    bankM = null
    if (!shore || !waterBedM) return
    const { map, ox, oy, mToN, softAt } = shore, step = patchSize / grid
    const cell = (n: number): number => Math.min(grid - 1, Math.max(1, Math.round(n)))
    const west = cell((ox + map.x0 * mToN - centre.nx + patchSize / 2) / step), east = cell((ox + (map.x0 + map.sideM) * mToN - centre.nx + patchSize / 2) / step)
    const north = cell((centre.ny + patchSize / 2 - oy - (map.y0 + map.sideM) * mToN) / step), south = cell((centre.ny + patchSize / 2 - oy - map.y0 * mToN) / step)
    const bank = new Float32Array(verts * verts).fill(NaN)
    for (let j = north; j <= south; j++) for (let i = west; i <= east; i++) {
      const idx = j * verts + i
      if (waterBedM[idx] === Infinity) continue
      // A beach goes on down under the water by itself (beach-profile).
      if (softAt?.(centre.nx - patchSize / 2 + i * step, centre.ny + patchSize / 2 - j * step)) {
        for (let q = 0; q < 9; q++) if (waterBedM[idx + (Math.floor(q / 3) - 1) * verts + (q % 3) - 1] === Infinity) { bank[idx] = effective[idx]; break }
        continue
      }
      let sum = 0, n = 0
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const k = idx + dj * verts + di
        if (waterBedM[k] === Infinity) { sum += effective[k]; n++ }
      }
      if (n) bank[idx] = sum / n
    }
    bankM = bank
  }

  /** The ground as drawn at a point, metres: the triangles themselves, bank and finer cells included. */
  function drawnTopM(nx: number, ny: number): number | null {
    const gx = ((nx - centre.nx) / patchSize + 0.5) * grid, gy = (0.5 - (ny - centre.ny) / patchSize) * grid
    if (!(gx >= 0 && gy >= 0 && gx < grid && gy < grid)) return null
    const on = (z: (q: number) => number, a: number, w: number, u: number, v: number): number =>
      (u + v <= 1 ? z(a) + u * (z(a + 1) - z(a)) + v * (z(a + w) - z(a)) : z(a + w + 1) + (1 - u) * (z(a + w) - z(a + w + 1)) + (1 - v) * (z(a + 1) - z(a + w + 1)))
    const i = Math.floor(gx), j = Math.floor(gy), g = samples.near
    let z: number
    if (near && g && i >= g.col && j >= g.row && i < g.col + g.cols && j < g.row + g.rows && g.split[(j - g.row) * g.cols + i - g.col]) {
      nearAt ??= new Map(Array.from(near.plan.vertex, (k, q) => [k, q]))
      const W = g.cols * g.n + 1, x = (gx - g.col) * g.n, y = (gy - g.row) * g.n, fx = Math.floor(x), fy = Math.floor(y)
      const p = near.mesh.geometry.getAttribute('position')
      z = on((k) => p.getZ(nearAt!.get(k)!), fy * W + fx, W, x - fx, y - fy)
    } else z = on((k) => pos.getZ(k), j * verts + i, verts, gx - i, gy - j)
    return z / metresToNormalized + anchorElevation
  }
  let nearAt: Map<number, number> | null = null

  function buildShoreWall(): void {
    if (wall) { wall.removeFromParent(); wall.geometry.dispose(); wall.material.dispose(); wall = null }
    nearAt = null
    if (!shore) return
    const { ox, oy, mToN, softAt } = shore
    const edges = softAt ? shore.edges.filter(({ a, b }) => !softAt(ox + ((a.x + b.x) / 2) * mToN, oy + ((a.y + b.y) / 2) * mToN)) : shore.edges
    const { positions, normals: facing, colors: tones } = shoreWall(edges, (x, y) => drawnTopM(ox + x * mToN, oy + y * mToN))
    if (!positions.length) return
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = ox - centre.nx + positions[i] * mToN
      positions[i + 1] = oy - centre.ny + positions[i + 1] * mToN
      positions[i + 2] = (positions[i + 2] - anchorElevation) * metresToNormalized
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(facing, 3))
    g.setAttribute('color', new THREE.BufferAttribute(tones, 3))
    g.computeBoundingSphere()
    wall = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }))
    wall.name = 'shore-wall'
    wall.position.copy(mesh.position)
    wall.scale.copy(mesh.scale)
    wall.receiveShadow = true
    wall.raycast = () => {}
    group.add(wall)
  }

  /** Heights of the mesh again, the ground itself unchanged. */
  function redraw(): void {
    findBanks()
    for (let idx = 0; idx < effective.length; idx++) pos.setZ(idx, drawnZ(idx, effective[idx]))
    pos.needsUpdate = true
    displaceNear()
    buildShoreWall()
  }

  /** The ground as it will be drawn: every vertex, and the cells split round the streets. */
  interface CorrectedGround {
    heights: Float32Array; normals: Float32Array; nature: Float32Array
    near: { ground: NearGround; plan: NearMesh; normals: Float32Array; geometry: THREE.BufferGeometry; index: THREE.BufferAttribute } | null
  }

  function* correctSteps(correct: GroundCorrection | null, under: GroundUnder | null): Steps<CorrectedGround> {
    const step = patchSize / grid, x0 = centre.nx - patchSize / 2, y0 = centre.ny + patchSize / 2
    const drawn = new Float32Array(verts * verts)
    for (let j = 0; j < verts; j++) {
      if (correct) yield
      for (let i = 0; i < verts; i++) {
        const idx = j * verts + i, m = measuredAt(idx)
        // Row 0 is the north edge (see sampleGroundM).
        const h = correct ? correct(x0 + i * step, y0 - j * step, m) : m
        // The rim eases onto the flat map's level — see RIM_START.
        const keep = rimKeep[idx], target = rimTarget[idx]
        drawn[idx] = keep >= 1 ? h : target + (h - target) * keep
      }
    }
    if (correct) yield
    const normals = computeNormals(drawn, verts, spacingM), nature = new Float32Array(verts * verts * 3)
    for (let idx = 0; idx < verts * verts; idx++) {
      if (correct && idx % (verts * 32) === 0) yield
      const slopeDeg = (Math.acos(Math.min(1, Math.max(0, normals[idx * 3 + 2]))) * 180) / Math.PI
      const c = naturalGroundColor(drawn[idx], slopeDeg, natureLinesHere)
      natureTone.setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace)
      nature[idx * 3] = natureTone.r
      nature[idx * 3 + 1] = natureTone.g
      nature[idx * 3 + 2] = natureTone.b
    }
    if (!correct) return { heights: drawn, normals, nature, near: null }
    const cell = (m: number, up: boolean): number => Math.min(grid, Math.max(0, (up ? Math.floor : Math.ceil)((m + halfM) / spacingM)))
    const col = cell(keepX0, false), row = cell(-keepY1, false)
    const g = yield* refineSteps({
      grid, n: nearCells, col, row, cols: cell(keepX1, true) - col, rows: cell(-keepY0, true) - row,
      drawn, measured: measuredAt,
      correct: (gx, gy, m) => correct(x0 + gx * step, y0 - gy * step, m),
      under: under && ((visit) => under((nx, ny, m) => visit((nx - x0) / step, (y0 - ny) / step, m))),
    })
    yield
    return { heights: drawn, normals, nature, near: g && (yield* nearSteps(g, normals, nature)) }
  }

  const measuredAt = (idx: number): number => (mended ?? heights)[idx] + detail[idx] * look.detail
  /** The heights with the banks of the mapped water put right. */
  let mended: Float32Array | null = null
  let mendedKey = ''
  /** `measuredAt` read on curves, and a number that changes with what it reads. */
  const smoothMeasured = curveReader(measuredAt, grid)
  let fieldVersion = 0

  /** A field of the grid read between its vertices, at one of the finer ones. */
  function onGrid(k: number, g: NearGround = samples.near!): { a: number; b: number; c: number; d: number; u: number; v: number } {
    const W = g.cols * g.n + 1
    const x = g.col + (k % W) / g.n, y = g.row + Math.floor(k / W) / g.n
    const i = Math.min(grid - 1, Math.floor(x)), j = Math.min(grid - 1, Math.floor(y)), a = j * verts + i
    return { a, b: a + verts, c: a + verts + 1, d: a + 1, u: x - i, v: y - j }
  }

  /** The mesh of the cells the grid is too coarse for, all but its heights. */
  function* nearSteps(g: NearGround, gridNormals: Float32Array, gridNature: Float32Array): Steps<CorrectedGround['near']> {
    const plan = yield* nearMeshSteps(g)
    const count = plan.vertex.length, W = g.cols * g.n + 1, last = g.heights.length
    const position = new Float32Array(count * 3), uv = new Float32Array(count * 2), nature = new Float32Array(count * 3)
    const normals = new Float32Array(count * 3)
    const e = spacingM / g.n
    for (let i = 0; i < count; i++) {
      if (i % 4000 === 0) yield
      const k = plan.vertex[i], at = onGrid(k, g)
      const gx = (at.a % verts) + at.u, gy = Math.floor(at.a / verts) + at.v
      position[i * 3] = (gx / grid - 0.5) * patchSize
      position[i * 3 + 1] = (0.5 - gy / grid) * patchSize
      uv[i * 2] = gx / grid
      uv[i * 2 + 1] = 1 - gy / grid
      if (plan.rim[i]) blend3(gridNormals, at, normals, i)
      else {
        // Over a cell and its neighbours: what the light sees is the slope of
        // the graded ground, not each of its triangles.
        const w = g.heights[k - 1], x = g.heights[k + 1], nz = g.heights[Math.max(0, k - W)], sz = g.heights[Math.min(last - 1, k + W)]
        const dx = (x - w) / (2 * e), dy = (nz - sz) / (2 * e), l = Math.hypot(dx, dy, 1)
        normals[i * 3] = -dx / l; normals[i * 3 + 1] = -dy / l; normals[i * 3 + 2] = 1 / l
      }
      blend3(gridNature, at, nature, i)
    }
    const fine = new THREE.BufferGeometry()
    fine.setAttribute('position', new THREE.BufferAttribute(position, 3))
    fine.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
    fine.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    fine.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 4), 4))
    fine.setAttribute('aNature', new THREE.BufferAttribute(nature, 3))
    fine.setIndex(new THREE.BufferAttribute(plan.index, 1))
    yield
    // The grid without them. Each cell is six indices, by row.
    const src = wholeIndex.array, kept = new Uint32Array(src.length)
    let used = 0
    for (let c = 0; c < grid * grid; c++) {
      const cx = (c % grid) - g.col, cy = Math.floor(c / grid) - g.row
      if (cx >= 0 && cy >= 0 && cx < g.cols && cy < g.rows && plan.own[cy * g.cols + cx]) continue
      for (let q = 0; q < 6; q++) kept[used++] = src[c * 6 + q]
    }
    return { ground: g, plan, normals, geometry: fine, index: new THREE.BufferAttribute(kept.slice(0, used), 1) }
  }

  /** Split the cells of the district the grid is too coarse for. */
  function buildNear(made: CorrectedGround): void {
    samples.near = null
    if (near) {
      near.mesh.removeFromParent()
      near.mesh.geometry.dispose()
      near = null
      geometry.setIndex(wholeIndex)
    }
    if (!made.near) return
    const { ground: g, plan, normals, geometry: fine, index } = made.near
    samples.near = g
    nearOf = groundOverride
    const fineMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(fine, mesh.material)
    fineMesh.position.copy(mesh.position)
    fineMesh.scale.copy(mesh.scale)
    fineMesh.renderOrder = mesh.renderOrder
    group.add(fineMesh)
    near = { mesh: fineMesh, plan, normals }
    displaceNear()
    fine.computeBoundingSphere()
    geometry.setIndex(index)
  }

  function blend3(from: ArrayLike<number>, at: ReturnType<typeof onGrid>, to: Float32Array, i: number): void {
    const { a, b, c, d, u, v } = at
    for (let q = 0; q < 3; q++) {
      to[i * 3 + q] = (from[a * 3 + q] * (1 - u) + from[d * 3 + q] * u) * (1 - v) + (from[b * 3 + q] * (1 - u) + from[c * 3 + q] * u) * v
    }
  }

  /** Put the finer cells at their heights: under the water where there is some. */
  function displaceNear(): void {
    const g = samples.near
    if (!near || !g) return
    const p = near.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < near.plan.vertex.length; i++) {
      const k = near.plan.vertex[i], at = onGrid(k)
      const { a, b, c, d, u, v } = at
      // On a cell the grid draws beside them, exactly where the grid draws it.
      if (near.plan.rim[i]) {
        const z = (q: number): number => pos.getZ(q)
        p.setZ(i, u + v <= 1 ? z(a) + u * (z(d) - z(a)) + v * (z(b) - z(a)) : z(c) + (1 - u) * (z(b) - z(c)) + (1 - v) * (z(d) - z(c)))
        continue
      }
      let m = g.heights[k]
      if (waterLevel && waterBedM) {
        const step = patchSize / grid
        const l = waterLevel(centre.nx - patchSize / 2 + ((a % verts) + u) * step, centre.ny + patchSize / 2 - (Math.floor(a / verts) + v) * step)
        if (l !== null && bankM && [a, b, c, d].some((q) => waterBedM![q] === Infinity || !Number.isNaN(bankM![q]))) {
          // The cell the shore crosses: the bank as the grid carries it on.
          const z = (q: number): number => pos.getZ(q)
          p.setZ(i, u + v <= 1 ? z(a) + u * (z(d) - z(a)) + v * (z(b) - z(a)) : z(c) + (1 - u) * (z(b) - z(c)) + (1 - v) * (z(d) - z(c)))
          continue
        }
        if (l !== null) m = Math.min(m, l - (Math.min(waterBedM[a], waterBedM[b], waterBedM[c], waterBedM[d]) < l - WATER_EDGE_DEPTH_M - 0.01 ? WATER_BED_DEPTH_M : WATER_EDGE_DEPTH_M))
      }
      p.setZ(i, (m - anchorElevation) * metresToNormalized)
    }
    p.needsUpdate = true
  }

  /** The finer cells take the grid's colours, relit by their own slope. */
  function recolorNear(shadeAt: ReturnType<typeof hillshader>, level: number): void {
    if (!near) return
    const drape = style === 'imagery'
    const c4 = near.mesh.geometry.getAttribute('color') as THREE.BufferAttribute
    const ground = groundAttr?.array, fineGround = groundAttr ? new Float32Array(near.plan.vertex.length * 4) : null
    for (let i = 0; i < near.plan.vertex.length; i++) {
      const at = onGrid(near.plan.vertex[i]), { a, b, c, d, u, v } = at
      const mix = (f: ArrayLike<number>, s: number, q: number): number =>
        (f[a * s + q] * (1 - u) + f[d * s + q] * u) * (1 - v) + (f[b * s + q] * (1 - u) + f[c * s + q] * u) * v
      let lit = 1
      if (!near.plan.rim[i]) {
        let shade = shadeAt(near.normals[i * 3], near.normals[i * 3 + 1], near.normals[i * 3 + 2])
        if (drape) shade = Math.min(MAX_DRAPE_LIGHT, shade / level)
        lit = shade / Math.max(1e-3, mix(baseShade, 1, 0))
      }
      const proc = isProcedural(), k = proc ? 1 : lit
      c4.setXYZW(i, mix(colors, 4, 0) * k, mix(colors, 4, 1) * k, mix(colors, 4, 2) * k, mix(colors, 4, 3))
      if (fineGround && ground) for (let q = 0; q < 4; q++) fineGround[i * 4 + q] = mix(ground, 4, q) * (q === 3 ? lit : 1)
    }
    c4.needsUpdate = true
    if (fineGround) near.mesh.geometry.setAttribute('aGround', new THREE.BufferAttribute(fineGround, 4))
  }

  /**
   * Re-bake vertex colours: hillshade × sky-view occlusion × style tint ×
   * contour lines × edge fade. All of it rides the existing vertex-colour
   * attribute, so the material stays unlit and the map imagery is never
   * double-shaded by the scene lights (plan D5).
   */
  function recolor(): void {
    const ambient = style === 'imagery' ? SHADE_AMBIENT_IMAGERY : SHADE_AMBIENT_RELIEF
    const sun = { azimuthDeg: look.sunAzimuth, altitudeDeg: look.sunAltitude }
    const shadeAt = hillshader(sun, ambient, exaggeration, look.softness)
    // The drape goes on as flat tiles beyond the patch, and those are not
    // shaded: level ground has to come out exactly as bright here as there, or
    // the patch is a darker square on the map. So the bake says how a slope
    // DIFFERS from level ground, and level ground is 1.
    const drape = style === 'imagery'
    const level = drape ? shadeAt(0, 0, 1) : 1
    // In procedural mode the vertex colour carries the belt TONE and the light
    // moves into aGround.w, because the shader supplies the albedo and would
    // otherwise multiply a tint that already had the light baked into it.
    const proc = isProcedural()
    const ground = proc ? ensureGroundAttr().array as Float32Array : null
    const tints = proc || style === 'ecosystem' ? bakeBelts(proc) : null
    for (let j = 0; j < verts; j++) {
      for (let i = 0; i < verts; i++) {
        const idx = j * verts + i
        const o = idx * 3
        const nx = effectiveNormals[o]
        const ny = effectiveNormals[o + 1]
        const nz = effectiveNormals[o + 2]

        let shade = shadeAt(nx, ny, nz)
        if (drape) shade = Math.min(MAX_DRAPE_LIGHT, shade / level)
        baseShade[idx] = shade
        shade *= occlusionFactor(sky[idx], look.occlusion)

        let r = shade, g = shade, b = shade
        if (proc) {
          // The make-up in aGround.xyz was written by `bakeBelts`; only the
          // light (w) is this bake's to set.
          r = tints![o]; g = tints![o + 1]; b = tints![o + 2]
          ground![idx * 4 + 3] = shade * (look.contourInterval > 0
            ? contourFactor(
                effective[idx], look.contourInterval,
                (Math.hypot(nx, ny) / Math.max(1e-6, nz)) * spacingM,
              )
            : 1)
        } else if (style === 'hypsometric') {
          const tint = hypsometricColor((effective[idx] - minH) / heightRange)
          r = tint.r * shade; g = tint.g * shade; b = tint.b * shade
        } else if (style === 'slope') {
          const tint = slopeColor(slopeFraction(nz, SLOPE_MAX_DEG))
          r = tint.r * shade; g = tint.g * shade; b = tint.b * shade
        } else if (style === 'ecosystem') {
          r = tints![o] * shade; g = tints![o + 1] * shade; b = tints![o + 2] * shade
        }

        if (!proc && look.contourInterval > 0) {
          // Height change per vertex sets the line width so contours stay
          // readable on both plateaus and cliffs.
          const gradient = Math.hypot(nx, ny) / Math.max(1e-6, nz) * spacingM
          const c = contourFactor(effective[idx], look.contourInterval, gradient)
          r *= c; g *= c; b *= c
        }

        const ex = 1 - Math.abs((2 * i) / grid - 1) // 1 centre → 0 patch edge
        const ey = 1 - Math.abs((2 * j) / grid - 1)
        const alpha = Math.max(0, Math.min(1, Math.min(ex, ey) / TERRAIN_EDGE_FADE))
        const c = idx * 4
        colors[c] = r; colors[c + 1] = g; colors[c + 2] = b; colors[c + 3] = alpha
      }
    }
    colorAttr.needsUpdate = true
    if (groundAttr) groundAttr.needsUpdate = true
    recolorNear(shadeAt, level)
  }

  /**
   * Belt tints of the current surface — and, with `withGround`, its make-up
   * written into aGround.xyz — worked out only if `applyHeights` has moved the
   * ground since the last time. See `beltTint`.
   */
  function bakeBelts(withGround: boolean): Float64Array {
    const bakeGround = withGround && !beltGroundValid
    if (beltTintValid && !bakeGround) return beltTint!
    const tints = beltTint ??= new Float64Array(verts * verts * 3)
    const ground = bakeGround ? ensureGroundAttr().array as Float32Array : null
    const blend = ecosystemBlender(anchorLat)
    for (let j = 0; j < verts; j++) {
      for (let i = 0; i < verts; i++) {
        const idx = j * verts + i
        const o = idx * 3
        const nz = effectiveNormals[o + 2]
        const slopeDeg = (Math.acos(Math.min(1, Math.max(0, nz))) * 180) / Math.PI
        // Absolute elevation, not a normalized fraction: the belts are tied
        // to real metres above sea level, so a low hill must NOT be painted
        // like a high summit just because it is the highest thing nearby.
        //
        // Displace the boundary, not the terrain: a straight snow line is a
        // stronger claim about the site than a wandering one, and it is the
        // claim that is wrong. Colour and material read the SAME jittered
        // height, or the tint would stop matching what it is made of.
        const mix = blend(effective[idx] + beltJitterM(i, j), slopeDeg)
        if (!beltTintValid) {
          const tint = ecosystemMixColor(mix)
          tints[o] = tint.r; tints[o + 1] = tint.g; tints[o + 2] = tint.b
        }
        if (ground) {
          const make = patchMix(ecosystemMixGround(mix), i, j)
          const go = idx * 4
          ground[go] = make.vegetation
          ground[go + 1] = make.mineral
          ground[go + 2] = make.roughness
        }
      }
    }
    beltTintValid = true
    if (ground) beltGroundValid = true
    return tints
  }

  /** True when the patch should draw itself with real ground materials. */
  function isProcedural(): boolean {
    return quality === 'detailed' && style === 'ecosystem'
  }

  function ensureGroundAttr(): THREE.BufferAttribute {
    if (!groundAttr) {
      groundAttr = new THREE.BufferAttribute(new Float32Array(pos.count * 4), 4)
      geometry.setAttribute('aGround', groundAttr)
    }
    return groundAttr
  }

  /** Point the mesh at the right material, and that material at the right map. */
  function applyVisuals(): void {
    if (isProcedural()) {
      if (!terrainMaterial) {
        terrainMaterial = createTerrainMaterial({
          sun: { azimuthDeg: look.sunAzimuth, altitudeDeg: look.sunAltitude },
          // The pattern's only scale. Patch geometry is centred on zero, so the
          // shader can read metres straight off `position`.
          metresPerUnit: 1 / metresToNormalized,
        })
        if (shore) attachShore(terrainMaterial)
      }
      mesh.material = terrainMaterial
      if (near) near.mesh.material = terrainMaterial
      return
    }
    mesh.material = material
    if (near) near.mesh.material = material
    if (style === 'imagery' && texture) {
      material.map = texture
      material.color.set(pavement && !photo && !drawn && !isMontane(anchorLat, anchorElevation) ? PAVEMENT_TINT : 0xffffff).multiply(tint)
    } else {
      material.map = null
      material.color.set(
        style === 'hypsometric' ? 0xffffff
        : style === 'shaded' ? SHADED_BASE_COLOR
        : UNTEXTURED_COLOR, // imagery requested but no drape available
      )
    }
    material.needsUpdate = true
  }

  /**
   * Take ownership of the drape as a CANVAS, not as the ImageBitmap the worker
   * sent.
   *
   * An ImageBitmap is a one-shot resource once WebGL is involved: uploading it
   * can hand its backing store to the GPU, and every upload after that gets an
   * EMPTY texture. Nothing errors — the terrain simply stops painting, and
   * because its material is transparent the ground goes to background colour,
   * which reads as a black hole under the parks and streets that are separate
   * meshes and still draw. Measured on the Kyoto site: 31 % of the frame.
   *
   * Re-uploads are not exotic here: a style switch, an anisotropy change or any
   * other `needsUpdate` is enough. So the bitmap is drawn ONCE into a canvas we
   * own, and the canvas is what the texture reads from — canvases survive being
   * uploaded as many times as three.js likes. The bitmap is closed immediately
   * afterwards, because past this point it has told us everything it knows.
   */
  function applyDrape(next: ImageBitmap | null): void {
    texture?.dispose()
    texture = null
    if (next) {
      baseTexelN = patchSize / next.width
      const canvas = document.createElement('canvas')
      canvas.width = next.width
      canvas.height = next.height
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.drawImage(next, 0, 0)
      const tex = new THREE.CanvasTexture(ctx ? canvas : next)
      // The worker already flipped the pixels (row 0 = SOUTH edge), because
      // WebGL ignores UNPACK_FLIP_Y for ImageBitmaps. A canvas does honour it,
      // so CanvasTexture's default flipY would flip them a second time and
      // mirror the drape north–south about the patch centre: right at the
      // anchor, hundreds of metres out a kilometre away (Helsinki Cathedral
      // stood on the South Harbour, 345 m south of it).
      tex.flipY = false
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = anisotropy
      texture = tex
    }
    // Closed unconditionally: the pixels now live in a canvas we own, and a
    // bitmap kept alive past that is a megabyte nobody will read again.
    next?.close()
    bitmap?.close()
    bitmap = null
    applyVisuals()
  }

  applyDrape(data.imagery)
  applyHeights()
  recolor()
  log.debug(`patch: z${zoom}, ${verts}×${verts} verts, anchor elev ${anchorElevation.toFixed(1)} m`)

  return {
    group,
    anchorElevation,
    rimDatumM,
    coarse,
    mountain: data.mountain ?? null,
    spacingM,
    nearSpacingM: spacingM / nearCells,
    measuredBox: {
      minNx: centre.nx + keepX0 * metresToNormalized,
      maxNx: centre.nx + keepX1 * metresToNormalized,
      minNy: centre.ny + keepY0 * metresToNormalized,
      maxNy: centre.ny + keepY1 * metresToNormalized,
    },
    zoom,
    centerTx,
    centerTy,

    get showsMap() { return style === 'imagery' && texture !== null },

    sampleGroundM(nx, ny) {
      // Sample the EFFECTIVE surface (measured + any synthetic blend) so a
      // building sits on the ground the user is actually looking at.
      // Beyond the patch, the city's coarse relief (WP2); without it the edge clamps.
      const drawn = samplePatchM(samples, nx, ny)
      // On a graded street, the street: its level itself and not the triangles
      // under it, which are wider than a wall between two of them.
      if (!samples.near || !groundOverride) return drawn
      // Nor is there anything to ask where the correction did not reach.
      if (nearOf === groundOverride && untouched(samples.near, ((nx - centre.nx) / patchSize + 0.5) * grid, (0.5 - (ny - centre.ny) / patchSize) * grid)) return drawn
      const m = this.sampleMeasuredM(nx, ny), level = groundOverride(nx, ny, m)
      return level === m ? drawn : level
    },

    groundSamples: () => samples,

    sampleSurveyM(nx, ny) {
      const h = patchSize / 2
      if (coarse && (Math.abs(nx - centre.nx) > h || Math.abs(ny - centre.ny) > h)) return latticeSurfaceN(coarse, nx, ny)
      return sampleField(samples, (idx) => heights[idx], nx, ny)
    },

    mendBanks(water) {
      const key = water?.key ?? ''
      if (disposed || key === mendedKey) return false
      mendedKey = key
      const had = mended !== null
      const x0 = centre.nx - patchSize / 2, y0 = centre.ny + patchSize / 2, step = patchSize / grid
      const at = <T>(f: (nx: number, ny: number) => T) => (idx: number): T => f(x0 + (idx % verts) * step, y0 - Math.floor(idx / verts) * step)
      fieldVersion++
      mended = water && mendBanks({ heights, verts, spacingM, levelAt: at(water.levelAt), lowAt: at(water.lowAt) })
      return had || mended !== null
    },

    sampleMeasuredM(nx, ny) {
      // The same curves the finer cells are drawn on: 14 m apart, straight lines
      // between the samples made a crease of every one.
      return smoothMeasured(((nx - centre.nx) / patchSize + 0.5) * grid, (0.5 - (ny - centre.ny) / patchSize) * grid, fieldVersion * 2 + look.detail)
    },

    async redrape(provider) {
      if (disposed) return
      const token = ++drapeToken
      const imageryZoom = provider ? imageryZoomFor(zoom, provider.id, provider.maxZoom) : null
      const nextVector = await vectorDrapeFor(provider)
      const result = await runTerrainWorker({
        type: 'drape-terrain',
        id: crypto.randomUUID(),
        centerTx, centerTy, zoom,
        imageryTemplate: provider?.urlTemplate ?? null,
        imageryZoom,
        vector: nextVector,
      }, DRAPE_TIMEOUT_MS)
      if (result.type !== 'drape-done') throw new Error('unexpected drape worker reply')
      if (disposed || token !== drapeToken) {
        result.imagery?.close() // raced by a newer drape or dispose — drop it
        return
      }
      photo = isPhotoMap(provider)
      drawn = !!nextVector
      applyDrape(result.imagery)
      // The squares are the old map until this moment; from here, the new one.
      detailLayer.setSource(nextVector)
      setNatureStyle(natureUniforms, nextVector?.styleId)
      setLevelWater(levelWater, nextVector?.styleId)
      log.debug(`redraped with "${provider?.id ?? 'none'}"`)
    },

    setStyle(next) {
      if (disposed || style === next) return
      style = next
      applyVisuals()
      recolor()
    },

    setPavement(on) {
      if (disposed || pavement === on) return
      pavement = on
      applyVisuals()
    },

    setTint(hex) {
      if (disposed) return
      tint.set(hex)
      levelWater.uMapLight.value.copy(tint)
      applyVisuals()
    },

    setQuality(next) {
      if (disposed || quality === next) return
      quality = next
      applyVisuals()
      // The bake itself changes shape between the two modes, so it has to run
      // again even though nothing about the terrain or the light moved.
      recolor()
    },

    setExaggeration(k) {
      if (disposed || !Number.isFinite(k) || k <= 0) return
      exaggeration = k
      if (near) near.mesh.scale.z = k
      if (wall) wall.scale.z = k
      mesh.scale.z = k // displacement is around z=0 = the anchor plane — live
      recolor()        // re-bake shading for the steeper apparent gradients
    },

    setLook(next) {
      if (disposed) return
      const clamped = clampTerrainLook(next)
      const detailChanged = clamped.detail !== look.detail
      look = clamped
      // Geometry only moves when the synthetic blend changes; everything else
      // is a colour re-bake, which is why the sun slider feels instant.
      if (detailChanged) applyHeights()
      recolor()
      // Nothing to re-aim here any more: the procedural surface is lit by the
      // scene and by the sky environment, and geo-system rebuilds that sky when
      // the sun moves.
    },

    setGroundOverride(fn, under = null) {
      runToEnd(this.groundOverrideSteps(fn, under))
    },

    *groundOverrideSteps(fn, under = null) {
      const made = yield* correctSteps(fn, under)
      if (disposed) return
      groundOverride = fn
      groundUnder = under
      yield
      applyHeights(made)
      recolor()
    },

    setWaterLevel(level) {
      if (disposed || (!level && !waterBedM)) return
      waterBedM = null
      waterLevel = level
      if (level) {
        const x0 = centre.nx - patchSize / 2, y0 = centre.ny + patchSize / 2, step = patchSize / grid
        const wet = new Float32Array(verts * verts).fill(Infinity)
        for (let idx = 0; idx < wet.length; idx++) {
          const l = level(x0 + (idx % verts) * step, y0 - Math.floor(idx / verts) * step)
          if (l !== null) wet[idx] = l
        }
        // Beside a shore only just under: the cell between would tilt the bank.
        const bed = new Float32Array(wet.length)
        for (let k = 0; k < wet.length; k++) bed[k] = wet[k] - WATER_EDGE_DEPTH_M
        for (let j = 1; j < grid; j++) for (let i = 1; i < grid; i++) {
          const k = j * verts + i
          if (wet[k] < Infinity && wet[k - 1] < Infinity && wet[k + 1] < Infinity
            && wet[k - verts] < Infinity && wet[k + verts] < Infinity) bed[k] = wet[k] - WATER_BED_DEPTH_M
        }
        waterBedM = bed
      }
      redraw()
    },

    setShore(next) {
      if (disposed || shore === next) return
      shore = next
      // On first use: ground that ends nowhere keeps the cheaper shader.
      if (next) { attachShore(material); if (terrainMaterial) attachShore(terrainMaterial) }
      redraw()
    },

    setDetailView(view) {
      if (disposed) return
      // Only where the relief shows the map: a hypsometric or procedural
      // ground has no map to sharpen.
      const shown = style === 'imagery' && texture !== null && !isProcedural()
      detailLayer.update(shown ? view : null, performance.now())
    },

    detailChanging() { return detailLayer.changing(performance.now()) },

    detailDebug() { return detailLayer.debug() },

    dispose() {
      disposed = true
      // The next patch may have set its own already.
      if (wildOwner === natureUniforms) { TILE_NATURE.uWildGround.value.set(0, 0); wildOwner = null }
      drapeToken++
      group.removeFromParent()
      group.clear()
      geometry.dispose()
      near?.mesh.geometry.dispose()
      near = null
      wall?.geometry.dispose()
      wall?.material.dispose()
      wall = null
      material.dispose()
      detailLayer.dispose()
      terrainMaterial?.dispose()
      terrainMaterial = null
      beltTint = null
      texture?.dispose()
      bitmap?.close()
      texture = null
      bitmap = null
    },
  }
}

// ── Worker runner (UUID correlation + watchdog, ids-runner pattern) ─────────────

function runTerrainWorker(message: TerrainWorkerIn, timeoutMs: number): Promise<TerrainWorkerOut> {
  return new Promise<TerrainWorkerOut>((resolve, reject) => {
    const worker = new Worker(new URL('../../workers/geo-terrain.worker.ts', import.meta.url), { type: 'module' })

    let timer: ReturnType<typeof setTimeout> | null = null
    const done = (fn: () => void): void => {
      if (timer !== null) clearTimeout(timer)
      fn()
      worker.terminate()
    }
    timer = setTimeout(
      () => done(() => reject(new Error(`terrain worker timed out after ${timeoutMs / 1000}s`))),
      timeoutMs,
    )

    worker.onmessage = (e: MessageEvent<TerrainWorkerOut>): void => {
      const m = e.data
      if (!m || m.id !== message.id) return
      if (m.type === 'error') done(() => reject(new Error(m.message || 'terrain worker failed')))
      else done(() => resolve(m))
    }
    worker.onerror = (e): void => done(() => reject(new Error(e.message || 'terrain worker error')))

    worker.postMessage({ ...message, offline: isNetOffline() })
  })
}
