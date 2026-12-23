import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCityLod, type CityLod, type CityLodGround } from './city-lod'
import type { GroundSamples } from './ground-samples'
import type { CellGround, CellRequest, CellResponse } from '../../workers/city-cells.worker'

// The worker is a stub that answers when told to; the clock moves by hand.
let now = 0
const sent: CellRequest[] = []
const grounds: CellGround[] = []
let reply: ((r: CellResponse) => void) | null = null
class FakeWorker {
  onmessage: ((e: MessageEvent<CellResponse>) => void) | null = null
  constructor() { reply = (data) => this.onmessage?.({ data } as MessageEvent<CellResponse>) }
  postMessage(m: CellRequest | CellGround) { if (m.type === 'ground') grounds.push(m); else sent.push(m) }
  terminate() {}
}

const relief = { version: 1 } as unknown as GroundSamples
const ground: CityLodGround = { key: 'g', samples: () => relief }
const view = { focusNx: 0, focusNy: 0, distanceM: 400, metresPerUnit: 3e7 }
const anchor = { lat: 41.4, lon: 2.19 }

/** One building of one triangle, a box of side 2 around the cell's origin. */
function answer(id: number): CellResponse {
  return {
    type: 'cell', id, triangles: 1, buildings: 1, index: null, quarters: null,
    attributes: [{ name: 'position', array: new Int16Array(9), itemSize: 3, normalized: true }],
    place: {
      origin: { x: 0, y: 0 }, centre: [0, 0, 0], scale: 1, sphere: [0, 0, 0, 2],
      hulls: new Float32Array([-1, 1, -1, 1, 0, 5, -2, 2, -2, 2]),
    },
  }
}

describe('city-lod: cells arriving', () => {
  let city: CityLod
  const frame = (ms = 16): void => { now += ms; city.update(view, ground, anchor) }
  /** Answers everything asked until nothing more is. */
  const settle = (): void => {
    let done = 0
    for (let quiet = 0; quiet < 3;) {
      if (done < sent.length) { reply!(answer(sent[done++].id)); quiet = 0 } else quiet++
      frame(200)
    }
  }
  const at = (m: CellRequest): string => `${m.tile ? 't/' : ''}${m.x}/${m.y}`
  beforeEach(() => {
    now = 1000
    sent.length = 0
    grounds.length = 0
    vi.stubGlobal('Worker', FakeWorker)
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    city = createCityLod()
    city.setSource('https://tiles.test/{z}/{x}/{y}.pbf')
    city.setBudget(1e7)
    frame()
  })
  afterEach(() => { city.dispose(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('puts one cell up per frame, however many came together', () => {
    expect(sent.length).toBeGreaterThan(1)
    for (const m of sent.slice(0, 2)) reply!(answer(m.id))
    expect(city.stats().cells).toBe(0)
    frame()
    expect(city.stats().cells).toBe(1)
    frame()
    expect(city.stats().cells).toBe(2)
  })

  it('tells the worker the ground once, and again when its heights change', () => {
    settle()
    expect(grounds.map((g) => g.samples)).toEqual([relief])
    const carved = { version: 2 } as unknown as GroundSamples
    now += 200
    // Half a kilometre on, so that there is something new to ask for.
    city.update({ ...view, focusNx: 5e-5 }, { key: 'g', samples: () => carved }, anchor)
    expect(grounds.map((g) => g.samples)).toEqual([relief, carved])
  })

  it('a new district box keeps the city up and rebuilds only the cells it touches', () => {
    settle()
    const { cells } = city.stats()
    const asked = sent.length
    expect(cells).toBeGreaterThan(10)
    // A box well inside one cell, at its north-east corner.
    city.setExclude({ minNx: 2e-6, maxNx: 4e-6, minNy: 2e-6, maxNy: 4e-6 })
    frame()
    expect(city.stats().cells).toBe(cells)
    settle()
    const again = sent.slice(asked)
    expect(again.length).toBeGreaterThan(0)
    expect(again.length).toBeLessThan(6)
    expect(new Set(again.map(at)).size).toBe(again.length)
    expect(city.stats().cells).toBe(cells)
  })

  it('finds a building along a ray, and not beside it', () => {
    reply!(answer(sent[0].id))
    frame()
    const down = { z: 10, dx: 0, dy: 0, dz: -1 }
    expect(city.cast({ ...down, x: 0.5, y: 0 })).toBeCloseTo(5)
    expect(city.cast({ ...down, x: 3, y: 0 })).toBe(Infinity)
  })

  it('drops a cell when the city it was for has gone', () => {
    reply!(answer(sent[0].id))
    city.setTone('neutral')
    for (let i = 0; i < 100; i++) frame()
    expect(city.stats().cells).toBe(0)
  })
})
