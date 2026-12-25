// ─── tree contact ─────────────────────────────────────────────────────────────
// The shade a crown keeps under itself whatever the sun does. The sun's shadow
// falls to one side and leaves the foot of the tree bare: a row of trees looked
// set down on the pavement, like the blocks did before building-contact.ts. One
// flat instanced quad per tree and a single draw for all of them.
//
// Read off the instances the tree layer already placed, so it cannot disagree
// with them about where a tree stands.

import * as THREE from 'three'
import { contactShadowGeometry, contactShadowMaterial } from './leaf-cards'

/** Share of the crown's radius that is dark. */
const REACH = 0.95

export function buildTreeContact(trees: THREE.Object3D, liftZ: number): THREE.InstancedMesh | null {
  const meshes = trees.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh)
  const named = new Map(meshes.map((m) => [m.name, m]))
  const at: THREE.Matrix4[] = []
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3()
  const flat = new THREE.Quaternion()
  for (const crown of meshes) {
    if (!crown.name.startsWith('osm-trees-') || crown.name.endsWith('-contact')) continue
    // Leaf-card trees bring their own.
    if (named.has(`${crown.name}-contact`)) continue
    const trunk = named.get(crown.name.replace('osm-trees-', 'osm-trunks-'))
    for (let i = 0; i < crown.count; i++) {
      crown.getMatrixAt(i, m)
      m.decompose(pos, quat, scale)
      const r = scale.x * REACH
      // A crown hangs in the air; its trunk (or an authored tree) starts at the ground.
      if (trunk) { trunk.getMatrixAt(i, m); pos.setFromMatrixPosition(m) }
      pos.z += liftZ
      at.push(new THREE.Matrix4().compose(pos, flat, scale.set(r, r, 1)))
    }
  }
  if (at.length === 0) return null
  const disc = new THREE.InstancedMesh(contactShadowGeometry(), contactShadowMaterial(), at.length)
  at.forEach((matrix, i) => disc.setMatrixAt(i, matrix))
  disc.name = 'tree-contact'
  // Over the streets (4), like the shade at the foot of the walls.
  disc.renderOrder = 4.6
  disc.userData.noShadow = true
  return disc
}
