// ─── ski-ground ───────────────────────────────────────────────────────────────
// Snow-season ground for the Grandvalira twin: a terrain-following mesh over the
// land-cover bounds, textured with the winter ground image baked by
// scripts/ski/landcover.py (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0: forest
// keeps its dark canopy, open ground turns to snow, mapped rock stays grey) and
// shaded per vertex by slope and aspect: a low winter sun from the south-east,
// colder north faces, and rock showing through on slopes over ~35°.
//
// The shading maths is pure and tested; buildSkiGround glues it to the viewer.

import * as THREE from 'three'
import { setExtraAttributions } from '../geo/extra-attributions'
import { attachSkiGround } from './ski-ground-shader'
import {
  buildCorridors, createVegetationLayer, LANDCOVER_URL, linesOfGeoJson, loadLandcoverGrid, localFrame, parseLandcoverMeta,
  planVegetation, toLocal, VEGETATION_CAPS, VEGETATION_CONFIG, type BuiltVegetation, type Species,
} from './ski-vegetation'

// ── Pure ──────────────────────────────────────────────────────────────────────

export interface GroundShadeInput {
  /** Unit surface normal, Y up, scene axes. */
  nx: number; ny: number; nz: number
  /** Unit vector pointing north in the scene's XZ plane. */
  northX: number; northZ: number
}

/** Low winter sun: azimuth 160° (SSE), 25° up. */
const SUN_AZ = (160 * Math.PI) / 180
const SUN_EL = (25 * Math.PI) / 180

/** RGB multiplier (0..~1.1) for one vertex: hillshade × cold north tint × rock on steep faces. */
export function groundShade(i: GroundShadeInput, rockSlopeDeg: number = VEGETATION_CONFIG.rockSlopeDeg): [number, number, number] {
  // East = north rotated −90° about Y (north (0,−1) → east (1,0)).
  const ex = -i.northZ; const ez = i.northX
  const sx = Math.cos(SUN_EL) * (Math.cos(SUN_AZ) * i.northX + Math.sin(SUN_AZ) * ex)
  const sz = Math.cos(SUN_EL) * (Math.cos(SUN_AZ) * i.northZ + Math.sin(SUN_AZ) * ez)
  const sy = Math.sin(SUN_EL)
  const lambert = Math.max(0, i.nx * sx + i.ny * sy + i.nz * sz)
  const shade = 0.5 + 0.62 * lambert
  const slope = (Math.acos(Math.min(1, Math.max(-1, i.ny))) * 180) / Math.PI
  // Facing north (normal's horizontal part along north): bluish, colder snow.
  const hx = i.nx; const hz = i.nz; const hl = Math.hypot(hx, hz)
  const northness = hl > 1e-6 ? (hx * i.northX + hz * i.northZ) / hl : 0
  const cold = Math.max(0, northness) * Math.min(1, slope / 25)
  let r = shade * (1 - 0.06 * cold); let g = shade * (1 - 0.03 * cold); const b = shade * (1 + 0.03 * cold)
  // Rock through the snow: 0 below rockSlopeDeg−5, full grey-brown by +10.
  const rock = THREE.MathUtils.smoothstep(slope, rockSlopeDeg - 5, rockSlopeDeg + 10)
  r = r * (1 - rock) + r * 0.48 * rock
  g = g * (1 - rock) + g * 0.46 * rock
  return [r, g, b * (1 - rock) + b * 0.44 * rock]
}

/**
 * Fill unknown cells of a row-major grid from known neighbours: a forward and a
 * backward sweep along rows, then along columns. Known cells are untouched.
 * A grid with no known cell stays as it is.
 */
export function fillGaps(h: Float32Array, known: Uint8Array, w: number, rowsN: number): void {
  const have = Uint8Array.from(known)
  const pass = (start: number, stride: number, count: number) => {
    let last = -1
    for (let i = 0; i < count; i++) { const k = start + i * stride; if (have[k]) last = k; else if (last >= 0) { h[k] = h[last]; have[k] = 1 } }
    last = -1
    for (let i = count - 1; i >= 0; i--) { const k = start + i * stride; if (have[k]) last = k; else if (last >= 0) { h[k] = h[last]; have[k] = 1 } }
  }
  for (let j = 0; j < rowsN; j++) pass(j * w, 1, w)
  for (let i = 0; i < w; i++) pass(i, w, rowsN)
}

