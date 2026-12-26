import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { createTileRanges } from './tile-ranges'

const red = new THREE.MeshLambertMaterial(), blue = new THREE.MeshLambertMaterial()
const SOURCE = Array.from({ length: 30 }, (_, i) => i)

function tile(materials: THREE.Material[] = [red]): THREE.Mesh {
  const g = new THREE.BufferGeometry()
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(SOURCE), 1))
  g.index!.onUpload(function (this: { array?: unknown }) { delete this.array } as never)
  return new THREE.Mesh(g, materials)
}
/** What the engine does on every change: clear and list again, from its own index. */
const show = (t: THREE.Mesh, ...groups: [number, number, number][]): void => {
  t.geometry.clearGroups()
  for (const [s, c, m] of groups) t.geometry.addGroup(s, c, m)
}
const drawn = (t: THREE.Mesh): Record<number, number[]> => {
  const out: Record<number, number[]> = {}
  for (const { start, count, materialIndex } of t.geometry.groups) {
    (out[materialIndex!] ??= []).push(...Array.from(t.geometry.index!.array).slice(start, start + Math.min(count, 1e9)))
  }
  return out
}

describe('tile ranges', () => {
  it('draws many ranges as one, with the same triangles in the same order', () => {
    const t = tile(), r = createTileRanges({ maxKeptBytes: 1e6 })
    show(t, [3, 3, 0], [12, 6, 0], [27, Infinity, 0])
    r.sync(t)
    expect(t.geometry.groups).toHaveLength(1)
    expect(drawn(t)).toEqual({ 0: [3, 4, 5, 12, 13, 14, 15, 16, 17, 27, 28, 29] })
  })

  it('goes back to the engine index each time, never to the joined one', () => {
    const t = tile(), r = createTileRanges({ maxKeptBytes: 1e6 })
    show(t, [3, 3, 0], [12, 3, 0]); r.sync(t)
    show(t, [0, 3, 0], [6, 3, 0], [24, 6, 0]); r.sync(t)
    expect(drawn(t)).toEqual({ 0: [0, 1, 2, 6, 7, 8, 24, 25, 26, 27, 28, 29] })
    show(t, [0, Infinity, 0]); r.sync(t)
    expect(drawn(t)).toEqual({ 0: SOURCE })
    show(t); r.sync(t)
    expect(t.geometry.groups).toHaveLength(0)
  })

  it('keeps one order per colour', () => {
    const t = tile([red, blue, blue]), r = createTileRanges({ maxKeptBytes: 1e6 })
    show(t, [0, 3, 0], [9, 3, 0], [3, 3, 1], [15, 3, 2], [21, 3, 1])
    r.sync(t)
    expect(drawn(t)).toEqual({ 0: [0, 1, 2, 9, 10, 11], 1: [3, 4, 5, 15, 16, 17, 21, 22, 23] })
  })

  it('does not send the index again when nothing changed, and leaves overlaps as they are', () => {
    const t = tile([red, blue]), r = createTileRanges({ maxKeptBytes: 1e6 })
    show(t, [0, 3, 0], [9, 3, 0]); r.sync(t)
    const version = t.geometry.index!.version
    show(t, [0, 3, 0], [9, 3, 0]); r.sync(t)
    expect(t.geometry.index!.version).toBe(version)
    expect(drawn(t)).toEqual({ 0: [0, 1, 2, 9, 10, 11] })
    show(t, [0, 15, 0], [15, 15, 0], [0, 6, 1]); r.sync(t)
    expect(drawn(t)).toEqual({ 0: SOURCE, 1: [0, 1, 2, 3, 4, 5] })
  })

  it('skips line tiles with nothing to show, and draws them again when they have', () => {
    const g = new THREE.BufferGeometry() as THREE.BufferGeometry & { isLODGeometry?: boolean }
    g.isLODGeometry = true
    const filter = new Uint8Array(2)
    g.setAttribute('itemFilter', new THREE.InstancedBufferAttribute(filter, 1))
    const t = new THREE.Mesh(g, [red] as THREE.Material[]), r = createTileRanges({ maxKeptBytes: 1e6 })
    r.sync(t); r.sync(t)
    expect(t.layers.mask).toBe(0)
    filter[1] = 1
    r.sync(t)
    expect(t.layers.mask).toBe(1)
  })

  it('leaves tiles alone past its memory', () => {
    const t = tile(), r = createTileRanges({ maxKeptBytes: 100 })
    show(t, [3, 3, 0], [12, 6, 0])
    r.sync(t)
    expect(r.stats().tiles).toBe(0)
    expect(t.geometry.groups).toHaveLength(2)
  })

  it('draws a selection of many elements as the engine would without it (?tiles=0)', () => {
    const base = new THREE.MeshLambertMaterial(), lit = new THREE.MeshLambertMaterial(), other = new THREE.MeshLambertMaterial()
    // What the engine leaves after each change: [materials, groups], ten elements of one triangle.
    const el = (i: number, m: number): [number, number, number] => [i * 3, 3, m]
    const all: [number, number, number] = [0, Infinity, 0]
    const steps: [THREE.Material[], [number, number, number][]][] = [
      [[base], [all]],
      [[base, lit], [el(1, 1), el(4, 1), el(7, 1), el(0, 0), [6, 6, 0], [15, 6, 0], [24, 6, 0]]],   // three selected
      [[base, lit, other], [el(1, 1), el(4, 2), el(7, 1), el(0, 0), [6, 6, 0], [15, 6, 0], [24, 6, 0]]], // one recoloured, same ranges
      [[base, lit], [[0, Infinity, 1]]],                                                              // everything
      [[base], [all]],                                                                                // cleared
    ]
    const triangles = (t: THREE.Mesh): Map<THREE.Material, string[]> => {
      const out = new Map<THREE.Material, string[]>()
      for (const [m, idx] of Object.entries(drawn(t))) {
        const mat = (t.material as THREE.Material[])[Number(m)]
        const list = out.get(mat) ?? []
        for (let i = 0; i < idx.length; i += 3) list.push(idx.slice(i, i + 3).join())
        out.set(mat, list.sort())
      }
      return out
    }
    const on = tile(), off = tile(), r = createTileRanges({ maxKeptBytes: 1e6 })
    for (const [materials, groups] of steps) {
      for (const t of [on, off]) { t.material = materials; show(t, ...groups) }
      r.sync(on)
      expect(triangles(on)).toEqual(triangles(off))
      expect(on.geometry.groups.length).toBeLessThanOrEqual(materials.length)
    }
  })
})
