// ─── layer-inspector ──────────────────────────────────────────────────────────
// What the properties panel shows when the thing picked is a scan, a splat or a
// photo capture rather than an IFC element.
//
// THE PROBLEM. Point clouds, splats and captures each had their controls in a
// different place: a separate point cloud panel for scans, a row in the scene
// tree for splats and captures. Changing the opacity of the scan you had just
// clicked meant knowing which panel owned it. This module maps a selection to
// one description the right-hand panel renders, plus the placement and
// "replace the file" arithmetic that panel needs, kept pure so it is testable
// without a viewer.

import type { CloudStyleOverride, PointCloudEntry, AlignmentOffset, UpAxis } from '../pointcloud/pc-types'
import type { SplatTransform, SplatLayerEntry, Vec3 } from '../../stores/splatStore'

export type LayerKind = 'cloud' | 'splat' | 'capture'

/** Plain-language type badge. */
export type LayerType = 'lidar' | 'scan' | 'splat' | 'colmap'

/** A capture as the panel needs it (RealityLayer has no id: its object uuid serves). */
export interface CaptureSummary {
  id: string
  name: string
  cameras: number
  points: number
  visible: boolean
}

export interface LayerSources {
  clouds: readonly PointCloudEntry[]
  splats: readonly SplatLayerEntry[]
  captures: readonly CaptureSummary[]
}

/** Which blocks of the panel apply to this layer. */
export interface LayerSections {
  opacity: boolean
  pointSize: boolean
  colorMode: boolean
  /** Height range (scans) or radius crop (splats). */
  crop: 'height' | 'radius' | null
  removeFloaters: boolean
  /** Numeric placement fields. */
  placement: 'cloud' | 'splat' | 'capture'
  gizmo: boolean
  replaceFile: boolean
  officialLidar: boolean
  fitToModel: boolean
}

export interface LayerView {
  kind: LayerKind
  id: string
  name: string
  type: LayerType
  /** Points, splats or cameras, depending on `countUnit`. */
  count: number
  countUnit: 'points' | 'splats' | 'cameras'
  visible: boolean
  opacity: number | null
  /** File name a cover / example credit is looked up by. */
  fileName: string | null
  fileKey: string | null
  /** Placed from a georeference (map / terrain alignment possible). */
  georeferenced: boolean
  sections: LayerSections
}

const LASER = new Set(['las', 'laz', 'copc', 'e57', 'pts', 'ptx'])

/**
 * Resolve a selection to what the panel shows. Null when the layer is gone
 * (removed elsewhere), so the panel can fall back to "nothing selected"
 * instead of showing controls for something that no longer exists.
 */
export function resolveLayerView(
  target: { layerKind: LayerKind; id: string },
  src: LayerSources,
  sceneOpacity = 1,
): LayerView | null {
  if (target.layerKind === 'cloud') {
    const c = src.clouds.find((x) => x.id === target.id)
    if (!c) return null
    const rung = c.alignment?.rung
    const georeferenced = !!c.frame?.epsgCode || rung === 'map-conversion' || rung === 'shared-crs' || rung === 'geographic'
    return {
      kind: 'cloud', id: c.id,
      name: (c.name && c.name.trim()) || c.fileName,
      type: LASER.has(String(c.format).toLowerCase()) ? 'lidar' : 'scan',
      count: c.pointCount, countUnit: 'points',
      visible: c.visible,
      opacity: c.style?.opacity ?? sceneOpacity,
      fileName: c.fileName, fileKey: c.fileKey,
      georeferenced,
      sections: {
        opacity: true, pointSize: true, colorMode: true,
        crop: 'height', removeFloaters: false,
        placement: 'cloud', gizmo: true,
        replaceFile: c.sourceKind !== 'temporal-replay',
        officialLidar: true, fitToModel: true,
      },
    }
  }
  if (target.layerKind === 'splat') {
    const s = src.splats.find((x) => x.id === target.id)
    if (!s) return null
    return {
      kind: 'splat', id: s.id, name: s.name, type: 'splat',
      count: s.count, countUnit: 'splats',
      visible: s.visible, opacity: s.opacity,
      fileName: s.name, fileKey: null,
      georeferenced: s.anchored,
      sections: {
        opacity: true, pointSize: false, colorMode: false,
        crop: 'radius', removeFloaters: true,
        placement: 'splat', gizmo: false,
        replaceFile: true, officialLidar: false, fitToModel: true,
      },
    }
  }
  const k = src.captures.find((x) => x.id === target.id)
  if (!k) return null
  return {
    kind: 'capture', id: k.id, name: k.name, type: 'colmap',
    count: k.cameras, countUnit: 'cameras',
    visible: k.visible, opacity: null,
    fileName: null, fileKey: null, georeferenced: false,
    sections: {
      opacity: false, pointSize: false, colorMode: false,
      crop: null, removeFloaters: false,
      placement: 'capture', gizmo: false,
      replaceFile: false, officialLidar: false, fitToModel: true,
    },
  }
}

