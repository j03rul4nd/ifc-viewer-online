import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { bufferBytes, cellsWanted, packObjectsSteps, packingWanted, unitsPerMetre } from './city-batches'
import { castFeatures, featureOfFace, featureTrianglesOf, pickMeshes } from './district-pick'
import { runSliced } from './render-scheduler'
import type { Ray6 } from './building-hulls'

const M = 1 / 40_000_000
const AT = { x: 0.0123, y: 0.2345 }

/** A district of boxes, 12 triangles each, one feature a box, z up, in map units. */
function district(across: number): THREE.Mesh {
  const box = new THREE.BoxGeometry(12, 12, 20).toNonIndexed(), p = box.getAttribute('position'), nn = box.getAttribute('normal')
  const pos: number[] = [], normal: number[] = [], color: number[] = [], ranges: Array<{ start: number; end: number; id: string }> = []
  for (let i = 0; i < across; i++) for (let j = 0; j < across; j++) {
    const start = pos.length / 3
    for (let v = 0; v < p.count; v++) {
      pos.push((p.getX(v) + (i - across / 2) * 24) * M, (p.getY(v) + (j - across / 2) * 24) * M, (p.getZ(v) + 10) * M)
      normal.push(nn.getX(v), nn.getY(v), nn.getZ(v))
      color.push(0.4, 0.5, 0.6)
    }
    ranges.push({ start, end: pos.length / 3, id: `way/${i}-${j}` })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(color), 3))
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true }))
  mesh.name = 'osm-buildings'
  mesh.position.set(AT.x, AT.y, 0)
  mesh.renderOrder = 7
  mesh.userData.pickRanges = ranges
  return mesh
}

function sceneOf(o: THREE.Object3D): THREE.Object3D {
  const root = new THREE.Object3D()
  root.scale.setScalar(1 / M)
  root.rotation.x = -Math.PI / 2
  root.position.set(-AT.x / M, 0, AT.y / M)
  root.add(o)
  root.updateMatrixWorld(true)
  return root
}

const rayIn = (origin: THREE.Vector3, direction: THREE.Vector3) => (o: THREE.Object3D): Ray6 => {
  const inv = new THREE.Matrix4().copy(o.matrixWorld).invert()
  const a = origin.clone().applyMatrix4(inv), b = origin.clone().add(direction).applyMatrix4(inv).sub(a)
  return { x: a.x, y: a.y, z: a.z, dx: b.x, dy: b.y, dz: b.z }
}

describe('city-batches', () => {
  it('puts cells in the place of a mesh: same picks, same shapes, far fewer bytes', async () => {
    const was = district(50), before = bufferBytes(was), objects: THREE.Object3D[] = [district(50)]
    const report = await runSliced(packObjectsSteps(objects, M, true))
    const now = objects[0]
    expect(report?.meshes).toBe(1)
    expect(now.name).toBe('osm-buildings')
    expect(now.children.length).toBeGreaterThan(4)
    expect(now.children.every((c) => c.renderOrder === 7 && c.name === 'osm-buildings')).toBe(true)
    // Plain boxes: 24 corners of 16 bytes and 36 short indices, for 36 corners of 36 bytes.
    expect(bufferBytes(now)).toBeLessThan(before * 0.4)
    sceneOf(was); sceneOf(now)
    expect(pickMeshes(now).length).toBe(now.children.length)
    for (const [x, z, id] of [[0, 0, 'way/25-25'], [-240, 120, 'way/15-20'], [480, -480, 'way/45-45']] as const) {
      const origin = new THREE.Vector3(x + 1.7, 300, z + 2.1), down = new THREE.Vector3(0, -1, 0)
      const a = castFeatures(was, rayIn(origin, down)), b = castFeatures(now, rayIn(origin, down))
      expect(a).toBeCloseTo(280, 1)
      expect(b).toBeCloseTo(a, 1)
      const hit = (o: THREE.Object3D): THREE.Intersection => new THREE.Raycaster(origin, down).intersectObject(o, true)[0]
      expect(featureOfFace(hit(was).object, hit(was).faceIndex)).toBe(id)
      expect(featureOfFace(hit(now).object, hit(now).faceIndex)).toBe(id)
      const p = featureTrianglesOf(was, id)!, q = featureTrianglesOf(now, id)!
      expect(q.length).toBe(p.length)
      expect(Math.max(...p.map((v, i) => Math.abs(v - q[i])))).toBeLessThan(0.02)
    }
    expect(featureTrianglesOf(now, 'way/none')).toBeNull()
    expect(castFeatures(null, rayIn(new THREE.Vector3(), new THREE.Vector3(0, 1, 0)))).toBe(Infinity)
  })

  it('in one piece unless asked: no more draws, every corner where it was', async () => {
    const was = district(50), objects: THREE.Object3D[] = [district(50)]
    await runSliced(packObjectsSteps(objects, M))
    expect(objects[0].children.length).toBe(1)
    const one = objects[0].children[0] as THREE.Mesh, a = one.geometry.getAttribute('position'), b = was.geometry.getAttribute('position')
    const index = one.geometry.index!
    expect(index.count).toBe(b.count)
    for (let i = 0; i < b.count; i += 97) {
      const k = index.getX(i)
      expect([a.getX(k), a.getY(k), a.getZ(k)]).toEqual([b.getX(i), b.getY(i), b.getZ(i)])
    }
    expect(bufferBytes(objects[0])).toBeLessThan(bufferBytes(was) * 0.6)
    expect(cellsWanted('?pack=cells')).toBe(true)
    expect(cellsWanted('')).toBe(false)
  })

  it('leaves alone what it does not know, what is stretched and what somebody holds', async () => {
    const stranger = district(20), stretched = district(20), held = district(20)
    stranger.name = 'osm-new-thing'
    stretched.scale.set(1, 2, 1)
    held.onBeforeRender = () => {}
    const objects: THREE.Object3D[] = [stranger, stretched, held]
    await runSliced(packObjectsSteps(objects, M, true))
    expect(objects).toEqual([stranger, stretched, held])
  })

  it('does as three.js with one material: the groups say nothing', async () => {
    const mesh = district(20), objects: THREE.Object3D[] = [mesh]
    mesh.geometry.addGroup(0, 36, 1)
    await runSliced(packObjectsSteps(objects, M, true))
    const cells = objects[0].children as THREE.Mesh[]
    expect(cells.every((c) => c.material === mesh.material)).toBe(true)
    expect(cells.reduce((n, c) => n + c.geometry.index!.count, 0)).toBe(mesh.geometry.getAttribute('position').count)
  })

  it('measures a metre through nested scales, and has a switch', () => {
    const outer = new THREE.Object3D(), inner = new THREE.Object3D()
    outer.scale.setScalar(M); outer.add(inner)
    expect(unitsPerMetre(inner, M)).toBeCloseTo(1)
    expect(packingWanted('?pack=0')).toBe(false)
    expect(packingWanted('')).toBe(true)
  })
})
