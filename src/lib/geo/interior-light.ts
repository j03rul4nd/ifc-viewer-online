// ─── interior light ───────────────────────────────────────────────────────────
// A station under the street is lit by its own lamps, whatever the hour. The map's
// lights are the sky's: by night a model that lies below the ground was black
// inside a city full of lit windows, and by day flat.
//
// ONLY WHERE THE FILE'S OWN COLOURS ARE ASKED FOR (`?finish=file`, or `finish` in
// a scene): it changes how a model looks, and nobody else's model is touched.
//
// No lamp is added: a light more in the scene recompiles every shader of the
// city. The model's own materials give back a share of their colour instead, as
// under a lit ceiling: floors most, walls less, ceilings least.

import * as THREE from 'three'

/** Share of its own colour a floor under the ground gives back by full night, and by day. */
export const INTERIOR_NIGHT = 0.62
export const INTERIOR_DAY = 0.3
/** Less than this under the street is a basement or a stair, not a place with its own light. */
const DEEP_M = 6

export interface InteriorModel { object: THREE.Object3D; box: THREE.Box3 }
type Lambert = THREE.MeshLambertMaterial
type Lit = Lambert['onBeforeCompile'] & { interior?: { value: number } }

export function isInterior(box: THREE.Box3, groundAt: (x: number, z: number) => number | null): boolean {
  const g = groundAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2)
  if (g === null || !Number.isFinite(g)) return false
  return g - box.min.y >= DEEP_M && (g - box.min.y) / Math.max(box.max.y - box.min.y, 1e-3) >= 0.6
}

const materialsOf = (root: THREE.Object3D, use: (m: Lambert) => void): void => root.traverse((o) => {
  const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
  for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) if ((m as Lambert).isMeshLambertMaterial) use(m as Lambert)
})

/** Adds the light to a material once, over whatever patch it carries (the section fill has its own). */
function light(m: Lambert, amount: { value: number }): void {
  const before = m.onBeforeCompile as Lit
  if (before.interior) return
  const key = m.customProgramCacheKey
  const patch: Lit = (shader, renderer) => {
    before.call(m, shader, renderer)
    if (shader.uniforms.uInterior) return
    shader.uniforms.uInterior = amount
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uInterior;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 roomN = inverseTransformDirection( normal, viewMatrix );
  totalEmissiveRadiance += diffuseColor.rgb * uInterior * ( 0.68 + 0.1 * abs( roomN.x ) + ( roomN.y > 0.0 ? 0.32 : 0.28 ) * roomN.y );`)
  }
  patch.interior = amount
  m.onBeforeCompile = patch
  m.customProgramCacheKey = () => `${key.call(m)}|interior`
  m.needsUpdate = true
}

export function createInteriorLight(): {
  /** Called every few frames: model tiles bring materials of their own as they stream in. `glow` 0 by day, 1 by night. */
  sweep(models: ReadonlyArray<InteriorModel>, groundAt: (x: number, z: number) => number | null, glow: number): void
  clear(): void
} {
  const amount = { value: 0 }
  return {
    sweep(models, groundAt, glow) {
      amount.value = INTERIOR_DAY + (INTERIOR_NIGHT - INTERIOR_DAY) * glow
      const deep = models.filter((m) => isInterior(m.box, groundAt))
      if (deep.length === 0) return
      // Models share materials of one colour: what stands on the street keeps its own.
      const above = new Set<THREE.Material>()
      for (const m of models) if (!deep.includes(m)) materialsOf(m.object, (x) => above.add(x))
      for (const m of deep) materialsOf(m.object, (x) => { if (!above.has(x)) light(x, amount) })
    },
    // The patch stays, at nothing: another one may lie over it by now.
    clear() { amount.value = 0 },
  }
}
