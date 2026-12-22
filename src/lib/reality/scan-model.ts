// ─── Scan model runtime: the clean model on its scan ──────────────────────────
// Loads a companion `model.glb` (see scan-model-meta.ts), dresses it in the
// clip's clay with crisp edges, hangs it under the scan it was derived from
// (capture, splat or point cloud) so it follows that scan's placement, and
// registers it for cinematics under the 'model' role.
//
// Lazy-loaded from App's drop path; nothing here reaches the entry chunk.

import * as THREE from 'three'
import { registerCinematicLayer, type Fadeable } from '../cinematic/tracks'
import { CINEMATIC_IFC_LOOK } from '../cinematic/look'
import { getRealityLayers, onRealityLayersChange } from './import'
import { getSplatLayer } from '../splat/splat-registry'
import { useSplatStore } from '../../stores/splatStore'
import { usePointCloudStore } from '../../stores/pointCloudStore'
import { parseScanModelMeta, revealCutHeight, scanModelLocalMatrix, scanModelOpacity, type ScanModelMeta, type ScanModelPair } from './scan-model-meta'

/** Which scan a model hangs under, in the layer inspector's terms. */
export interface ScanModelTarget { kind: 'capture' | 'splat' | 'cloud'; id: string }

export interface ScanModelEntry {
  id: string
  name: string
  meta: ScanModelMeta
  target: ScanModelTarget
  shown: boolean
  seeThrough: boolean
}

export interface ScanModelHost {
  requestRender(): void
  renderer?: THREE.WebGLRenderer | null
  pointClouds?(): { cloudFrame(id: string): { root: THREE.Object3D; origin: { x: number; y: number; z: number } } | null } | null
}

/** Edge colour on the clay faces: dark enough to draw the solids crisply on black. */
export const SCAN_MODEL_EDGE_COLOR = 0x3b3935
/** Edges between faces bent less than this are not drawn (flat walls stay clean). */
export const SCAN_MODEL_EDGE_ANGLE = 25
/** See-through: after the scan's own layers (splats, points), so the translucent model reads over the scan. */
export const SCAN_MODEL_RENDER_ORDER = 20
/**
 * Solid: before every transparent layer (splat 0, living points 0, the floor
 * grid 0, a translucent cloud -1). The model writes depth first, so the grid
 * stays under it and scan content in front of it still draws in front.
 */
export const SCAN_MODEL_SOLID_RENDER_ORDER = -5

/**
 * How far the solid model is pulled towards the camera, as a fraction of its
 * box diagonal. The model was fitted on the scan's own surfaces: without the
 * nudge a splat's gaussians and a clip's point discs on those surfaces would
 * speckle its faces; with it only content clearly in front (trees, railings)
 * covers the model.
 */
export const SCAN_MODEL_DEPTH_BIAS_OF_DIAG = 0.012
/**
 * A splat writes no depth and three depth-tests each gaussian at its centre,
 * so the blobs of a surface straddle it by their own size: a splat's model is
 * pulled further forward (the fallback for a scan without a depth buffer).
 */
export const SCAN_MODEL_SPLAT_BIAS_OF_DIAG = 0.05
export function scanModelDepthBias(diag: number, kind: ScanModelTarget['kind'] = 'cloud'): number {
  if (!(diag > 0) || !Number.isFinite(diag)) return 0
  if (kind === 'splat') return Math.min(4, Math.max(0.05, diag * SCAN_MODEL_SPLAT_BIAS_OF_DIAG))
  return Math.min(0.6, Math.max(0.02, diag * SCAN_MODEL_DEPTH_BIAS_OF_DIAG))
}

/** Render order of the faces for a given state (edges draw one after). */
export function scanModelRenderOrder(solid: boolean): number {
  return solid ? SCAN_MODEL_SOLID_RENDER_ORDER : SCAN_MODEL_RENDER_ORDER
}

