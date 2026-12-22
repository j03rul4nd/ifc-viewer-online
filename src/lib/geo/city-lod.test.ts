import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCityLod, type CityLod, type CityLodGround } from './city-lod'
import type { CellRequest, CellResponse } from '../../workers/city-cells.worker'

// The worker is a stub that answers when told to, and the clock moves only when
// the ground is read: each building seated costs a fixed time.
let now = 0
const sent: CellRequest[] = []
let reply: ((r: CellResponse) => void) | null = null
class FakeWorker {
  onmessage: ((e: MessageEvent<CellResponse>) => void) | null = null
  constructor() { reply = (data) => this.onmessage?.({ data } as MessageEvent<CellResponse>) }
  postMessage(m: CellRequest) { sent.push(m) }
  terminate() {}
}

const BUILDINGS = 50
const ground: CityLodGround = { key: 'g', z: () => { now += 1; return 2 } }
const view = { focusNx: 0, focusNy: 0, distanceM: 400, metresPerUnit: 3e7 }
const anchor = { lat: 41.4, lon: 2.19 }

/** One triangle per building. */
function answer(id: number): CellResponse {
  const pos = new Float32Array(BUILDINGS * 9)
  const ranges = new Uint32Array(BUILDINGS * 2)
  for (let i = 0; i < BUILDINGS; i++) {
    pos.set([i, 0, 0, i, 1, 0, i, 0, 5], i * 9)
    ranges.set([i * 3, i * 3 + 3], i * 2)
  }
  return {
    type: 'cell', id, triangles: BUILDINGS, buildings: BUILDINGS, ranges, origin: { x: 0, y: 0 }, index: null,
    attributes: [{ name: 'position', array: pos, itemSize: 3, normalized: false }],
  } as unknown as CellResponse
}

describe('city-lod: cells arriving', () => {
  let city: CityLod
  const frame = (): void => { now += 16; city.update(view, ground, anchor) }
  beforeEach(() => {
    now = 1000
    sent.length = 0
    vi.stubGlobal('Worker', FakeWorker)
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    city = createCityLod()
    city.setSource('https://tiles.test/{z}/{x}/{y}.pbf')
    city.setBudget(1e7)
    frame()
  })
  afterEach(() => { city.dispose(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it('seats a cell over several frames, never in one block', () => {
    expect(sent.length).toBeGreaterThan(0)
    reply!(answer(sent[0].id))
    expect(city.stats().cells).toBe(0)
    let frames = 0
    while (city.stats().cells === 0 && frames < 200) {
      const before = now
      frame()
      frames++
      // The frame's own 16 ms, the budget, and at most one building over it.
      expect(now - before).toBeLessThan(16 + 6 + 5)
    }
    expect(frames).toBeGreaterThan(5)
    expect(city.stats()).toMatchObject({ cells: 1, buildings: BUILDINGS })
  })

  it('takes longer slices once the camera is at rest', () => {
    const framesToSeat = (still: boolean): number => {
      if (still) city.setTone('neutral') // starts the city over
      now += 200
      city.update(view, ground, anchor, still)
      reply!(answer(sent[sent.length - 1].id))
      let n = 0
      while (city.stats().cells === 0 && n < 200) { now += 16; city.update(view, ground, anchor, still); n++ }
      return n
    }
    const moving = framesToSeat(false)
    expect(framesToSeat(true)).toBeLessThan(moving * 0.6)
  })

  it('does not ask again for a cell that is being seated', () => {
    const id = sent[0].id
    const same = (m: CellRequest): boolean => m.x === sent[0].x && m.y === sent[0].y && m.lod === sent[0].lod
    reply!(answer(id))
    for (let i = 0; i < 20 && city.stats().cells === 0; i++) { now += 200; frame() }
    expect(sent.filter(same)).toHaveLength(1)
  })

  it('drops a half-seated cell when the city it was for has gone', () => {
    reply!(answer(sent[0].id))
    frame()
    city.setTone('neutral')
    for (let i = 0; i < 100; i++) frame()
    expect(city.stats().cells).toBe(0)
  })
})