// ── Runtime ───────────────────────────────────────────────────────────────────

/**
 * Fraction of the eye distance the drape (and everything standing on it) is
 * pulled toward the eye — the ground-depth-nudge.ts trick with a larger factor
 * (theirs is 0.002). The map's displaced terrain tiles use a finer DEM than
 * groundAtWorld (coarser far away: hollows fill up by tens of metres), so they
 * bulge through a lifted drape; a proportional pull keeps the drape on top. Everything on the
 * drape gets the same pull, so their order among themselves is unchanged.
 */
export const SKI_EYE_NUDGE = 0.012
const SKI_NUDGE_GLSL = '\nif ( projectionMatrix[ 2 ][ 3 ] != 0.0 ) '
  + `gl_Position = projectionMatrix * vec4( mvPosition.xyz * ${(1 - SKI_EYE_NUDGE).toFixed(6)}, 1.0 );\n`

function skiNudge<M extends THREE.Material>(material: M): M {
  if (material.userData.skiNudge) return material
  const previous = material.onBeforeCompile
  const previousKey = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>${SKI_NUDGE_GLSL}`)
  }
  material.customProgramCacheKey = () => `${previousKey()}|ski-nudge`
  material.userData.skiNudge = true
  material.needsUpdate = true
  return material
}

/** Distances (m) over which the drape fades from snow-lit to its imagery colours. */
export const NEAR_SNOW_M = [250, 1400] as const

/**
 * Close to the eye, lighten the drape's dark texels toward snow. The 2016
 * winter mosaic paints forests as dark blotches (~20 m pixels), which reads as
 * forest from afar but as a black floor under the instanced trees up close,
 * where the trees themselves carry the darkness. Dark texels are lifted most;
 * bright snow is unchanged, and beyond NEAR_SNOW_M[1] the imagery is as is.
 */
function nearSnow<M extends THREE.Material>(material: M): M {
  const previous = material.onBeforeCompile
  const previousKey = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.vertexShader = 'varying float vSkiEyeDist;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSkiEyeDist = -mvPosition.z;')
    shader.fragmentShader = 'varying float vSkiEyeDist;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    float nearK = 1.0 - smoothstep(${NEAR_SNOW_M[0].toFixed(1)}, ${NEAR_SNOW_M[1].toFixed(1)}, vSkiEyeDist);
    float darkK = 1.0 - dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.92, 0.95), nearK * 0.7 * darkK);
  }`)
  }
  material.customProgramCacheKey = () => `${previousKey()}|ski-near-snow`
  return material
}

/** Let the drape carry the painted pistes; its imagery stays the snow round them. */
function paintable(material: THREE.MeshBasicMaterial): void {
  const previous = material.onBeforeCompile
  const previousKey = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.vertexShader = 'varying vec3 vSkiWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSkiWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
    shader.fragmentShader = 'varying vec3 vSkiWorld;\n' + shader.fragmentShader
  }
  material.customProgramCacheKey = () => `${previousKey()}|ski-paintable`
  attachSkiGround(material, { world: 'vSkiWorld', before: '#include <opaque_fragment>', keepBase: 1 })
}

export interface GroundHost {
  sceneOfLatLon(lat: number, lon: number): { x: number; z: number } | null
  groundAtWorld(x: number, z: number): number | null
  getNorthDirection(): { x: number; y: number; z: number }
}

export interface BuiltGround {
  mesh: THREE.Mesh
  /** Re-read the terrain under the drape if it changed (finer DEM tiles arrive as the camera moves). True when it did. */
  refreshIfChanged(): boolean
  /** Height (scene y) of the drawn drape at a scene point, lift included; null outside it. */
  heightAt(x: number, z: number): number | null
  dispose(): void
}

/**
 * Bilinear height of a (cols+1)×(rows+1) vertex grid (xyz per vertex, row-major)
 * at a scene point. The grid's lon/lat lines project to a near-affine lattice:
 * invert the affine of its corners, then interpolate the four vertices. Null outside.
 */
