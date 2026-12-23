// ─── building contact ─────────────────────────────────────────────────────────
// GROUND OCCLUSION: the soft dark band where a building meets the pavement.
//
// The sun's shadow map covers a district at about a metre a texel, so it draws
// the long shadow across the street but never the last three metres at the foot
// of a wall — and it draws nothing at all on the shaded side. That missing band
// is why blocks looked set down on the map instead of standing in it. Mapbox
// Standard does the same thing under the same name (ground radius 3 m).
//
// One strip per outside wall, dark at the wall and gone 3 m out, all in ONE
// geometry: two triangles a wall and a single draw call. No render pass, no
// texture; it therefore shows in every capture path.
//
// PURE but for the BufferGeometry it returns.

import * as THREE from 'three'
import { latLonToNormalized, WEB_MERCATOR_WORLD_M, cosLatScale } from './geo-math'
import { createGroundFrame, type GroundFrameOptions } from './ground-frame'
import type { BuildingLike } from './building-mesh'
import type { Steps } from './steps'
import { runToEnd } from './steps'
import { runSliced, type SliceOptions } from './render-scheduler'

/** How far the occlusion reaches over the ground, metres. */
export const CONTACT_RADIUS_M = 3
/** Darkness right at the wall, 0–1. */
export const CONTACT_ALPHA = 0.5
/** Beyond this from the anchor the haze and the pixel size hide it. */
export const CONTACT_REACH_M = 520
/** Longest piece of wall between two ground samples, metres. */
const PIECE_M = 14
/** Above the ground, under nothing: the layer only tests depth. */
const LIFT_M = 0.06

export interface ContactOptions extends GroundFrameOptions {
  anchorLon: number
}

export interface ContactMesh {
  geometry: THREE.BufferGeometry
  /** Translation the mesh needs: the positions are local to the anchor. */
  origin: THREE.Vector2
}

function* contactSteps(buildings: ReadonlyArray<BuildingLike>, opts: ContactOptions): Steps<ContactMesh | null> {
  const mToN = 1 / (WEB_MERCATOR_WORLD_M * cosLatScale(opts.anchorLat))
  const frame = createGroundFrame(opts)
  const o = latLonToNormalized(opts.anchorLat, opts.anchorLon)
  const position: number[] = [], alpha: number[] = [], index: number[] = []
  const reach = CONTACT_RADIUS_M

  for (const [bi, b] of buildings.entries()) {
    if (bi % 64 === 0) yield
    // A canopy on posts and a part that starts up in the air touch nothing.
    if (b.style?.openCanopy || b.height.minHeightM > 0.5 || b.ring.length < 3) continue
    let ring = b.ring.map((p) => {
      const n = latLonToNormalized(p.lat, p.lon)
      return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN }
    })
    if (Math.hypot(ring[0].x, ring[0].y) > CONTACT_REACH_M) continue
    ring = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(p.x - q.x, p.y - q.y) > 0.05 })
    if (ring.length < 3) continue
    let area = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j].x * ring[i].y - ring[i].x * ring[j].y
    if (area < 0) ring.reverse()

    // Low things occlude less: a kiosk has a thin edge, a block a full one.
    const strength = Math.min(1, 0.45 + b.height.heightM / 18)
    const n = ring.length
    const normal = ring.map((p, i) => {
      const q = ring[(i + 1) % n], l = Math.hypot(q.x - p.x, q.y - p.y)
      return { x: (q.y - p.y) / l, y: -(q.x - p.x) / l }
    })
    // Mitred outwards at each corner, so neighbouring strips share an edge. The
    // mitre is capped: a needle-sharp corner must not throw a dark spike.
    const outer = ring.map((p, i) => {
      const a = normal[(i + n - 1) % n], c = normal[i]
      const mx = a.x + c.x, my = a.y + c.y, l2 = mx * mx + my * my
      if (l2 < 0.05) return { x: p.x + c.x * reach, y: p.y + c.y * reach }
      const k = Math.min(1.6, 2 / Math.max(1e-6, l2) * Math.sqrt(l2)) * reach / Math.sqrt(l2)
      return { x: p.x + mx * k, y: p.y + my * k }
    })
    const put = (x: number, y: number, a: number): void => {
      const nx = o.nx + x * mToN, ny = o.ny + y * mToN
      position.push(x * mToN, y * mToN, frame.groundZ(nx, ny) + LIFT_M * mToN)
      alpha.push(a)
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const pieces = Math.max(1, Math.ceil(Math.hypot(ring[j].x - ring[i].x, ring[j].y - ring[i].y) / PIECE_M))
      const base = position.length / 3
      for (let k = 0; k <= pieces; k++) {
        const t = k / pieces
        put(ring[i].x + (ring[j].x - ring[i].x) * t, ring[i].y + (ring[j].y - ring[i].y) * t, strength)
        put(outer[i].x + (outer[j].x - outer[i].x) * t, outer[i].y + (outer[j].y - outer[i].y) * t, 0)
      }
      // Counter-clockwise seen from above: wall edge, then outwards.
      for (let k = 0; k < pieces; k++) {
        const v = base + k * 2
        index.push(v, v + 1, v + 3, v, v + 3, v + 2)
      }
    }
  }
  if (index.length === 0) return null
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('aShade', new THREE.Float32BufferAttribute(alpha, 1))
  geometry.setIndex(index)
  geometry.computeBoundingSphere()
  return { geometry, origin: new THREE.Vector2(o.nx, o.ny) }
}

export function buildBuildingContact(buildings: ReadonlyArray<BuildingLike>, opts: ContactOptions): ContactMesh | null {
  return runToEnd(contactSteps(buildings, opts))
}

/** The same, giving the main thread back; `undefined` means cancelled. */
export function buildBuildingContactSliced(
  buildings: ReadonlyArray<BuildingLike>, opts: ContactOptions, slice: SliceOptions = {},
): Promise<ContactMesh | null | undefined> {
  return runSliced(contactSteps(buildings, opts), slice)
}

/**
 * Drawn after the ground and the streets (which write no depth) and tested
 * against everything that does, with the same bias they use.
 */
export function createContactMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({
    color: 0x1b1d24, transparent: true, depthWrite: false, opacity: CONTACT_ALPHA,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: true,
  })
  m.name = 'building-contact'
  m.customProgramCacheKey = () => 'building-contact'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aShade;\nvarying float vShade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = aShade;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vShade;')
      // Squared: dense in the last half metre, a breath at three.
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vShade * vShade;')
  }
  return m
}
