// ─── platform-things ──────────────────────────────────────────────────────────
// What stands on the platforms, drawn only round the eye.
//
// A large station has a thousand benches, bins and post feet. Close by each is the
// full piece, further off a plain one, and beyond that none: they are chosen again
// as the eye moves, like the sleepers of the track (track-detail). Copies, so one
// draw call for each kind there is in sight, however many stations a city has.

import * as THREE from 'three'
import { platformMaterial } from './platform-material'
import { SLOTS, type Fit, type FitSlot } from './platform-fit'
import { pieceOf } from './platform-kit'
import type { PlatformStrip } from './platform-strip'

/** How far the full piece goes, and the plain one, metres; and how many of each at most. */
const REACH: Record<FitSlot, { fine: number; far: number; most: number }> = {
  bench: { fine: 38, far: 210, most: 420 }, machine: { fine: 45, far: 260, most: 120 }, bins: { fine: 32, far: 150, most: 120 }, board: { fine: 40, far: 190, most: 160 },
  foot: { fine: 26, far: 110, most: 500 }, clock: { fine: 45, far: 140, most: 40 }, speaker: { fine: 60, far: 0, most: 80 }, button: { fine: 60, far: 0, most: 60 },
}
const MOVED_M = 4, CELL_M = 40

/** Purlins, gussets and hangers are thinner than a pixel from any further. */
const THIN_M = 340

/**
 * Null where nothing stands. Local metres: the group is scaled by whoever hangs it.
 * `thin` is shown only while the eye is near one of the platforms.
 */
export function platformThings(fits: ReadonlyArray<Fit>, thin: THREE.Object3D | null = null, strips: ReadonlyArray<PlatformStrip> = []): THREE.Group | null {
  if (!fits.length && !thin) return null
  const group = new THREE.Group(), material = platformMaterial(true)
  group.name = 'osm-platform-things'
  const grid = new Map<string, number[]>()
  fits.forEach((f, i) => { const k = `${Math.floor(f.x / CELL_M)}:${Math.floor(f.y / CELL_M)}`, had = grid.get(k); if (had) had.push(i); else grid.set(k, [i]) })
  interface Drawn { mesh: THREE.InstancedMesh; cover: THREE.InstancedBufferAttribute; most: number; n: number }
  const make = (slot: FitSlot, fine: boolean): Drawn | null => {
    const g = pieceOf(slot, fine), all = fits.filter((f) => f.slot === slot).length
    if (!g || !all) return null
    const most = Math.min(all, REACH[slot].most), mesh = new THREE.InstancedMesh(g, material, most), cover = new THREE.InstancedBufferAttribute(new Float32Array(most), 1)
    g.setAttribute('aCover', cover); cover.setUsage(THREE.DynamicDrawUsage)
    mesh.name = `osm-platform-${slot}${fine ? '' : '-far'}`; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.raycast = () => {}
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.renderOrder = 5.05
    group.add(mesh)
    return { mesh, cover, most, n: 0 }
  }
  const kinds = new Map(SLOTS.map((s) => [s, { fine: make(s, true), far: REACH[s].far ? make(s, false) : null }] as const))
  // One mesh is always drawn, with nothing in it: it is what looks where the eye is.
  const watch = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
  watch.name = 'osm-platform-eye'; watch.frustumCulled = false; watch.raycast = () => {}; watch.userData.noShadow = true
  // Before the things themselves, or they would be a frame behind it.
  watch.renderOrder = -1
  group.add(watch)
  const eye = new THREE.Vector3(), was = new THREE.Vector3(Infinity, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 0, 1)
  const far = Math.max(...Object.values(REACH).map((r) => Math.max(r.far, r.fine))), n = Math.ceil(far / CELL_M)
  const choose = (): void => {
    if (thin) thin.visible = strips.some((p) => p.at.some((c, i) => i % 6 === 0 && Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) < THIN_M))
    const near: Array<[number, number]> = [], cx = Math.floor(eye.x / CELL_M), cy = Math.floor(eye.y / CELL_M)
    if (Math.abs(eye.z) < 1e6) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const k of grid.get(`${cx + i}:${cy + j}`) ?? []) { const f = fits[k], d = Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z); if (d < far) near.push([d, k]) }
    near.sort((a, b) => a[0] - b[0])
    for (const k of kinds.values()) for (const d of [k.fine, k.far]) if (d) d.n = 0
    for (const [d, i] of near) {
      const f = fits[i], r = REACH[f.slot], k = kinds.get(f.slot)!, to = d < r.fine ? k.fine : d < r.far ? k.far : null
      if (!to || to.n >= to.most) continue
      to.mesh.setMatrixAt(to.n, m.compose(p.set(f.x, f.y, f.z), q.setFromAxisAngle(up, f.yaw), one)); to.cover.setX(to.n, f.cover); to.n++
    }
    for (const k of kinds.values()) for (const d of [k.fine, k.far]) if (d) { d.mesh.count = d.n; d.mesh.instanceMatrix.needsUpdate = true; d.cover.needsUpdate = true }
  }
  watch.onBeforeRender = (_r, _s, camera) => {
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera && !(camera as THREE.OrthographicCamera).isOrthographicCamera) return
    group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
    if (eye.distanceTo(was) < MOVED_M) return
    was.copy(eye); choose()
  }
  return group
}