export function gridHeightAt(pos: ArrayLike<number>, cols: number, rows: number, x: number, z: number): number | null {
  const W = cols + 1
  const x0 = pos[0]; const z0 = pos[2]
  const ax = pos[cols * 3] - x0; const az = pos[cols * 3 + 2] - z0
  const bx = pos[rows * W * 3] - x0; const bz = pos[rows * W * 3 + 2] - z0
  const det = ax * bz - az * bx
  if (!det) return null
  const px = x - x0; const pz = z - z0
  const u = (px * bz - pz * bx) / det; const v = (ax * pz - az * px) / det
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) return null
  const fi = u * cols; const fj = v * rows
  const i = Math.min(cols - 1, Math.floor(fi)); const j = Math.min(rows - 1, Math.floor(fj))
  const tx = fi - i; const tz = fj - j
  const y = (ii: number, jj: number) => pos[(jj * W + ii) * 3 + 1]
  return (y(i, j) * (1 - tx) + y(i + 1, j) * tx) * (1 - tz) + (y(i, j + 1) * (1 - tx) + y(i + 1, j + 1) * tx) * tz
}

/** Mesh over [w, s, e, n], `cols`×`rows` cells, lifted `liftM` above the terrain (like the NDSI overlay). */
export async function buildSkiGround(host: GroundHost, imageUrl: string, bounds: readonly [number, number, number, number], opts: { cols?: number; rows?: number; liftM?: number } = {}): Promise<BuiltGround> {
  const tex = await new THREE.TextureLoader().loadAsync(imageUrl)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const cols = opts.cols ?? 320; const rows = opts.rows ?? 210; const lift = opts.liftM ?? 2
  const [w, s, e, n] = bounds
  const nv = (cols + 1) * (rows + 1)
  const pos = new Float32Array(nv * 3)
  const uv = new Float32Array(nv * 2)
  const col = new Float32Array(nv * 3)
  const ground = new Float32Array(nv)
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const k = j * (cols + 1) + i
    const v = host.sceneOfLatLon(n - (n - s) * (j / rows), w + (e - w) * (i / cols))
    pos[k * 3] = v?.x ?? 0; pos[k * 3 + 2] = v?.z ?? 0
    uv[k * 2] = i / cols; uv[k * 2 + 1] = 1 - j / rows
  }
  const nd = host.getNorthDirection()
  const nl = Math.hypot(nd.x, nd.z) || 1
  const a = new THREE.Vector3(); const b = new THREE.Vector3(); const nrm = new THREE.Vector3()
  // groundAtWorld only answers over the map's terrain patch (3×3 tiles around the
  // camera, finer as it gets closer). Outside it, keep what we had; on the first
  // pass fill the gaps from the nearest known height along the row, then column.
  const known = new Uint8Array(nv)
  const sample = () => {
    for (let k = 0; k < nv; k++) {
      const g = host.groundAtWorld(pos[k * 3], pos[k * 3 + 2])
      if (g == null) continue
      ground[k] = g; known[k] = 1
    }
    fillGaps(ground, known, cols + 1, rows + 1)
    for (let k = 0; k < nv; k++) pos[k * 3 + 1] = ground[k] + lift
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i
      const kl = j * (cols + 1) + Math.max(0, i - 1); const kr = j * (cols + 1) + Math.min(cols, i + 1)
      const ku = Math.max(0, j - 1) * (cols + 1) + i; const kd = Math.min(rows, j + 1) * (cols + 1) + i
      a.set(pos[kr * 3] - pos[kl * 3], ground[kr] - ground[kl], pos[kr * 3 + 2] - pos[kl * 3 + 2])
      b.set(pos[kd * 3] - pos[ku * 3], ground[kd] - ground[ku], pos[kd * 3 + 2] - pos[ku * 3 + 2])
      nrm.crossVectors(b, a).normalize()
      if (nrm.y < 0) nrm.negate()
      const [r, g, bl] = groundShade({ nx: nrm.x, ny: nrm.y, nz: nrm.z, northX: nd.x / nl, northZ: nd.z / nl })
      col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = bl
    }
  }
  sample()
  // A fixed spread of probe vertices tells whether the terrain under the drape moved.
  const probes = Array.from({ length: 400 }, (_, i) => Math.floor(((i * 2654435761) >>> 0) % nv))
  const idx = new Uint32Array(cols * rows * 6)
  let t = 0
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = j * (cols + 1) + i; const q = p + 1; const r = p + cols + 1; const d = r + 1
    idx[t++] = p; idx[t++] = r; idx[t++] = q; idx[t++] = q; idx[t++] = r; idx[t++] = d
  }
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geom.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geom.setIndex(new THREE.BufferAttribute(idx, 1))
  geom.computeBoundingSphere()
  // Nudged (SKI_EYE_NUDGE) so the lift keeps winning against the map's terrain far away.
  const mat = skiNudge(nearSnow(new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })))
  // The pistes are painted on the drape's own surface, over its imagery (ski-pistes.ts).
  paintable(mat)
  const mesh = new THREE.Mesh(geom, mat)
  mesh.name = 'ski-ground'
  mesh.renderOrder = 0
  return {
    mesh,
    refreshIfChanged() {
      let moved = 0
      for (const k of probes) { const g = host.groundAtWorld(pos[k * 3], pos[k * 3 + 2]); if (g != null) moved += Math.abs(g - ground[k]) }
      if (moved / probes.length < 0.25) return false
      sample()
      geom.getAttribute('position').needsUpdate = true
      geom.getAttribute('color').needsUpdate = true
      geom.computeBoundingSphere()
      return true
    },
    heightAt: (x, z) => gridHeightAt(pos, cols, rows, x, z),
    dispose: () => { mesh.removeFromParent(); geom.dispose(); mat.dispose(); tex.dispose() },
  }
}