interface Live {
  entry: ScanModelEntry
  group: THREE.Group
  /** Clears depth just before a see-through model draws in a clip (the fade-out ending). */
  gate: THREE.Mesh
  faces: THREE.MeshStandardMaterial
  edges: THREE.LineBasicMaterial
  host: ScanModelHost
  offCinematic: () => void
  /** Cinematic multiplier on top of the inspector's opacity. */
  clip: { opacity: number; reveal: number } | null
  /** World-unit pull towards the camera (shader uniform, shared by faces + edges). */
  bias: { value: number }
}

const live = new Map<string, Live>()
const listeners = new Set<() => void>()
let version = 0
const changed = () => { version++; for (const fn of listeners) fn() }

export function getScanModels(): ScanModelEntry[] { return [...live.values()].map((l) => l.entry) }
export function scanModelsVersion(): number { return version }
export function onScanModelsChange(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn) } }
export function scanModelFor(target: Pick<ScanModelTarget, 'kind' | 'id'>): ScanModelEntry | null {
  for (const l of live.values()) if (l.entry.target.kind === target.kind && l.entry.target.id === target.id) return l.entry
  return null
}

/** Clay faces + crisp edges for every mesh under `root`. Shares two materials. */
/**
 * Pull every vertex `uScanBias` world units towards the camera without moving
 * it on screen: along the view ray in perspective, along view z in ortho.
 */
function installDepthBias(mat: THREE.Material, bias: { value: number }): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uScanBias = bias
    shader.vertexShader = 'uniform float uScanBias;\n' + shader.vertexShader.replace(
      '#include <clipping_planes_vertex>',
      `#include <clipping_planes_vertex>
if (uScanBias > 0.0) {
  if (projectionMatrix[3][3] > 0.5) mvPosition.z += uScanBias;
  else mvPosition.xyz *= max(0.0, 1.0 - uScanBias / max(length(mvPosition.xyz), 1e-4));
  gl_Position = projectionMatrix * mvPosition;
}`,
    )
  }
  mat.customProgramCacheKey = () => 'scan-model-bias-v1'
}

function dress(root: THREE.Object3D, bias: { value: number }): { faces: THREE.MeshStandardMaterial; edges: THREE.LineBasicMaterial } {
  const faces = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CINEMATIC_IFC_LOOK.baseColor ?? '#ECE9E3'), // theme-allow-color: clay of the model in the video frame
    roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  })
  const edges = new THREE.LineBasicMaterial({ color: SCAN_MODEL_EDGE_COLOR })
  // Drawn in the transparent pass after the scan: a splat writes no depth, so
  // an opaque model would come out speckled by the gaussians on its faces.
  faces.transparent = true
  edges.transparent = true
  installDepthBias(faces, bias)
  installDepthBias(edges, bias)
  const meshes: THREE.Mesh[] = []
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
  for (const m of meshes) {
    const old = m.material
    ;(Array.isArray(old) ? old : [old]).forEach((x) => x.dispose())
    m.material = faces
    m.renderOrder = SCAN_MODEL_RENDER_ORDER
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, SCAN_MODEL_EDGE_ANGLE), edges)
    lines.name = 'scan-model-edges'
    lines.renderOrder = SCAN_MODEL_RENDER_ORDER + 1
    m.add(lines)
  }
  return { faces, edges }
}

/**
 * A clip draws presentation points as large discs that write depth on the
 * very surfaces the model was fitted to, so the model would vanish into them.
 * During a clip this empty mesh, drawn right before the model, clears the
 * depth buffer: the model then sits over the scan, still self-occluding.
 */
function depthGate(): THREE.Mesh {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3))
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, transparent: true })
  const gate = new THREE.Mesh(geo, mat)
  gate.name = 'scan-model-depth-gate'
  gate.frustumCulled = false
  gate.renderOrder = SCAN_MODEL_RENDER_ORDER - 1
  gate.visible = false
  gate.onBeforeRender = (renderer) => { renderer.clearDepth() }
  return gate
}

/** World box of the model's solids (not its edges or depth gate). */
function setOrder(group: THREE.Object3D, solid: boolean): void {
  const order = scanModelRenderOrder(solid)
  group.traverse((o) => {
    if (o.name === 'scan-model-depth-gate') return
    if ((o as THREE.LineSegments).isLineSegments) o.renderOrder = order + 1
    else if ((o as THREE.Mesh).isMesh) o.renderOrder = order
  })
}

