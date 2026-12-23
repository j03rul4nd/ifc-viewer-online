import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createTileLiftQueue } from './tile-lift-queue'

const tile = (x: number) => { const m = new THREE.Mesh(); m.position.set(x, 0, 0); return m }

describe('lifting tiles a few per frame', () => {
  const setup = () => {
    let t = 0
    const done: THREE.Object3D[] = []
    const q = createTileLiftQueue((s) => { done.push(s); t += 3 }, () => t)
    const tiles = [30, 10, 20].map(tile)
    tiles.forEach((s) => { q.add(s); q.add(s) })
    return { q, done, tiles }
  }

  it('takes the nearest first, stops at its budget, and finishes', () => {
    const { q, done, tiles: [far, near, middle] } = setup()
    expect(q.run(5, 0, 0)).toBe(true)
    expect(done).toEqual([near, middle])
    expect(q.run(5, 0, 0)).toBe(true)
    expect(done).toEqual([near, middle, far])
    expect(q.run(5, 0, 0)).toBe(false)
  })

  it('leaves a tile that was unloaded, and everything once cleared', () => {
    const { q, done, tiles } = setup()
    q.drop(tiles[1])
    q.run(1, 0, 0)
    expect(done).toEqual([tiles[2]])
    q.clear()
    expect(q.run(1, 0, 0)).toBe(false)
    expect(done).toHaveLength(1)
  })
})
