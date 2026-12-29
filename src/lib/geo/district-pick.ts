// ─── district-pick ────────────────────────────────────────────────────────────
// Which building of the district a ray meets, whatever the district is made of:
// the one mesh the builder wrote, or the packed cells that took its place
// (city-batches). Every mesh carries its own runs of corners, `userData.pickRanges`,
// in the order of its index.

import * as THREE from 'three'
import { castTriangles, enterHull, HULL, wrapHulls, writeHull, type Ray6 } from './building-hulls'
import type { PackRange } from './geometry-pack'

/** A mesh's positions as plain numbers and the hull of each of its features; made on the first press. */
interface Known { version: number; ranges: ReadonlyArray<PackRange>; pos: ArrayLike<number>; hulls: Float32Array; around: Float32Array }
const known = new WeakMap<THREE.BufferGeometry, Known>()

const rangesOf = (o: THREE.Object3D): ReadonlyArray<PackRange> | undefined => o.userData.pickRanges as PackRange[] | undefined

function plainPositions(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): ArrayLike<number> {
  if (!(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && a.array instanceof Float32Array && a.itemSize === 3) return a.array
  const out = new Float32Array(a.count * 3)
  for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i) }
  return out
}

function knownOf(mesh: THREE.Mesh): Known | null {
  const g = mesh.geometry, ranges = rangesOf(mesh)
  const position = g.getAttribute('position') as THREE.BufferAttribute | undefined
  if (!position?.array || !ranges) return null
  const version = position.version ?? 0
  const had = known.get(g)
  if (had && had.version === version && had.ranges === ranges) return had
  const pos = plainPositions(position), index = g.index?.array ?? null
  const hulls = new Float32Array(ranges.length * HULL)
  ranges.forEach((r, i) => writeHull(pos, r.start, r.end, hulls, i * HULL, index))
  const made = { version, ranges, pos, hulls, around: wrapHulls(hulls) }
  known.set(g, made)
  return made
}

/** The meshes with features of their own under an object, itself included. */
export function pickMeshes(root: THREE.Object3D | null): THREE.Mesh[] {
  const out: THREE.Mesh[] = []
  root?.traverse((o) => { if ((o as THREE.Mesh).isMesh && rangesOf(o)) out.push(o as THREE.Mesh) })
  return out
}

/**
 * How far along a ray the district is met, in the ray's own units, or Infinity.
 * `within` gives the ray in an object's space with its direction unscaled, so
 * distances compare across cells.
 */
export function castFeatures(root: THREE.Object3D | null, within: (o: THREE.Object3D) => Ray6): number {
  let best = Infinity
  for (const mesh of pickMeshes(root)) {
    const k = knownOf(mesh)
    if (!k) continue
    const r = within(mesh)
    if (!(enterHull(k.around, 0, r) < best)) continue
    const index = mesh.geometry.index?.array ?? null
    k.ranges.forEach((b, i) => {
      if (enterHull(k.hulls, i * HULL, r) < best) best = Math.min(best, castTriangles(k.pos, b.start, b.end, r, best, index))
    })
  }
  return best
}

/** The feature a ray meets first under an object, nearer than `best`, and how far along: the same cast, with the name. */
export function castFeature(root: THREE.Object3D | null, within: (o: THREE.Object3D) => Ray6, best = Infinity): { id: string; t: number } | null {
  let id: string | null = null
  for (const mesh of pickMeshes(root)) {
    const k = knownOf(mesh)
    if (!k) continue
    const r = within(mesh)
    if (!(enterHull(k.around, 0, r) < best)) continue
    const index = mesh.geometry.index?.array ?? null
    k.ranges.forEach((b, i) => {
      if (!(enterHull(k.hulls, i * HULL, r) < best)) return
      const t = castTriangles(k.pos, b.start, b.end, r, best, index)
      if (t < best) { best = t; id = b.id }
    })
  }
  return id === null ? null : { id, t: best }
}

/** The feature that owns a face of a mesh, or null. */
export function featureOfFace(object: THREE.Object3D, face: number | null | undefined): string | null {
  const ranges = rangesOf(object)
  if (!ranges || face === undefined || face === null) return null
  const corner = face * 3
  let lo = 0, hi = ranges.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, r = ranges[mid]
    if (corner < r.start) hi = mid - 1
    else if (corner >= r.end) lo = mid + 1
    else return r.id
  }
  return null
}

/** Every triangle of a feature in the scene, nine numbers each, or null. */
export function featureTrianglesOf(root: THREE.Object3D | null, id: string): Float32Array | null {
  const v = new THREE.Vector3()
  for (const mesh of pickMeshes(root)) {
    const r = rangesOf(mesh)!.find((x) => x.id === id)
    if (!r) continue
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, idx = mesh.geometry.index
    mesh.updateWorldMatrix(true, false)
    const out = new Float32Array((r.end - r.start) * 3)
    for (let i = r.start, k = 0; i < r.end; i++, k += 3) {
      v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrixWorld)
      out[k] = v.x; out[k + 1] = v.y; out[k + 2] = v.z
    }
    return out
  }
  return null
}