function solidsBox(group: THREE.Object3D): THREE.Box3 {
  group.updateMatrixWorld(true)
  const b = new THREE.Box3()
  group.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || m.name === 'scan-model-depth-gate') return
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    b.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld))
  })
  return b
}

function worldBoxY(group: THREE.Object3D): { min: number; max: number } {
  const b = solidsBox(group)
  return b.isEmpty() ? { min: 0, max: 0 } : { min: b.min.y, max: b.max.y }
}

function apply(l: Live): void {
  const base = scanModelOpacity(l.entry.shown, l.entry.seeThrough)
  const o = l.clip ? l.clip.opacity * base : base
  const op = Math.max(0, Math.min(1, o))
  l.group.visible = op > 0.004
  const solid = op >= 0.999
  // Solid: depth-tested against the scan (nudged forward), drawn before the grid.
  // See-through (inspector or a clip's fade-out): over the scan as before.
  l.gate.visible = l.clip !== null && !solid
  setOrder(l.group, solid)
  for (const m of [l.faces, l.edges] as THREE.Material[]) {
    m.opacity = op
    m.depthWrite = solid
  }
  const reveal = l.clip?.reveal ?? 1
  if (reveal < 1) {
    const { min, max } = worldBoxY(l.group)
    const cut = revealCutHeight(min, max, reveal)
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), cut)
    l.faces.clippingPlanes = [plane]
    l.edges.clippingPlanes = [plane]
    if (l.host.renderer) l.host.renderer.localClippingEnabled = true
  } else if (l.faces.clippingPlanes) {
    l.faces.clippingPlanes = null
    l.edges.clippingPlanes = null
  }
  l.host.requestRender()
}

function modelFadeable(l: Live): Fadeable {
  let clipWas: boolean | null = null
  const begin = () => {
    if (l.clip) return
    l.clip = { opacity: 1, reveal: 1 }
    clipWas = l.host.renderer?.localClippingEnabled ?? null
  }
  return {
    setOpacity(v) { begin(); l.clip!.opacity = v; apply(l) },
    setRevealProgress(v) { begin(); l.clip!.reveal = v; apply(l) },
    restore() {
      if (!l.clip) return
      l.clip = null
      if (l.host.renderer && clipWas !== null) l.host.renderer.localClippingEnabled = clipWas
      clipWas = null
      apply(l)
    },
  }
}

/** The scan a fresh model belongs to: the newest capture / splat / cloud of its frame. */
function findTarget(meta: ScanModelMeta, host: ScanModelHost): { target: ScanModelTarget; parent: THREE.Object3D; origin?: { x: number; y: number; z: number } } | null {
  if (meta.frame === 'colmap') {
    const caps = getRealityLayers()
    const cap = caps[caps.length - 1]
    if (cap) return { target: { kind: 'capture', id: cap.object.uuid }, parent: cap.object }
    const splats = useSplatStore.getState().layers
    for (let i = splats.length - 1; i >= 0; i--) {
      const o = getSplatLayer(splats[i].id)?.object
      if (o) return { target: { kind: 'splat', id: splats[i].id }, parent: o }
    }
    return null
  }
  const pc = host.pointClouds?.()
  const clouds = usePointCloudStore.getState().clouds
  for (let i = clouds.length - 1; i >= 0; i--) {
    const f = pc?.cloudFrame(clouds[i].id)
    if (f) return { target: { kind: 'cloud', id: clouds[i].id }, parent: f.root, origin: f.origin }
  }
  return null
}

async function loadGlb(buf: ArrayBuffer): Promise<THREE.Group> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const gltf = await new GLTFLoader().parseAsync(buf, '')
  const g = new THREE.Group()
  g.add(gltf.scene)
  return g
}

/**
 * Open a companion model: parse its sidecar, wait (up to `waitMs`) for the
 * scan it belongs to, then attach it. Resolves with the entry, or an error
 * reason the caller can show.
 */
