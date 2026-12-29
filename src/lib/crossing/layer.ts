// The two elements of a crossing, drawn by us over the faded models. The library
// streams the models in pieces, paints them in another thread and sorts what is
// see-through by the age of its paint: one of the two could be missing, or
// under the other. These are always here, whole and in this order.

import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import type { ViewerAPI } from '../viewer'
import type { How, Tris, V3 } from './see'

type Host = Pick<ViewerAPI, 'drawingHost'>
const NAME = 'crossing-pair', DRESS = 'crossing-dress'
// theme-allow-color: 3D materials, not the page
const CUT = '#d11f3a', AIR = '#1f9d57', GHOST = { light: { color: '#8f949c', opacity: 0.12 }, dark: { color: '#c9ccd2', opacity: 0.1 } }
/** What setSpotlight() fades: told by its opacity, the materials have no other mark. */
const FADED = 0.16
export type Theme = 'light' | 'dark'
/** Neither moves by itself, and each change asks for its drawing. Without saying so the viewer draws all the time (perf/render-governor.ts). */
const STILL = (): number => Infinity

/** Light from above and one side, baked in: the colour beside the text and the colour here are the same one. */
function solid(tris: Tris, color: string): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = tris.length / 9, tone = new Float32Array(tris.length), c = new THREE.Color(color)
  for (let i = 0; i < n; i++) {
    const o = i * 9, ux = tris[o + 3] - tris[o], uy = tris[o + 4] - tris[o + 1], uz = tris[o + 5] - tris[o + 2], vx = tris[o + 6] - tris[o], vy = tris[o + 7] - tris[o + 1], vz = tris[o + 8] - tris[o + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1, lit = 0.62 + 0.38 * Math.abs(y / l) + 0.24 * Math.abs(x / l) + 0.02 * Math.abs(z / l)
    for (let k = 0; k < 3; k++) { tone[o + k * 3] = c.r * lit; tone[o + k * 3 + 1] = c.g * lit; tone[o + k * 3 + 2] = c.b * lit }
  }
  g.setAttribute('position', new THREE.BufferAttribute(tris instanceof Float32Array ? tris : new Float32Array(tris), 3)); g.setAttribute('color', new THREE.BufferAttribute(tone, 3))
  return g
}
const paint = (o: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false, ...o })
/** Nearer than the faded copy of itself, which is in the same place. */
const OVER = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 } as const

export interface Pair { /** In the order of the colours. */ tris: [Tris, Tris]; colors: [string, string]; how: How; /** The smaller one: 0 or 1. */ small: 0 | 1; /** The same thing twice in one place: the second is only its edges. */ twin?: boolean; /** The other ones of the same decision, by colour. */ more: [Tris | null, Tris | null]; cut: Float32Array; /** There is air between them: neither is seen through the other, and from where to where, in six numbers. */ gap?: ArrayLike<number>; at: V3; /** Metres in front of the point that stay; what is nearer to the eye is cut. */ room: number }

export function buildPair(p: Pair): THREE.Group {
  const group = new THREE.Group()
  group.name = NAME
  const put = <T extends THREE.Object3D>(o: T, order: number): T => { o.renderOrder = order; o.frustumCulled = false; group.add(o); return o }
  const thick = (segments: ArrayLike<number>, color: string): void => {
    const g = new LineSegmentsGeometry()
    g.setPositions(segments instanceof Float32Array ? segments : new Float32Array(segments))
    put(new LineSegments2(g, new LineMaterial({ color: new THREE.Color(color).getHex(), linewidth: 3, depthTest: false, transparent: true, toneMapped: false, fog: false } as ConstructorParameters<typeof LineMaterial>[0])), 5)
  }
  for (const k of [0, 1] as const) {
    if (k && p.twin) { const g = solid(p.tris[1], p.colors[1]); thick(new THREE.EdgesGeometry(g, 28).getAttribute('position').array, p.colors[1]); g.dispose(); continue }
    const g = solid(p.tris[k], p.colors[k]), dark = new THREE.Color(p.colors[k]).multiplyScalar(0.35)
    if (p.how === k) put(new THREE.Mesh(g, paint({ transparent: true, opacity: 0.4, depthWrite: false, ...OVER })), -2)
    else if (p.small === k) {
      // The part that is inside the other one, fainter; then what is outside. Both after the big one.
      if (p.how === 'solid' && !p.gap) put(new THREE.Mesh(g, paint({ transparent: true, opacity: 0.45, depthWrite: false, depthFunc: THREE.GreaterDepth })), -4)
      put(new THREE.Mesh(g, paint({ transparent: true, ...OVER })), -3)
    } else put(new THREE.Mesh(g, paint(OVER)), 0)
    if (p.tris[k].length <= 9 * 20_000) {
      const e = new THREE.EdgesGeometry(g, 28)
      put(new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: dark, transparent: true, opacity: p.small === k || p.how === k ? 0.9 : 0.55, depthTest: !!p.gap || (p.small !== k && p.how !== k), toneMapped: false, fog: false })), -1)
    }
    const m = p.more[k]
    if (m?.length) put(new THREE.Mesh(solid(m, p.colors[k]), paint({ transparent: true, opacity: 0.4, depthWrite: false, ...OVER })), -5)
  }
  if (p.cut.length) thick(p.cut, CUT)
  if (p.gap) thick(p.gap, AIR)
  group.userData = { at: new THREE.Vector3(...p.at), room: p.room, redrawEveryMs: STILL }
  return group
}
export function dropPair(group: THREE.Object3D): void {
  group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.() })
}