/**
 * Give everything that stands on the drape the same depth nudge as the drape
 * itself, so a 4 m lift over it stays a 4 m lift at any distance.
 */
export function nudgeOnDrape(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material
    for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
      skiNudge(mat)
    }
  })
}

// ── Map tiles under the drape ─────────────────────────────────────────────────

/** Inset of the map-tile hole from the drape edge, metres (the drape overlaps the seam). */
export const MAP_HOLE_INSET_M = 60

/**
 * Edge lines (nx, nz, d) of a convex quad in the scene plane, inset by `insetM`,
 * such that a point is inside when nx·x + nz·z + d ≥ 0 for all four.
 */
export function quadEdges(quad: ReadonlyArray<{ x: number; z: number }>, insetM: number): THREE.Vector3[] {
  let area = 0
  for (let i = 0; i < quad.length; i++) { const a = quad[i]; const b = quad[(i + 1) % quad.length]; area += a.x * b.z - b.x * a.z }
  const sign = area >= 0 ? 1 : -1
  return quad.map((a, i) => {
    const b = quad[(i + 1) % quad.length]
    const dx = b.x - a.x; const dz = b.z - a.z; const len = Math.hypot(dx, dz) || 1
    // Inward normal of edge a→b.
    const nx = (-dz / len) * sign; const nz = (dx / len) * sign
    return new THREE.Vector3(nx, nz, -(nx * a.x + nz * a.z) - insetM)
  })
}

export function insideEdges(edges: readonly THREE.Vector3[], x: number, z: number): boolean {
  return edges.every((e) => e.x * x + e.y * z + e.z >= 0)
}

/**
 * Cut the drape's footprint out of the map's terrain tiles. On phones the map
 * keeps coarse tiles near the camera (a 9×9 grid over 7 km): their chords
 * stand tens of metres above the valley floors and hid the winter drape, the
 * runs and the plants under a flat sheet of map (Grau Roig at 375 px). Inside
 * the footprint the drape is the ground, so the tiles are discarded there; the
 * map outside is untouched. New tiles are patched as they load (from the
 * drape's onBeforeRender). Uniforms are shared: dispose() turns every patched
 * tile back on without recompiling.
 */
