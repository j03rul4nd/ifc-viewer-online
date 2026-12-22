// ─── importRealityCapture: drop files → layer in the scene ───────────────────

import * as THREE from 'three'
import { matchImages, readColmap, readPoseFile, splitRealityDrop } from './capture'
import { RealityLayer } from './reality-layer'
import { CAPTURE_COLORS } from './trajectory-line'
import type { RealityCapture } from './types'

export interface RealityHost {
  scene: THREE.Scene
  requestRender(): void
  frameBox?(box: THREE.Box3): void
  /** World box of the model(s) on screen, when there are any. */
  modelBox?(): THREE.Box3 | null
}

/** What placeBesideModel needs of a layer (RealityLayer satisfies it). */
export interface PlaceableCapture {
  object: THREE.Object3D
  bounds(): THREE.Box3
  subjectBounds(): THREE.Box3
}

/** Gap between the model and a capture placed beside it, as a share of the model's diagonal. */
export const BESIDE_GAP_OF_MODEL = 0.15

/**
 * A COLMAP / pose capture carries no georeference and an arbitrary scale, so
 * dropped onto a model it landed at the origin, cutting through the building.
 * Place it beside `occupied` instead: subject scaled to the model's plan size,
 * its floor on the model's floor, cameras and points clear of the box along +X.
 * A composition, never a registration. Returns the capture's new world bounds.
 */
export function placeBesideModel(layer: PlaceableCapture, model: THREE.Box3, occupied: THREE.Box3 = model): THREE.Box3 {
  if (model.isEmpty()) return layer.bounds()
  const ms = model.getSize(new THREE.Vector3())
  const ss = layer.subjectBounds().getSize(new THREE.Vector3())
  const subjectPlan = Math.max(ss.x, ss.z)
  const modelPlan = Math.max(ms.x, ms.z)
  if (subjectPlan > 0 && modelPlan > 0) layer.object.scale.multiplyScalar(modelPlan / subjectPlan)
  layer.object.updateMatrixWorld(true)
  const b = layer.bounds()
  const sub = layer.subjectBounds()
  const gap = BESIDE_GAP_OF_MODEL * ms.length()
  const oc = occupied.getCenter(new THREE.Vector3())
  const bc = b.getCenter(new THREE.Vector3())
  layer.object.position.add(new THREE.Vector3(occupied.max.x + gap - b.min.x, model.min.y - sub.min.y, oc.z - bc.z))
  layer.object.updateMatrixWorld(true)
  return layer.bounds()
}

export interface RealityImportResult {
  layers: RealityLayer[]
  /** Files that were not part of a capture. */
  rest: File[]
  errors: Array<{ file: string; message: string }>
}

const layers: RealityLayer[] = []
const listeners = new Set<() => void>()

export function getRealityLayers(): readonly RealityLayer[] { return layers }
export function onRealityLayersChange(fn: () => void): () => void { listeners.add(fn); return () => listeners.delete(fn) }
let version = 0
let lastHost: Pick<RealityHost, 'requestRender'> | null = null
function changed(): void { version++; for (const fn of listeners) fn() }
/** Bumps on every add / remove / visibility change (useSyncExternalStore snapshot). */
export function realityLayersVersion(): number { return version }

/** Show / hide one capture (frustums, trajectory and points together). */
export function setRealityLayerVisible(layer: RealityLayer, visible: boolean): void {
  layer.object.visible = visible
  lastHost?.requestRender()
  changed()
}

export function removeRealityLayer(layer: RealityLayer, host?: Pick<RealityHost, 'requestRender'>): void {
  const i = layers.indexOf(layer)
  if (i >= 0) layers.splice(i, 1)
  layer.dispose()
  ;(host ?? lastHost)?.requestRender()
  changed()
}

export function clearRealityLayers(host?: Pick<RealityHost, 'requestRender'>): void {
  for (const l of [...layers]) removeRealityLayer(l)
  host?.requestRender()
}

/** Parse the reality-capture part of `files` without touching any scene. */
export async function parseRealityFiles(files: File[]): Promise<{ captures: Array<{ capture: RealityCapture; images: Map<string, Blob> }>; rest: File[]; errors: RealityImportResult['errors'] }> {
  const s = splitRealityDrop(files)
  const captures: Array<{ capture: RealityCapture; images: Map<string, Blob> }> = []
  const errors: RealityImportResult['errors'] = []
  if (s.colmap.length > 0) {
    try {
      const c = await readColmap(s.colmap)
      captures.push({ capture: c, images: matchImages(c.poses.map((p) => p.name), s.images) })
    } catch (e) { errors.push({ file: s.colmap.map((f) => f.name).join(', '), message: e instanceof Error ? e.message : String(e) }) }
  }
  for (const f of s.poses) {
    try { captures.push({ capture: await readPoseFile(f), images: new Map() }) } catch (e) {
      errors.push({ file: f.name, message: e instanceof Error ? e.message : String(e) })
    }
  }
  return { captures, rest: s.rest, errors }
}

/**
 * Import a COLMAP project (sparse model + images) or TUM / KITTI pose files and
 * add one RealityLayer per capture to `host.scene`. Alternates orange / cyan
 * trajectories across captures already in the scene.
 */
export async function importRealityCapture(files: File[], host: RealityHost): Promise<RealityImportResult> {
  const { captures, rest, errors } = await parseRealityFiles(files)
  lastHost = host
  const added: RealityLayer[] = []
  for (const { capture, images } of captures) {
    const color = layers.length % 2 === 0 ? CAPTURE_COLORS.a : CAPTURE_COLORS.b
    const layer = new RealityLayer(capture, { trajectoryColor: color, images, onChange: () => host.requestRender() })
    host.scene.add(layer.object)
    const model = host.modelBox?.() ?? null
    if (model && !model.isEmpty()) {
      const occupied = model.clone()
      for (const l of layers) occupied.union(l.bounds())
      placeBesideModel(layer, model, occupied)
    }
    layers.push(layer)
    added.push(layer)
  }
  if (added.length > 0) {
    host.requestRender()
    const box = added[0].bounds()
    for (const l of added.slice(1)) box.union(l.bounds())
    // Side by side with the model: frame both, or the model drops out of view.
    const model = host.modelBox?.() ?? null
    if (model && !model.isEmpty()) box.union(model)
    if (!box.isEmpty()) host.frameBox?.(box)
    changed()
    // Splats opened before their COLMAP project: give them its frame now.
    void Promise.all([import('../splat/splat-drop'), import('./splat-align')]).then(([sd, sa]) => {
      let moved = false
      for (const s of sd.openSplats()) if (sa.alignSplatToCapture(s, added)) moved = true
      if (moved) host.requestRender()
    }).catch(() => { /* splats are optional */ })
  }
  return { layers: added, rest, errors }
}
