// ─── interior light ───────────────────────────────────────────────────────────
// A station under the street is lit by its own lamps, whatever the hour. The map's
// lights are the sky's: by night a model that lies below the ground was black
// inside a city full of lit windows.
//
// No lamp is added: a light more in the scene recompiles every shader of the
// city. The model's own materials give back a share of their colour instead.
// Only models that are mostly under the ground, and only as much as the look
// lights the windows over them.

import * as THREE from 'three'

/** Share of its own colour a surface under the ground gives by full night. */
export const INTERIOR_GLOW = 0.62
/** Less than this under the street is a basement or a stair, not a place with its own light. */
const DEEP_M = 6

export interface InteriorModel { object: THREE.Object3D; box: THREE.Box3 }

export function isInterior(box: THREE.Box3, groundAt: (x: number, z: number) => number | null): boolean {
  const g = groundAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2)
  if (g === null || !Number.isFinite(g)) return false
  return g - box.min.y >= DEEP_M && (g - box.min.y) / Math.max(box.max.y - box.min.y, 1e-3) >= 0.6
}

const materialsOf = (root: THREE.Object3D, use: (m: THREE.MeshLambertMaterial) => void): void => root.traverse((o) => {
  const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
  for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) if ((m as THREE.MeshLambertMaterial).isMeshLambertMaterial) use(m as THREE.MeshLambertMaterial)
})

export function createInteriorLight(): {
  /** Called every few frames: model tiles bring materials of their own as they stream in. */
  sweep(models: ReadonlyArray<InteriorModel>, groundAt: (x: number, z: number) => number | null, amount: number): void
  clear(): void
} {
  const own = new Map<THREE.MeshLambertMaterial, THREE.Color>()
  const api = {
    sweep(models: ReadonlyArray<InteriorModel>, groundAt: (x: number, z: number) => number | null, amount: number): void {
      const deep = amount > 0.01 ? models.filter((m) => isInterior(m.box, groundAt)) : []
      if (deep.length === 0) { api.clear(); return }
      // Models share materials of one colour: what stands on the street keeps its own.
      const above = new Set<THREE.Material>()
      for (const m of models) if (!deep.includes(m)) materialsOf(m.object, (x) => above.add(x))
      for (const m of deep) materialsOf(m.object, (x) => {
        if (above.has(x)) return
        if (!own.has(x)) own.set(x, x.emissive.clone())
        x.emissive.copy(x.color).multiplyScalar(INTERIOR_GLOW * amount)
      })
    },
    clear(): void {
      for (const [m, c] of own) m.emissive.copy(c)
      own.clear()
    },
  }
  return api
}
