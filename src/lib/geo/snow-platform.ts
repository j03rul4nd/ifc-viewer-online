// ─── snow-platform ────────────────────────────────────────────────────────────
// The great decks a ski resort lays over its river so that the runs end at the lifts:
// mapped as the outline of a bridge, hundreds of metres round. As a bridge it came out as
// one dark slab hung level in the air. It is ground: it starts at the height of one bank,
// ends at that of the other, and carries the same snow and the same runs.
//
// Its outline is the map's. How thick it is, and that it rests on both banks, is an
// ESTIMATE: nobody maps the level of a deck.
//
// Pure but for the last function.

import * as THREE from 'three'
import type { PlanPoint as Pt } from './ski-context-field'
import { attachSkiGround } from '../ski/ski-ground-shader'

/** Smaller than this it is a footbridge or a road, and somebody else's. */
export const PLATFORM_MIN_M2 = 500
const DECK_M = 1.3
const OVER_M = 0.35

export interface Platform { ring: Pt[]; levels: number[] }

export function ringAreaM2(ring: ReadonlyArray<Pt>): number {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j].x * ring[i].z - ring[i].x * ring[j].z
  return Math.abs(a) / 2
}

/** The ground at its corners is what it rests on. Null where that is not known. */
export function platformFrom(outline: ReadonlyArray<Pt>, groundAt: (x: number, z: number) => number | null): Platform | null {
  const last = outline[outline.length - 1], ring = outline.slice(0, Math.hypot(last.x - outline[0].x, last.z - outline[0].z) < 0.1 ? -1 : undefined)
  if (ring.length < 3 || ringAreaM2(ring) < PLATFORM_MIN_M2) return null
  const c = { x: ring.reduce((s, p) => s + p.x, 0) / ring.length, z: ring.reduce((s, p) => s + p.z, 0) / ring.length }
  const levels: number[] = []
  for (const p of ring) {
    // The bank, not the edge of the water: the highest ground a few metres either way.
    let top = -Infinity
    const l = Math.hypot(p.x - c.x, p.z - c.z) || 1
    for (const d of [-4, 0, 4, 8]) top = Math.max(top, groundAt(p.x + ((p.x - c.x) / l) * d, p.z + ((p.z - c.z) / l) * d) ?? -Infinity)
    if (!Number.isFinite(top)) return null
    levels.push(top + OVER_M)
  }
  return { ring, levels }
}

/** Height of the deck, by its corners (mean value coordinates: level along every side, no bump inside). */
export function platformHeight({ ring, levels }: Platform, x: number, z: number): number {
  let sum = 0, out = 0
  const n = ring.length
  const d = ring.map((p) => Math.hypot(p.x - x, p.z - z))
  for (let i = 0; i < n; i++) if (d[i] < 1e-3) return levels[i]
  const half = ring.map((p, i) => {
    const q = ring[(i + 1) % n], ax = p.x - x, az = p.z - z, bx = q.x - x, bz = q.z - z
    return Math.atan2(ax * bz - az * bx, ax * bx + az * bz) / 2
  })
  for (let i = 0; i < n; i++) if (Math.abs(Math.abs(half[i]) - Math.PI / 2) < 1e-6) {
    const j = (i + 1) % n
    return (levels[i] * d[j] + levels[j] * d[i]) / (d[i] + d[j])
  }
  for (let i = 0; i < n; i++) {
    const w = (Math.tan(half[(i + n - 1) % n]) + Math.tan(half[i])) / d[i]
    sum += w; out += w * levels[i]
  }
  return Math.abs(sum) < 1e-12 ? levels[0] : out / sum
}

export function insidePlatform({ ring }: Platform, x: number, z: number): boolean {
  let on = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) on = !on
  }
  return on
}

