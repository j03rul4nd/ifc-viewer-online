// ─── city-street-material ─────────────────────────────────────────────────────
// What the far city's streets are painted with: the district's own road
// materials (osm-scene finishes its carriageways with the same two), so both
// take the sun, the sky and every look alike.
//
// Two differences, both invisible. The detail map's position is read off the
// scene instead of being stored (8 bytes a vertex), and new streets fade in by
// opacity: they are in the transparent pass already.

import * as THREE from 'three'
import { applyStreetGlow, createSurfaceMaterial } from './surface-shaders'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { FADE_LEVELS } from './city-cells'

/** [on the ground, standing]: the two groups of a street mesh. */
export type StreetMaterials = [THREE.Material, THREE.Material]

function litMaterial(solid: boolean, opacity: number): THREE.Material {
  const m = createSurfaceMaterial('asphalt', { opacity })
  const base = m.onBeforeCompile
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer)
    for (const [from, to] of [['attribute vec2 aSurf;', ''], ['vSurf = aSurf;', 'vSurf = ( modelMatrix * vec4( position, 1.0 ) ).xz;']]) {
      if (!shader.vertexShader.includes(from)) throw new Error('city-street-material: surface-shaders changed its aSurf')
      shader.vertexShader = shader.vertexShader.replace(from, to)
    }
    // The normals say which way is up. Turned by the facing side, a sliver that
    // a slope tips over goes black.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')
      // A deck's underside is dark, and has no business showing from above.
      + (solid ? '\nif ( ! gl_FrontFacing && dot( normal, cross( vTanX, vTanY ) ) < - 0.5 ) discard;\n' : ''))
  }
  m.customProgramCacheKey = () => `surface-asphalt-city${solid ? '-solid' : ''}`
  return finish(m, solid, opacity)
}

function plainMaterial(solid: boolean, opacity: number, tint: THREE.Color): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, opacity, transparent: true, depthWrite: false })
  // Shared: a look change reaches every street in the next frame.
  m.color = tint
  return applyStreetGlow(finish(m, solid, opacity))
}

function finish<M extends THREE.Material>(m: M, solid: boolean, opacity: number): M {
  // Every face looks up: the second pass three gives a see-through two-sided mesh would draw nothing.
  m.forceSinglePass = true
  if (!solid) return applyGroundDepthNudge(m)
  m.transparent = opacity < 1
  m.depthWrite = true
  m.polygonOffset = false
  return m
}

export interface StreetPalette {
  /** `fade`: a step of the fade-in (city-cells fadeLevel), or null when done. */
  get(lit: boolean, fade: number | null): StreetMaterials
  /** The look's light on the plain (simple detail) streets. */
  tint: THREE.Color
  dispose(): void
}

/** Materials are made when first asked for: a session uses one of the two sets. */
export function createStreetPalette(): StreetPalette {
  const made = new Map<string, StreetMaterials>()
  const tint = new THREE.Color(1, 1, 1)
  return {
    tint,
    get(lit, fade) {
      const key = `${lit}|${fade}`
      let pair = made.get(key)
      if (!pair) {
        const opacity = fade === null ? 1 : (fade + 1) / (FADE_LEVELS + 1)
        pair = lit ? [litMaterial(false, opacity), litMaterial(true, opacity)] : [plainMaterial(false, opacity, tint), plainMaterial(true, opacity, tint)]
        pair.forEach((m, i) => { m.name = `city-street${lit ? '-lit' : ''}${i ? '-solid' : ''}` })
        made.set(key, pair)
      }
      return pair
    },
    dispose() { for (const pair of made.values()) for (const m of pair) m.dispose(); made.clear() },
  }
}