// ── Replace file: what survives the swap ──────────────────────────────────────

/** Everything about a scan that is the user's work, not the file's. */
export interface CloudCarry {
  offset: AlignmentOffset | null
  upAxis: UpAxis | null
  style: CloudStyleOverride | null
  name: string | null
  visible: boolean
  color: number | null
}

export function cloudCarry(old: PointCloudEntry): CloudCarry {
  return {
    offset: old.alignment ? { ...old.alignment.offset } : null,
    upAxis: old.frame?.upAxis ?? null,
    style: old.style ? { ...old.style } : null,
    name: old.name ?? null,
    visible: old.visible,
    color: old.color ?? null,
  }
}

export interface CloudCarryOps {
  setUpAxis(id: string, axis: UpAxis): void
  setOffset(id: string, offset: AlignmentOffset): void
  setStyle(id: string, style: CloudStyleOverride): void
  rename(id: string, name: string): void
  setColor(id: string, color: number): void
  setVisible(id: string, visible: boolean): void
}

/**
 * Put the old scan's placement and look on the new one. Order matters: the up
 * axis feeds the alignment, so it goes first; the offset is the user's nudge on
 * top of whatever the new file aligned to.
 */
export function applyCloudCarry(newId: string, carry: CloudCarry, ops: CloudCarryOps): void {
  if (carry.upAxis) ops.setUpAxis(newId, carry.upAxis)
  if (carry.offset) ops.setOffset(newId, carry.offset)
  if (carry.style && Object.keys(carry.style).length) ops.setStyle(newId, carry.style)
  if (carry.name) ops.rename(newId, carry.name)
  if (carry.color !== null) ops.setColor(newId, carry.color)
  if (!carry.visible) ops.setVisible(newId, false)
}

export interface SplatCarry {
  transform: SplatTransform
  opacity: number
  visible: boolean
}

export function splatCarry(old: SplatLayerEntry): SplatCarry {
  return {
    transform: { position: [...old.transform.position], rotation: [...old.transform.rotation], scale: old.transform.scale },
    opacity: old.opacity,
    visible: old.visible,
  }
}

export interface SplatCarryOps {
  setTransform(id: string, t: SplatTransform): void
  setOpacity(id: string, o: number): void
  setVisible(id: string, v: boolean): void
}

export function applySplatCarry(newId: string, carry: SplatCarry, ops: SplatCarryOps): void {
  ops.setTransform(newId, carry.transform)
  if (carry.opacity !== 1) ops.setOpacity(newId, carry.opacity)
  if (!carry.visible) ops.setVisible(newId, false)
}

/** The id that appeared between two listings (the layer a load just added). */
export function newLayerId(before: readonly string[], after: readonly string[]): string | null {
  const had = new Set(before)
  for (let i = after.length - 1; i >= 0; i--) if (!had.has(after[i])) return after[i]
  return null
}

// ── Placement arithmetic (world-space, plain vectors) ─────────────────────────

export interface Box { min: Vec3; max: Vec3 }

const size = (b: Box): Vec3 => [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]]
const centre = (b: Box): Vec3 => [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]

/** A uniform scale `k` about `pivot`, then a move by `delta`. Y is up. */
export interface UniformMove { k: number; pivot: Vec3; delta: Vec3 }

/** Gap beside the model, as a share of the model's diagonal (as captures use). */
export const BESIDE_GAP = 0.15