export async function openScanModel(
  pair: ScanModelPair<File>,
  host: ScanModelHost,
  opts: { waitMs?: number; signal?: AbortSignal } = {},
): Promise<{ ok: true; entry: ScanModelEntry } | { ok: false; reason: 'meta' | 'noScan' | 'load' }> {
  let meta: ScanModelMeta | null = null
  try { meta = parseScanModelMeta(JSON.parse(await pair.meta.text())) } catch { meta = null }
  if (!meta) return { ok: false, reason: 'meta' }
  let group: THREE.Group
  try { group = await loadGlb(await pair.glb.arrayBuffer()) } catch { return { ok: false, reason: 'load' } }
  const deadline = Date.now() + (opts.waitMs ?? 120_000)
  let found = findTarget(meta, host)
  while (!found && Date.now() < deadline && !opts.signal?.aborted) {
    await new Promise((r) => setTimeout(r, 400))
    found = findTarget(meta, host)
  }
  if (!found) return { ok: false, reason: 'noScan' }
  group.name = 'scan-model'
  group.matrixAutoUpdate = false
  group.matrix.fromArray(scanModelLocalMatrix(meta, found.origin))
  const bias = { value: 0 }
  const { faces, edges } = dress(group, bias)
  const gate = depthGate()
  group.add(gate)
  found.parent.add(group)
  group.updateMatrixWorld(true)
  const sb = solidsBox(group)
  bias.value = sb.isEmpty() ? 0 : scanModelDepthBias(sb.getSize(new THREE.Vector3()).length(), found.target.kind)
  const entry: ScanModelEntry = { id: group.uuid, name: pair.glb.name, meta, target: found.target, shown: true, seeThrough: false }
  const l: Live = { entry, group, gate, faces, edges, host, offCinematic: () => {}, clip: null, bias }
  l.offCinematic = registerCinematicLayer('model', modelFadeable(l))
  live.set(entry.id, l)
  watchScans()
  apply(l)
  changed()
  return { ok: true, entry }
}

/** World box of the visible scan models (the clip's closing framing), or null. */
export function scanModelsBox(): THREE.Box3 | null {
  const box = new THREE.Box3()
  for (const l of live.values()) {
    if (!l.entry.shown) continue
    box.union(solidsBox(l.group))
  }
  return box.isEmpty() ? null : box
}

function patch(id: string, p: Partial<Pick<ScanModelEntry, 'shown' | 'seeThrough'>>): void {
  const l = live.get(id)
  if (!l) return
  l.entry = { ...l.entry, ...p }
  apply(l)
  changed()
}

export function setScanModelShown(id: string, shown: boolean): void { patch(id, { shown }) }
export function setScanModelSeeThrough(id: string, seeThrough: boolean): void { patch(id, { seeThrough }) }

export function removeScanModel(id: string): void {
  const l = live.get(id)
  if (!l) return
  l.offCinematic()
  l.group.removeFromParent()
  l.group.traverse((o) => {
    const g = (o as THREE.Mesh).geometry
    if (g) g.dispose()
  })
  ;(l.gate.material as THREE.Material).dispose()
  l.faces.dispose()
  l.edges.dispose()
  live.delete(id)
  l.host.requestRender()
  changed()
}

let watching = false
/** Once: a model goes with its scan (capture removed, splat closed, cloud unloaded). */
function watchScans(): void {
  if (watching) return
  watching = true
  onRealityLayersChange(pruneScanModels)
  useSplatStore.subscribe(pruneScanModels)
  usePointCloudStore.subscribe(pruneScanModels)
}

/** Drop the models whose scan is gone (capture removed, splat closed, cloud unloaded). */
export function pruneScanModels(): void {
  const caps = new Set(getRealityLayers().map((c) => c.object.uuid))
  const splats = new Set(useSplatStore.getState().layers.map((s) => s.id))
  const clouds = new Set(usePointCloudStore.getState().clouds.map((c) => c.id))
  for (const l of [...live.values()]) {
    const t = l.entry.target
    const alive = t.kind === 'capture' ? caps.has(t.id) : t.kind === 'splat' ? splats.has(t.id) : clouds.has(t.id)
    if (!alive) removeScanModel(l.entry.id)
  }
}
