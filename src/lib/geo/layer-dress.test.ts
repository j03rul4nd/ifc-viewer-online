import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { attachSnowCap, attachTroddenSnow } from '../ski/ski-ground-shader'
import { dressLayer } from './layer-dress'

const onEach = (attach: (m: THREE.Material) => void) => (o: THREE.Object3D): void => {
  o.traverse((c) => { const m = (c as THREE.Mesh).material as THREE.Material | undefined; if (m) attach(m) })
}
const winter = { snowOn: onEach(attachSnowCap), treadSnow: onEach(attachTroddenSnow) }

function layer(material: THREE.Material): { object: THREE.Object3D; program: () => string } {
  const object = new THREE.Group().add(new THREE.Mesh(new THREE.BufferGeometry(), material))
  // What decides whether three draws with the program it has or compiles another.
  return { object, program: () => `${material.version}|${material.customProgramCacheKey()}` }
}

describe('dressing a layer before it is compiled ahead', () => {
  it.each([
    ['building', new THREE.MeshStandardMaterial()],
    ['tree', new THREE.MeshLambertMaterial()],
    ['road', new THREE.MeshStandardMaterial({ vertexColors: true })],
    ['bridge', new THREE.MeshBasicMaterial({ vertexColors: true })],
  ])('%s: patched once, and the same program when it is mounted', (kind, material) => {
    const { object, program } = layer(material)
    const bare = program()
    dressLayer(kind, object, winter)
    const compiled = program()
    expect(compiled).not.toBe(bare)
    dressLayer(kind, object, winter)
    expect(program()).toBe(compiled)
  })

  it.each(['rail', 'water'])('%s keeps its own program', (kind) => {
    const { object, program } = layer(new THREE.MeshStandardMaterial({ vertexColors: true }))
    const bare = program()
    dressLayer(kind, object, winter)
    expect(program()).toBe(bare)
  })
})