/**
 * Sit the layer on the model: same plan size, centred on it, its floor on the
 * model's floor. `rescale` false keeps metric scans at their true size.
 */
export function fitToModel(layer: Box, model: Box, rescale: boolean): UniformMove {
  const ls = size(layer), ms = size(model)
  const lp = Math.max(ls[0], ls[2]), mp = Math.max(ms[0], ms[2])
  const k = rescale && lp > 0 && mp > 0 ? mp / lp : 1
  const lc = centre(layer), mc = centre(model)
  // After scaling about the layer centre its floor is at lc.y - k*(lc.y - min.y).
  const floor = lc[1] - k * (lc[1] - layer.min[1])
  return { k, pivot: lc, delta: [mc[0] - lc[0], model.min[1] - floor, mc[2] - lc[2]] }
}

/** Put the layer beside the model along +X, floor on floor, never overlapping. */
export function placeBeside(layer: Box, model: Box, rescale: boolean): UniformMove {
  const ls = size(layer), ms = size(model)
  const lp = Math.max(ls[0], ls[2]), mp = Math.max(ms[0], ms[2])
  const k = rescale && lp > 0 && mp > 0 ? mp / lp : 1
  const lc = centre(layer), mc = centre(model)
  const diag = Math.hypot(ms[0], ms[1], ms[2])
  const gap = BESIDE_GAP * diag
  const scaledMinX = lc[0] - k * (lc[0] - layer.min[0])
  const floor = lc[1] - k * (lc[1] - layer.min[1])
  return { k, pivot: lc, delta: [model.max[0] + gap - scaledMinX, model.min[1] - floor, mc[2] - lc[2]] }
}

/** Apply a world move to a splat's user transform (user' = M · user). */
export function composeSplat(t: SplatTransform, m: UniformMove): SplatTransform {
  const p = t.position
  return {
    position: [
      m.k * (p[0] - m.pivot[0]) + m.pivot[0] + m.delta[0],
      m.k * (p[1] - m.pivot[1]) + m.pivot[1] + m.delta[1],
      m.k * (p[2] - m.pivot[2]) + m.pivot[2] + m.delta[2],
    ],
    rotation: [...t.rotation],
    scale: t.scale * m.k,
  }
}

/** A scan's offset after a pure translation (scans keep their surveyed scale). */
export function offsetAfterMove(o: AlignmentOffset, m: UniformMove): Partial<AlignmentOffset> {
  return { x: o.x + m.delta[0], y: o.y + m.delta[1], z: o.z + m.delta[2] }
}

/** A camera pose that frames a box from a raised three-quarter view. */
export function framePose(b: Box): { position: Vec3; target: Vec3 } | null {
  const s = size(b)
  if (![...b.min, ...b.max].every(Number.isFinite)) return null
  const c = centre(b)
  const r = Math.max(Math.hypot(s[0], s[1], s[2]) / 2, 0.5)
  const d = r * 2.2
  return { position: [c[0] + d * 0.6, c[1] + d * 0.55, c[2] + d * 0.6], target: c }
}

/** Degrees ↔ radians for the numeric fields. */
export const toDeg = (r: number): number => Math.round((r * 180) / Math.PI * 10) / 10
export const toRad = (d: number): number => (d * Math.PI) / 180

/**
 * Box of a point sample without its outliers (2nd..98th percentile per axis).
 * Airborne LiDAR carries birds and multipath noise hundreds of metres off the
 * ground; a header bbox that includes them made "Place next to model" lift a
 * Barcelona tile 186 m into the air.
 */
export function robustBox(positions: ArrayLike<number>, lo = 0.02, hi = 0.98): Box | null {
  const n = Math.floor(positions.length / 3)
  if (n < 3) return null
  const axis = (k: number): [number, number] => {
    const v = new Float64Array(n)
    for (let i = 0; i < n; i++) v[i] = positions[i * 3 + k]
    v.sort()
    return [v[Math.floor(lo * (n - 1))], v[Math.ceil(hi * (n - 1))]]
  }
  const [x0, x1] = axis(0), [y0, y1] = axis(1), [z0, z1] = axis(2)
  return { min: [x0, y0, z0], max: [x1, y1, z1] }
}
