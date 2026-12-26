// ─── infra-kit ────────────────────────────────────────────────────────────────
// What the infrastructure builders share: copies of a shape set in the scene, and the
// materials they are made of. Shapes come from ShapeBuilder: metres, +Z up, coloured per
// vertex.

import * as THREE from 'three'

export interface Placed { x: number; y: number; z: number; yaw?: number; sx?: number; sy?: number; sz?: number; id?: string; tone?: readonly [number, number, number] }

/** Copies of one shape, or null for none. The name decides who looks after them (city-levels). */
export function copies(name: string, shape: THREE.BufferGeometry, at: ReadonlyArray<Placed>, material: THREE.Material): THREE.InstancedMesh | null {
  if (at.length === 0) { shape.dispose(); return null }
  const mesh = new THREE.InstancedMesh(shape, material, at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  mesh.name = `osm-furniture-${name}`
  at.forEach((p, i) => {
    const sx = p.sx ?? 1
    mesh.setMatrixAt(i, m.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw ?? 0), s.set(sx, p.sy ?? sx, p.sz ?? sx)))
    if (p.tone) mesh.setColorAt(i, c.setRGB(...(p.tone as [number, number, number])))
  })
  if (at.some((p) => p.id)) mesh.userData.infraIds = at.map((p) => p.id ?? null)
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  return mesh
}

export const metalPaint = (name: string, roughness = 0.55, metalness = 0.15): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide, name })

/** Smooth round bodies: normals shared between the faces round a vertex, kept hard past `degrees`. */
export function smoothRound(g: THREE.BufferGeometry, degrees = 40): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal') as THREE.BufferAttribute, near = new Map<string, number[]>(), limit = Math.cos((degrees * Math.PI) / 180)
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, l = near.get(k)
    if (l) l.push(i); else near.set(k, [i])
  }
  const own = Float32Array.from(n.array as Float32Array)
  for (const l of near.values()) for (const i of l) {
    let x = 0, y = 0, z = 0
    for (const j of l) if (own[i * 3] * own[j * 3] + own[i * 3 + 1] * own[j * 3 + 1] + own[i * 3 + 2] * own[j * 3 + 2] > limit) { x += own[j * 3]; y += own[j * 3 + 1]; z += own[j * 3 + 2] }
    const d = Math.hypot(x, y, z) || 1
    n.setXYZ(i, x / d, y / d, z / d)
  }
  return g
}
