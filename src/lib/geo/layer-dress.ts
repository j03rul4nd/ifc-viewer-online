// ─── layer-dress ──────────────────────────────────────────────────────────────
// The shader patches a map layer gets from where it stands: snow on what is
// built, trodden snow and lamp glow on the streets.
//
// They belong BEFORE a layer is compiled ahead. Each one makes a different
// program, so a patch attached when the layer is mounted threw the compiled
// programs away, and the frame that first showed the district compiled some
// twenty of them again on the main thread: ten seconds of frozen page wherever
// the map finds ski data, which includes places without a resort.
//
// Every patch here leaves a material that already has it alone, so dressing a
// layer again when it is mounted changes nothing.

import type * as THREE from 'three'
import { applyStreetGlow } from './surface-shaders'
import type { SkiMapLayer } from './ski-context-layer'

/** Kinds that carry traffic: lit as streets rather than as ground, and cleared of snow. */
export const STREET_KINDS: ReadonlySet<string> = new Set(['road', 'bridge'])

/** Attach every shader patch a layer of this kind is drawn with. */
export function dressLayer(kind: string, object: THREE.Object3D, ski: Pick<SkiMapLayer, 'snowOn' | 'treadSnow'>): void {
  if (STREET_KINDS.has(kind)) {
    object.traverse((o) => {
      const m = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).material : []
      for (const mat of Array.isArray(m) ? m : [m]) {
        const basic = mat as THREE.MeshBasicMaterial
        if (basic.isMeshBasicMaterial && basic.name !== 'facade-unlit' && !basic.userData.mapWater) applyStreetGlow(basic)
      }
    })
    ski.treadSnow(object)
  } else if (kind !== 'rail' && kind !== 'water') {
    // Snow lies on what stands, not on the streets that are cleared.
    ski.snowOn(object)
  }
}
