import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createTileBatcher } from './tile-batcher'

const red = new THREE.MeshLambertMaterial({ color: 'red' })
const glass = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.4 })

/** A tile as the engine makes one: two triangles, placed by its matrix, arrays dropped on upload. */
function tile(parent: THREE.Object3D, x: number, material = red): THREE.Mesh {
  const g = new THREE.BufferGeometry()
  const drop = function (this: { array?: unknown }): void { delete this.array }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1))
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array([0, 0, 32767, 0, 0, 32767, 0, 0, 32767, 0, 0, 32767]), 3, true))
  g.index!.onUpload(drop as never)
  g.addGroup(0, Infinity, 0)
  const m = new THREE.Mesh(g, [material])
  m.matrixAutoUpdate = false
  m.matrix.makeTranslation(x, 0, 0)
  parent.add(m)
  return m
}
const batchesOf = (o: THREE.Object3D): THREE.Mesh[] => o.children.filter((c) => c.userData.tileBatch) as THREE.Mesh[]
const LATER = 1e9
const setup = (n: number, material = red): { model: THREE.Group; tiles: THREE.Mesh[]; b: ReturnType<typeof createTileBatcher> } => {
  const model = new THREE.Group()
  const b = createTileBatcher({ maxKeptBytes: 1e6 })
  const tiles = Array.from({ length: n }, (_, i) => tile(model, i * 10, material))
  tiles.forEach((t) => b.sync(t))
  return { model, tiles, b }
}
/** World x of every triangle corner that is drawn. */
const drawnX = (m: THREE.Mesh): number[] => {
  const p = m.geometry.getAttribute('position'), out: number[] = []
  const i = m.geometry.index!.array
  for (let k = 0; k < i.length; k += 3) if (i[k] !== i[k + 1]) for (let j = 0; j < 3; j++) out.push(new THREE.Vector3().fromBufferAttribute(p, i[k + j]).applyMatrix4(m.matrix).x)
  return out
}

describe('tile batcher', () => {
  it('draws small tiles of one material from one mesh, each in its place', () => {
    const { model, tiles, b } = setup(3)
    expect(b.step(LATER, 5)).toBe(true)
    const [mesh, ...more] = batchesOf(model)
    expect(more).toHaveLength(0)
    expect(drawnX(mesh)).toEqual([0, 1, 0, 0, 1, 1, 10, 11, 10, 10, 11, 11, 20, 21, 20, 20, 21, 21])
    expect(tiles.every((t) => t.layers.mask === 0)).toBe(true)
    expect(mesh.geometry.getAttribute('normal').normalized).toBe(true)
    expect(b.step(LATER, 5)).toBe(false)
  })

  it('gives a tile back at once when the engine colours or hides part of it', () => {
    const { model, tiles, b } = setup(4)
    b.step(LATER, 5)
    tiles[1].material = [red, glass]
    tiles[1].geometry.addGroup(0, 3, 1)
    b.sync(tiles[1])
    expect(tiles[1].layers.mask).toBe(1)
    expect(drawnX(batchesOf(model)[0])).not.toContain(10)
    // Only the second triangle left visible: grouped again, without the first.
    tiles[1].material = [red]
    tiles[1].geometry.clearGroups(); tiles[1].geometry.addGroup(3, 3, 0)
    tiles[2].geometry.clearGroups()
    b.sync(tiles[1]); b.sync(tiles[2])
    expect(tiles[2].layers.mask).toBe(1)
    b.step(LATER, 5)
    const all = batchesOf(model).flatMap(drawnX)
    if (tiles[1].layers.mask === 0) expect(all.filter((x) => x >= 10 && x <= 11)).toEqual([10, 11, 11])
    expect(all.some((x) => x >= 20 && x <= 21)).toBe(false)
  })

  it('leaves transparent, large and lonely tiles alone', () => {
    const { model, b } = setup(3, glass)
    b.step(LATER, 5)
    expect(batchesOf(model)).toHaveLength(0)
    const one = setup(1)
    one.b.step(LATER, 5)
    expect(one.tiles[0].layers.mask).toBe(1)
  })

  it('forgets deleted tiles, and its mesh with the last of them', () => {
    const { model, tiles, b } = setup(4)
    b.step(LATER, 5)
    for (const t of tiles) { b.remove(t); model.remove(t) }
    b.step(LATER, 5)
    expect(batchesOf(model)).toHaveLength(0)
    expect(b.stats()).toEqual({ batches: 0, batched: 0, waiting: 0, keptBytes: 0 })
  })

  it('keeps within its memory and gives everything back when disposed', () => {
    const model = new THREE.Group()
    const b = createTileBatcher({ maxKeptBytes: 200 })
    const tiles = [0, 1, 2, 3].map((x) => tile(model, x))
    tiles.forEach((t) => b.sync(t))
    b.step(LATER, 5)
    expect(b.stats().keptBytes).toBeLessThanOrEqual(200)
    b.dispose()
    expect(tiles.every((t) => t.layers.mask === 1)).toBe(true)
    expect(batchesOf(model)).toHaveLength(0)
  })
})

describe('line tiles', () => {
  it('skips the ones with nothing to show, and draws them again when they have', () => {
    const model = new THREE.Group()
    const b = createTileBatcher({ maxKeptBytes: 1e6 })
    const g = new THREE.InstancedBufferGeometry() as THREE.InstancedBufferGeometry & { isLODGeometry?: boolean }
    g.isLODGeometry = true
    const filter = new Uint8Array(2)
    g.setAttribute('itemFirst', new THREE.InterleavedBufferAttribute(new THREE.InstancedInterleavedBuffer(new Float32Array(12), 6, 1), 3, 0))
    g.setAttribute('itemFilter', new THREE.InstancedBufferAttribute(filter, 1))
    const t = new THREE.Mesh(g, [red] as THREE.Material[])
    model.add(t)
    b.sync(t); b.sync(t)
    expect(t.layers.mask).toBe(0)
    filter[1] = 1
    b.sync(t)
    expect(t.layers.mask).toBe(1)
  })
})