/** The deck, its edge, and piers in the open under it. One mesh for the snow, one for the concrete. */
export function buildPlatform(p: Platform, groundAt: (x: number, z: number) => number | null): THREE.Group {
  const { ring } = p, group = new THREE.Group()
  group.name = 'ski-platform'
  const top: number[] = []
  const y = (x: number, z: number): number => Math.max(platformHeight(p, x, z), (groundAt(x, z) ?? -Infinity) + 0.12)
  const cut = (a: Pt, b: Pt, c: Pt): void => {
    const l = [Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(b.x - c.x, b.z - c.z), Math.hypot(c.x - a.x, c.z - a.z)], m = Math.max(...l)
    if (m > 7) {
      const [p0, p1, p2] = m === l[0] ? [a, b, c] : m === l[1] ? [b, c, a] : [c, a, b], h = { x: (p0.x + p1.x) / 2, z: (p0.z + p1.z) / 2 }
      cut(p0, h, p2); cut(h, p1, p2)
      return
    }
    const up = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x) < 0
    for (const v of up ? [a, b, c] : [a, c, b]) top.push(v.x, y(v.x, v.z), v.z)
  }
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring.map((q) => new THREE.Vector2(q.x, q.z)), [])) cut(ring[i], ring[j], ring[k])
  const deck = new THREE.BufferGeometry()
  deck.setAttribute('position', new THREE.Float32BufferAttribute(top, 3))
  deck.computeVertexNormals()
  // The summer floor: compacted gravel. Under it the winter ground paints snow and runs.
  const snow = new THREE.MeshBasicMaterial({ color: '#b9b2a4', side: THREE.DoubleSide, name: 'ski-platform-top' }) // theme-allow-color: 3D scene material
  snow.defines = { SKI_LEVEL: '' }
  snow.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlatW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPlatW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlatW;')
  }
  snow.customProgramCacheKey = () => 'ski-platform'
  attachSkiGround(snow, { world: 'vPlatW', before: '#include <opaque_fragment>' })
  group.add(new THREE.Mesh(deck, snow))

  const wall: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => { wall.push(...a, ...b, ...c, ...a, ...c, ...d) }
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 5))
    const at = (t: number): { x: number; z: number; top: number; low: number } => {
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, h = y(x, z), g = groundAt(x, z) ?? h - DECK_M
      // Near the bank the edge goes into the ground; over the river it is a slab.
      return { x, z, top: h, low: h - g < 3.2 ? g - 0.6 : h - DECK_M }
    }
    for (let k = 0; k < n; k++) {
      const s = at(k / n), e = at((k + 1) / n)
      quad([s.x, s.low, s.z], [e.x, e.low, e.z], [e.x, e.top, e.z], [s.x, s.top, s.z])
    }
  }
  const xs = ring.map((q) => q.x), zs = ring.map((q) => q.z)
  for (let x = Math.min(...xs) + 7; x < Math.max(...xs); x += 14) for (let z = Math.min(...zs) + 7; z < Math.max(...zs); z += 14) {
    const g = insidePlatform(p, x, z) ? groundAt(x, z) : null, h = platformHeight(p, x, z)
    if (g === null || h - g < 2.5) continue
    const r = 0.55
    const c = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([i, j]) => [x + i, z + j])
    for (let k = 0; k < 4; k++) { const s = c[k], e = c[(k + 1) % 4]; quad([s[0], g - 0.5, s[1]], [e[0], g - 0.5, e[1]], [e[0], h - 0.3, e[1]], [s[0], h - 0.3, s[1]]) }
  }
  const edge = new THREE.BufferGeometry()
  edge.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3))
  edge.computeVertexNormals()
  const concrete = new THREE.Mesh(edge, new THREE.MeshStandardMaterial({ color: '#8f8a82', roughness: 0.95, side: THREE.DoubleSide, name: 'ski-platform-edge' })) // theme-allow-color: 3D scene material
  concrete.castShadow = concrete.receiveShadow = true
  group.add(concrete)
  return group
}
