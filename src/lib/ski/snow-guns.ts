// ─── snow-guns ────────────────────────────────────────────────────────────────
// What makes the snow of a run: lances that lean over its edge, a fan on a post here and
// there, and the box in the ground each of them drinks from.
//
// NOBODY MAPS THEM. That a groomed run under the tree line has them is usual in the Alps and
// the Pyrenees, and everything else here is a GUESS (`userData.estimated`): how many, and where
// each one stands. None is ever drawn at work: whether snow is being made is not known.

import * as THREE from 'three'
import { attachSnowCap } from './ski-ground-shader'
import { LIFT_COLORS as C, bar, box, fuse, loft, type Part } from './lift-parts'
import { nearFarInstances } from './lift-lod'
import type { PistePole } from './piste-field'

/** Between two of them along a run, metres. */
export const GUN_EVERY_M = 72
/** One in so many is a fan. */
const FAN_EVERY = 6
const LANCE_M = 8.6
const NEAR_M = 160

/** A lance: hydrant box, a jointed foot and a thin tube that leans over the run (+z). */
export function lanceParts(near: boolean): Part[] {
  const lean = 0.30, top: [number, number, number] = [0, Math.cos(lean) * LANCE_M, Math.sin(lean) * LANCE_M], n = near ? 8 : 3
  const parts: Part[] = [
    { g: bar(0.055, [0, 1.0, 0.31 * 1.0], top, n, 0.035), color: C.galva, smooth: near },
    { g: bar(0.09, [0, -0.6, 0], [0, 1.6, 0], n), color: C.steel, smooth: near },
  ]
  if (!near) return parts
  const at = (m: number): [number, number, number] => [0, Math.cos(lean) * m, Math.sin(lean) * m]
  parts.push(
    // The head: a ring of nozzles round a short body.
    { g: bar(0.10, at(LANCE_M - 0.32), at(LANCE_M + 0.05), 10, 0.075), color: C.dark, smooth: true },
    { g: bar(0.13, at(LANCE_M - 0.30), at(LANCE_M - 0.22), 10), color: C.steel, smooth: true },
    { g: bar(0.05, at(LANCE_M), [0, at(LANCE_M)[1] + 0.06, at(LANCE_M)[2] + 0.30], 6), color: C.steel },
    // The ram that lays it down, and its hinge.
    { g: bar(0.035, [0, 0.55, 0.05], at(2.5), 6), color: C.steel },
    { g: box(0.22, 0.22, 0.34, 0, 1.12, 0.22), color: C.dark },
    // The lid of the pit the hoses come out of, a hand over the snow, and the hoses.
    { g: loft([{ y: -0.5, w: 1.0, d: 1.0, r: 0.12 }, { y: 0.52, w: 0.96, d: 0.96, r: 0.12 }, { y: 0.60, w: 0.8, d: 0.8, r: 0.12 }], 2, 'top').translate(0.85, 0, -0.35), color: C.yellow },
    { g: bar(0.045, [0.6, 0.35, -0.2], [0.08, 0.75, 0.12], 6), color: C.rubber },
    { g: bar(0.03, [0.6, 0.45, -0.3], [0.05, 1.05, 0.10], 6), color: C.rubber },
    // Foam round the foot: skiers pass a metre from it.
    { g: loft([{ y: 0.0, w: 0.52, d: 0.52, r: 0.2 }, { y: 1.55, w: 0.5, d: 0.5, r: 0.2 }], 3, 'top').translate(0, 0, -0.02), color: C.yellow, smooth: true },
  )
  return parts
}

