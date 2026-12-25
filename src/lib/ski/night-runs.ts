// ─── night-runs ───────────────────────────────────────────────────────────────
// Runs mapped as lit (`piste:lit`, `lit`): masts with floodlights along one side, and the
// pools of light they lay on the snow, which the ground's own shader reads (ski-ground-shader
// `uSkiLamp`). That a run is lit is mapped; where each mast stands is INVENTED, one every
// forty-odd metres, as such runs have them.

import * as THREE from 'three'
import type { PisteField, PistePole } from './piste-field'
import { SKI_GROUND } from './ski-ground-shader'

export const MAST_EVERY_M = 44
const MAST_M = 9.5
/** How far a mast lights the snow, metres. */
const POOL_M = 34

/** Light on the snow per texel of the field, 0..255. `masts` stand at the edge and shine inwards. */
export function lampPools(f: PisteField, masts: readonly PistePole[]): Uint8Array {
  const out = new Uint8Array(f.w * f.h)
  for (const p of masts) {
    // The lamps look across the run and a little down it. The right of (ux, uz) is (−uz, ux).
    const ux = Math.sin(p.heading), uz = Math.cos(p.heading), x = p.x + uz * p.side * 13 + ux * 4, z = p.z - ux * p.side * 13 + uz * 4
    const i0 = Math.max(0, Math.floor((x - POOL_M - f.x0) / f.cell)), i1 = Math.min(f.w - 1, Math.ceil((x + POOL_M - f.x0) / f.cell))
    const j0 = Math.max(0, Math.floor((z - POOL_M - f.z0) / f.cell)), j1 = Math.min(f.h - 1, Math.ceil((z + POOL_M - f.z0) / f.cell))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(f.x0 + (i + 0.5) * f.cell - x, f.z0 + (j + 0.5) * f.cell - z) / POOL_M
      if (d >= 1) continue
      const at = j * f.w + i
      out[at] = Math.min(255, out[at] + 235 * (1 - d * d) ** 2)
    }
  }
  return out
}

export interface NightRuns { group: THREE.Group; triangles: number; dispose(): void }

/** Masts with two floodlights each: two draws, and a third for the glow. */
export function buildMasts(masts: readonly PistePole[], groundAt: (x: number, z: number) => number | null): NightRuns | null {
  if (masts.length === 0) return null
  const group = new THREE.Group()
  group.name = 'ski-masts'
  const pole = new THREE.CylinderGeometry(0.08, 0.14, MAST_M + 1, 6, 1, true).translate(0, (MAST_M - 1) / 2, 0)
  const lamp = new THREE.BoxGeometry(0.7, 0.45, 0.28), glow = new THREE.PlaneGeometry(1, 1)
  const steel = new THREE.MeshLambertMaterial({ color: '#8d949b' }) // theme-allow-color: 3D scene material
  const glass = new THREE.MeshBasicMaterial({ color: '#ffffff' }) // theme-allow-color: 3D scene material
  glass.onBeforeCompile = (s) => {
    s.uniforms.uSkiLamp = SKI_GROUND.uSkiLamp
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSkiLamp;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix( vec3( 0.24, 0.26, 0.28 ), vec3( 3.2, 3.0, 2.5 ), uSkiLamp );\n#include <opaque_fragment>')
  }
  glass.customProgramCacheKey = () => 'ski-mast-lamp'
  const halo = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  halo.onBeforeCompile = (s) => {
    s.uniforms.uSkiLamp = SKI_GROUND.uSkiLamp
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHalo;').replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
	vHalo = position.xy * 2.0;
	mvPosition = modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
	mvPosition.xy += position.xy * 7.0 * length( modelMatrix[ 0 ].xyz );
	gl_Position = projectionMatrix * mvPosition;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSkiLamp;\nvarying vec2 vHalo;')
      .replace('#include <opaque_fragment>', 'float r = max( 0.0, 1.0 - length( vHalo ) );\noutgoingLight = vec3( 1.0, 0.92, 0.76 ) * r * r * r * 0.9 * uSkiLamp;\n#include <opaque_fragment>')
  }
  halo.customProgramCacheKey = () => 'ski-mast-halo'
  const poles = new THREE.InstancedMesh(pole, steel, masts.length), lamps = new THREE.InstancedMesh(lamp, glass, masts.length * 2), halos = new THREE.InstancedMesh(glow, halo, masts.length)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
  masts.forEach((p, i) => {
    const y = groundAt(p.x, p.z) ?? 0, ux = Math.sin(p.heading), uz = Math.cos(p.heading), inX = uz * p.side, inZ = -ux * p.side
    // A little back from the edge, clear of the marker poles.
    const x = p.x - inX * 1.5, z = p.z - inZ * 1.5
    poles.setMatrixAt(i, m.makeTranslation(x, y, z))
    for (const [k, turn] of [[0, -0.5], [1, 0.5]] as const) {
      q.setFromEuler(e.set(0.75, Math.atan2(inX, inZ) + turn, 0))
      lamps.setMatrixAt(i * 2 + k, m.compose(at.set(x + inX * 0.3 + ux * turn * 1.1, y + MAST_M - 0.2, z + inZ * 0.3 + uz * turn * 1.1), q, one))
    }
    halos.setMatrixAt(i, m.makeTranslation(x + inX * 0.4, y + MAST_M - 0.2, z + inZ * 0.4))
  })
  poles.name = 'ski-mast-pylon'; lamps.name = 'ski-mast-lamps'; halos.name = 'ski-mast-halos'
  for (const o of [poles, lamps, halos]) { o.computeBoundingSphere(); group.add(o) }
  return {
    group, triangles: masts.length * (12 + 24 + 2),
    dispose() { group.removeFromParent(); for (const o of [poles, lamps, halos]) o.dispose(); for (const o of [pole, lamp, glow, steel, glass, halo]) o.dispose(); group.clear() },
  }
}
