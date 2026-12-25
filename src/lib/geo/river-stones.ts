// ─── river-stones ─────────────────────────────────────────────────────────────
// Boulders along a mountain river: at the foot of its banks and here and there in the
// water. Without them a stream between snowy meadows is a strip of blue paper.
//
// Where the river runs is the map's; every stone is an ESTIMATE and one instance of one
// mesh. Pure but for the last function.

import * as THREE from 'three'
import type { PlanPoint as Pt } from './ski-context-field'
import { attachSnowCap } from '../ski/ski-ground-shader'

export interface Stone { x: number; z: number; r: number; turn: number; sink: number }

/** One stone about every 2 m of bank, in groups. `blocked` keeps bridges and streets clear. */
export function riverStones(rings: ReadonlyArray<ReadonlyArray<Pt>>, blocked: (x: number, z: number) => boolean, reachM: number, cap: number): Stone[] {
  const out: Stone[] = []
  let k = 0
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], len = Math.hypot(b.x - a.x, b.z - a.z)
      // The short end of a ribbon is where it meets the next one, not a bank.
      if (len < 0.5) continue
      const nx = (b.z - a.z) / len, nz = -(b.x - a.x) / len
      for (let s = 0; s < len; s += 1.9) {
        const u = noise(++k), v = noise(k + 7919), w = noise(k + 104729)
        // In groups: whole stretches of bank are gravel under snow.
        if (Math.sin((a.x + nx * s) * 0.11) + Math.sin((a.z + s) * 0.17) + u * 1.6 < 0.35) continue
        const at = s + (u - 0.5) * 1.8, off = (v - 0.5) * 2.4
        const x = a.x + ((b.x - a.x) * at) / len + nx * off, z = a.z + ((b.z - a.z) * at) / len + nz * off
        if (Math.abs(x) > reachM || Math.abs(z) > reachM || blocked(x, z)) continue
        out.push({ x, z, r: 0.22 + 0.95 * w * w, turn: u * 6.283, sink: 0.35 + 0.25 * v })
        if (out.length >= cap) return out
      }
    }
  }
  return out
}

export function buildRiverStones(stones: readonly Stone[], groundAt: (x: number, z: number) => number | null): THREE.InstancedMesh | null {
  if (stones.length === 0) return null
  const geo = new THREE.IcosahedronGeometry(1, 1), pos = geo.getAttribute('position')
  // One lumpy stone, turned and squeezed into all of them. Same corner, same dent.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), d = 0.86 + 0.22 * Math.sin(x * 4.1 + z * 2.7) * Math.cos(y * 3.3 + x)
    pos.setXYZ(i, x * d, y * d * 0.68, z * d * 0.86)
  }
  geo.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({ color: '#7d7870', roughness: 0.95, flatShading: true, name: 'river-stones' }) // theme-allow-color: 3D scene material
  attachSnowCap(mat)
  const mesh = new THREE.InstancedMesh(geo, mat, stones.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
  let n = 0
  for (const s of stones) {
    const g = groundAt(s.x, s.z)
    if (g === null) continue
    q.setFromAxisAngle(up, s.turn)
    m.compose(new THREE.Vector3(s.x, g + s.r * (0.68 - s.sink), s.z), q, new THREE.Vector3(s.r * (1 + 0.4 * Math.sin(s.turn)), s.r, s.r))
    mesh.setMatrixAt(n, m)
    const k = 0.75 + 0.4 * ((s.turn * 3.7) % 1)
    mesh.setColorAt(n++, c.setRGB(k, k * 0.98, k * 0.95))
  }
  mesh.count = n
  mesh.name = 'ski-river-stones'
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

function noise(i: number): number {
  let h = Math.imul(i, 374761393)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