/** A fan: a barrel in a fork on a post, its mouth over the run (+z). */
export function fanParts(near: boolean): Part[] {
  const y = 3.6, tilt = -0.42, n = near ? 18 : 8
  const turn = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateX(tilt).translate(0, y, 0)
  const tube = (r0: number, r1: number, z0: number, z1: number, open = true): THREE.BufferGeometry =>
    turn(new THREE.CylinderGeometry(r1, r0, z1 - z0, n, 1, open).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2))
  const parts: Part[] = [
    { g: tube(0.50, 0.44, -0.55, 0.75), color: C.yellow, smooth: true },
    { g: bar(0.13, [0, -0.6, 0], [0, y - 0.75, 0], near ? 10 : 4), color: C.galva, smooth: near },
  ]
  if (!near) return [...parts, { g: tube(0.44, 0.44, 0.7, 0.75, false), color: C.dark }]
  parts.push(
    { g: tube(0.60, 0.50, -0.68, -0.50), color: C.dark, smooth: true },
    { g: tube(0.47, 0.47, 0.72, 0.86), color: C.steel, smooth: true },
    { g: tube(0.42, 0.42, -0.35, -0.33, false), color: C.dark },
    { g: tube(0.40, 0.40, 0.60, 0.62, false), color: C.dark },
    { g: tube(0.15, 0.10, 0.2, 0.7, false), color: C.steel, smooth: true },
  )
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; parts.push({ g: turn(bar(0.018, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.74], [Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.74], 3)), color: C.steel }) }
  for (const s of [-1, 1]) parts.push({ g: bar(0.05, [s * 0.60, y - 0.55, 0], [s * 0.60, y + 0.05, 0], 6), color: C.steel }, { g: box(0.12, 0.2, 0.2, s * 0.56, y, 0), color: C.dark })
  parts.push(
    { g: box(1.3, 0.1, 0.16, 0, y - 0.58, 0), color: C.steel }, { g: box(0.42, 0.62, 0.26, 0.34, 1.75, -0.18), color: C.shell },
    { g: loft([{ y: 0, w: 0.72, d: 0.72, r: 0.3 }, { y: 1.9, w: 0.68, d: 0.68, r: 0.3 }], 3, 'top'), color: C.yellow, smooth: true },
    { g: loft([{ y: -0.6, w: 1.5, d: 1.5, r: 0.1 }, { y: 0.12, w: 1.4, d: 1.4, r: 0.1 }], 1, 'top'), color: C.concrete },
  )
  return parts
}

export interface SnowGuns { group: THREE.Group; triangles: number; count: number; dispose(): void }

/** `spots`: edges of the runs that have them; each gun stands a little out from there and leans in. */
export function buildSnowGuns(spots: readonly PistePole[], groundAt: (x: number, z: number) => number | null): SnowGuns | null {
  const lances: THREE.Matrix4[] = [], fans: THREE.Matrix4[] = []
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1)
  spots.forEach((p, i) => {
    const inX = Math.cos(p.heading) * p.side, inZ = -Math.sin(p.heading) * p.side, x = p.x - inX * 1.3, z = p.z - inZ * 1.3
    const y = groundAt(x, z)
    if (y === null) return
    // Down the run a little, never two quite alike.
    q.setFromAxisAngle(up, Math.atan2(inX, inZ) + 0.35 * Math.sin(i * 2.4) * p.side)
    ;(i % FAN_EVERY === FAN_EVERY - 1 ? fans : lances).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, one))
  })
  if (lances.length + fans.length === 0) return null
  const group = new THREE.Group()
  group.name = 'ski-snow-guns'
  group.userData.estimated = 'that this run has snow guns, how many and where each one stands'
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), keep: THREE.BufferGeometry[] = []
  attachSnowCap(mat)
  let triangles = 0
  for (const [list, make, name] of [[lances, lanceParts, 'ski-gun-lance'], [fans, fanParts, 'ski-gun-fan']] as const) {
    if (list.length === 0) continue
    const near = fuse(make(true)), far = fuse(make(false))
    keep.push(near, far)
    triangles += (far.getAttribute('position').count / 3) * list.length
    group.add(...nearFarInstances(near, far, mat, list, NEAR_M, name))
  }
  return {
    group, triangles, count: lances.length + fans.length,
    dispose() { group.removeFromParent(); for (const m of group.children) (m as THREE.InstancedMesh).dispose(); for (const g of keep) g.dispose(); mat.dispose(); group.clear() },
  }
}