/** Puts a pair in the scene in place of the one there is; null takes it away. Returns the one that goes. */
export function setPair(v: Host, group: THREE.Object3D | null): THREE.Object3D | null {
  const { scene, requestRender } = v.drawingHost(), old = scene.getObjectByName(NAME) ?? null
  // With two on the screen, the pointer lights nothing of the faded rest (viewer.ts, onPointerMove).
  scene.userData.onlyPair = !!group
  if (old === group) return null
  if (old) scene.remove(old)
  if (group) scene.add(group)
  if (old || group) requestRender()
  return old
}

/**
 * The faded models in the light or the dark, and open in front of the crossing:
 * ten faded walls in a row are a wall. It runs in every frame, because the
 * models arrive in pieces and the person walks around.
 */
export function dress(v: Host, theme: Theme): void {
  const { scene, requestRender } = v.drawingHost()
  let gate = scene.getObjectByName(DRESS) as THREE.Mesh | undefined
  if (!gate) {
    const mesh = gate = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }))
    mesh.name = DRESS; mesh.userData.redrawEveryMs = STILL; mesh.frustumCulled = false; mesh.renderOrder = -100
    const plane = new THREE.Plane(), planes = [plane], dir = new THREE.Vector3(), eye = new THREE.Vector3()
    mesh.onBeforeRender = (_r, _s, camera) => {
      const pair = scene.getObjectByName(NAME), look = GHOST[mesh.userData.theme as Theme]
      if (pair) {
        const { at, room } = pair.userData as { at: THREE.Vector3; room: number }
        camera.getWorldPosition(eye); dir.copy(at).sub(eye)
        const d = dir.length(); dir.normalize()
        plane.setFromNormalAndCoplanarPoint(dir, eye.addScaledVector(dir, Math.max(0, d - room)))
      }
      scene.traverseVisible((o) => {
        const list = (o as THREE.Mesh).material
        if (!list || o === mesh || o.parent === pair) return
        for (const m of Array.isArray(list) ? list : [list]) {
          const lod = (m as THREE.ShaderMaterial).uniforms?.lodOpacity, was = m.userData.faded ?? (Math.abs((lod?.value ?? m.opacity) - FADED) < 1e-4 && (lod || (m as THREE.MeshLambertMaterial).isMeshLambertMaterial))
          if (!was) continue
          m.userData.faded = true
          if (m.userData.dress !== look) { m.userData.dress = look; const c = lod ? (m as THREE.ShaderMaterial).uniforms.lodColor.value : (m as THREE.MeshLambertMaterial).color; c.set(look.color); if (lod) lod.value = look.opacity * 1.4; else m.opacity = look.opacity }
          m.clippingPlanes = pair ? planes : null
        }
      })
    }
    scene.add(mesh)
  }
  gate.userData.theme = theme
  requestRender()
}
/** The light the faded models are in now, if somebody has chosen it. */
export const dressed = (v: Host): Theme | undefined => v.drawingHost().scene.getObjectByName(DRESS)?.userData.theme as Theme | undefined