export function createMapHole(scene: THREE.Scene, quad: ReadonlyArray<{ x: number; z: number }>, insetM = MAP_HOLE_INSET_M): { patch(): number; dispose(): void } {
  const edges = quadEdges(quad, insetM)
  const uniforms = { uSkiHoleOn: { value: 1 }, uSkiHoleEdges: { value: edges } }
  const patched = new WeakSet<THREE.Material>()
  const patchMaterial = (material: THREE.Material) => {
    patched.add(material)
    const previous = material.onBeforeCompile
    const previousKey = material.customProgramCacheKey.bind(material)
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer)
      shader.uniforms.uSkiHoleOn = uniforms.uSkiHoleOn
      shader.uniforms.uSkiHoleEdges = uniforms.uSkiHoleEdges
      shader.vertexShader = 'varying vec2 vSkiHoleXZ;\n' + shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvSkiHoleXZ = (modelMatrix * vec4(transformed, 1.0)).xz;')
      shader.fragmentShader = 'uniform float uSkiHoleOn;\nuniform vec3 uSkiHoleEdges[4];\nvarying vec2 vSkiHoleXZ;\n'
        + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (uSkiHoleOn > 0.5) {
    bool inside = true;
    for (int i = 0; i < 4; i++) inside = inside && dot(uSkiHoleEdges[i].xy, vSkiHoleXZ) + uSkiHoleEdges[i].z >= 0.0;
    if (inside) discard;
  }`)
    }
    material.customProgramCacheKey = () => `${previousKey()}|ski-hole`
    material.needsUpdate = true
  }
  let disposed = false
  return {
    patch() {
      if (disposed) return 0
      const root = scene.getObjectByName('basemap-engine')
      let n = 0
      root?.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (m && !patched.has(m)) { patchMaterial(m); n++ }
      })
      return n
    },
    dispose() { disposed = true; uniforms.uSkiHoleOn.value = 0 },
  }
}

// ── Scenery (ground + vegetation, kept around the camera) ─────────────────────

export interface SceneryGeo extends GroundHost {
  isActive(): boolean
  geoOfScenePoint(p: THREE.Vector3, onTerrain: boolean): { lat: number; lon: number; elevationM: number | null } | null
}

export interface SceneryView {
  scene: THREE.Scene
  requestRender(): void
  getView(): { position: THREE.Vector3; target: THREE.Vector3 }
}

export interface SceneryStats {
  trees: number; scrub: number; rocks: number
  bySpecies: Record<Species, number>
  candidates: number
  planMs: number
  ground: boolean
}

/** Lift of the ground mesh above the base terrain; the ski layer and the plants sit on top of it. */
export const GROUND_LIFT_M = 3

/**
 * Ground drape + vegetation for the ski twin. Re-plans the vegetation when the
 * camera focus moves (polled; a few ms for ~12k instances).
 */
export class SkiScenery {
  private ground: BuiltGround | null = null
  private veg: BuiltVegetation | null = null
  private hole: ReturnType<typeof createMapHole> | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private last: { x: number; y: number; near: number } | null = null
  private disposed = false
  stats: SceneryStats | null = null
  attribution: string[] = []

  constructor(private readonly opts: { lowMemory: boolean; capScale: number; onGroundChanged?: () => void }) {}

  get groundLiftM(): number { return this.ground ? GROUND_LIFT_M : 0 }

  /** Height of the drawn ground drape (lift included) at a scene point; null without a drape or outside it. */
  heightAt(x: number, z: number): number | null { return this.ground?.heightAt(x, z) ?? null }

  async build(geo: SceneryGeo, view: SceneryView, runsUrl: string, liftsUrl: string): Promise<boolean> {
    const metaRes = await fetch(LANDCOVER_URL)
    if (!metaRes.ok) return false
    const meta = parseLandcoverMeta(await metaRes.json(), LANDCOVER_URL)
    if (!meta || this.disposed) return false
    const [grid, runs, lifts] = await Promise.all([
      loadLandcoverGrid(meta),
      fetch(runsUrl).then((r) => r.json()).catch(() => null),
      fetch(liftsUrl).then((r) => r.json()).catch(() => null),
    ])
    if (this.disposed || !geo.isActive()) return false
    const lo = this.opts.lowMemory
    let ground: BuiltGround | null = null
    if (meta.groundUrl) {
      ground = await buildSkiGround(geo, meta.groundUrl, meta.bounds, { cols: lo ? 256 : 512, rows: lo ? 168 : 336, liftM: GROUND_LIFT_M })
        .catch((e) => { console.warn('[ski] ground:', e); return null })
    }
    if (this.disposed) { ground?.dispose(); return false }
    this.ground = ground
    if (ground) {
      view.scene.add(ground.mesh)
      const [w0, s0, e0, n0] = meta.bounds
      const corners = [[w0, s0], [e0, s0], [e0, n0], [w0, n0]].map(([lon, lat]) => geo.sceneOfLatLon(lat, lon))
      if (corners.every(Boolean)) {
        const hole = createMapHole(view.scene, corners as Array<{ x: number; z: number }>)
        this.hole = hole
        hole.patch()
        // Tiles load between frames: patch them before the frame they first draw in.
        ground.mesh.onBeforeRender = () => { hole.patch() }
      }
    }
    const caps = {
      trees: Math.round(VEGETATION_CAPS.trees * this.opts.capScale),
      scrub: Math.round(VEGETATION_CAPS.scrub * this.opts.capScale),
      rocks: Math.round(VEGETATION_CAPS.rocks * this.opts.capScale),
    }
    const veg = createVegetationLayer(caps)
    this.veg = veg
    if (ground) nudgeOnDrape(veg.group)
    view.scene.add(veg.group)
    const [w, s, e, n] = meta.bounds
    const frame = localFrame((w + e) / 2, (s + n) / 2)
    const corridors = buildCorridors([...linesOfGeoJson(runs), ...linesOfGeoJson(lifts)], frame, VEGETATION_CONFIG.corridorM)
    const lift = ground ? GROUND_LIFT_M : 0
    const proj = {
      project: (lon: number, lat: number) => geo.sceneOfLatLon(lat, lon),
      groundAt: (x: number, z: number) => { const g = geo.groundAtWorld(x, z); return g == null ? null : g + lift },
    }
    const probe = new THREE.Vector3()
    const terrain = {
      elevationM(lon: number, lat: number) {
        const v = geo.sceneOfLatLon(lat, lon)
        if (!v) return null
        return geo.geoOfScenePoint(probe.set(v.x, geo.groundAtWorld(v.x, v.z) ?? 0, v.z), true)?.elevationM ?? null
      },
    }
    this.attribution = [meta.attribution, ...(ground && meta.groundAttribution ? [meta.groundAttribution] : [])]
    setExtraAttributions('ski-scenery', this.attribution)
    const tick = () => {
      if (this.disposed || !geo.isActive()) return
      const v = view.getView()
      // Full detail centred between the target and the ground under the camera (nearer the
      // camera): in an oblique view the foreground is where single trees can be seen.
      probe.set(v.target.x + (v.position.x - v.target.x) * 0.6, v.target.y, v.target.z + (v.position.z - v.target.z) * 0.6)
      const g = geo.geoOfScenePoint(probe, false)
      if (!g) return
      const [fx, fy] = toLocal(frame, g.lon, g.lat)
      const near = Math.min(4000, Math.max(250, v.position.distanceTo(v.target) * 0.5))
      // Finer terrain arrived under the drape: re-sample it and re-seat the plants.
      if (ground?.refreshIfChanged()) { this.last = null; this.opts.onGroundChanged?.() }
      const l = this.last
      if (l && Math.hypot(fx - l.x, fy - l.y) < near * 0.25 && Math.abs(near - l.near) / l.near < 0.3) return
      this.last = { x: fx, y: fy, near }
      const t0 = performance.now()
      const plan = planVegetation({ grid, corridors, frame, terrain, focus: { x: fx, y: fy }, nearM: near, caps })
      veg.update(plan, proj)
      this.stats = { ...veg.stats, bySpecies: { ...veg.stats.bySpecies }, candidates: plan.candidates, planMs: Math.round(performance.now() - t0), ground: !!ground }
      view.requestRender()
    }
    tick()
    this.timer = setInterval(tick, 700)
    if (import.meta.env.DEV) (globalThis as Record<string, unknown>).__ifcSkiScenery = { scenery: this, terrain, grid }
    view.requestRender()
    return true
  }

  dispose(): void {
    this.disposed = true
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.hole?.dispose(); this.hole = null
    setExtraAttributions('ski-scenery', null)
    const g = globalThis as Record<string, unknown>
    if ((g.__ifcSkiScenery as { scenery?: unknown } | undefined)?.scenery === this) delete g.__ifcSkiScenery
    this.ground?.dispose(); this.ground = null
    this.veg?.dispose(); this.veg = null
  }
}
