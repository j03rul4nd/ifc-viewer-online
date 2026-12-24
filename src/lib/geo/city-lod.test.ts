import * as THREE from 'three'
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

/** The same with a street: two triangles on the ground and one standing. */
function withStreets(id: number): CellResponse {
  const a = answer(id) as Extract<CellResponse, { type: 'cell' }>
  return {
    ...a, triangles: 4,
    streets: {
      attributes: [{ name: 'position', array: new Int16Array(27), itemSize: 3, normalized: true }],
      index: Uint16Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 1, 2]), flat: 6, over: 9, at: [0, 0, 0], scale: 1, sphere: [0, 0, 0, 2], triangles: 3,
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

  it('held, a new box changes nothing on screen until release puts everything up at once', () => {
    settle()
    const before = [...city.group.children]
    const { cells } = city.stats()
    const asked = sent.length
    city.hold()
    city.setExclude({ minNx: -2e-5, maxNx: 2e-5, minNy: -2e-5, maxNy: 2e-5 })
    settle()
    const again = sent.slice(asked)
    expect(again.length).toBeGreaterThan(1)
    // Asked for once each, however long they wait.
    expect(new Set(again.map(at)).size).toBe(again.length)
    expect([...city.group.children]).toEqual(before)
    city.release()
    expect(city.stats().cells).toBe(cells)
    expect(city.group.children.filter((c) => !before.includes(c)).length).toBe(again.length)
    frame(200)
    expect(sent.length).toBe(asked + again.length)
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

  const streets = (): THREE.Mesh[] => city.group.getObjectByName('city-streets')!.children as THREE.Mesh[]
  const showStreets = (detail: 'full' | 'majors' | 'none', visible = true): void => city.setStreets({ detail, lit: false, visible })

  it('asks for whole streets near and for the major ones far, and nothing when they are off', () => {
    showStreets('full')
    sent.length = 0
    settle()
    expect(sent.some((m) => m.lod === 'mid')).toBe(true)
    expect(sent.some((m) => m.lod === 'far')).toBe(true)
    for (const m of sent) expect(m.streets).toBe(m.lod === 'far' ? 'majors' : 'full')
    showStreets('majors')
    sent.length = 0
    settle()
    for (const m of sent) expect(m.streets).toBe('majors')
  })

  it('a street appears with its cell, fades with it, and leaves with it', () => {
    showStreets('full')
    sent.length = 0
    frame(200)
    reply!(withStreets(sent[0].id))
    frame()
    const [street] = streets()
    expect(street.geometry.groups.map((g) => [g.start, g.count])).toEqual([[0, 6], [6, 3]])
    expect(city.stats().streetTriangles).toBe(3)
    // What goes over the district's pavement is a mesh of its own, in the same buffers.
    const [top] = street.children as THREE.Mesh[]
    expect(top.geometry.groups.map((g) => [g.start, g.count])).toEqual([[9, 3]])
    expect(top.geometry.index).toBe(street.geometry.index)
    expect(top.renderOrder).toBeGreaterThan(4)
    expect(top.material).toBe(street.material)
    const [flat, solid] = street.material as THREE.Material[]
    expect(flat.opacity).toBeLessThan(0.5)
    for (let i = 0; i < 60; i++) frame()
    const [flatEnd, solidEnd] = street.material as THREE.Material[]
    expect(flatEnd.opacity).toBe(1)
    // The ground part never writes depth; what stands does, and is opaque at the end.
    expect([flat, solid, flatEnd, solidEnd].map((m) => m.depthWrite)).toEqual([false, true, false, true])
    expect(solidEnd.transparent).toBe(false)
    expect(top.material).toBe(street.material)
    const gone = vi.spyOn(street.geometry, 'dispose'), topGone = vi.spyOn(top.geometry, 'dispose')
    showStreets('none')
    expect(streets()).toHaveLength(0)
    expect(gone).toHaveBeenCalled()
    expect(topGone).toHaveBeenCalled()
  })

  it('hiding the roads hides the streets and asks for nothing', () => {
    showStreets('full')
    settle()
    const asked = sent.length
    showStreets('full', false)
    settle()
    expect(sent.length).toBe(asked)
    expect(city.group.getObjectByName('city-streets')!.visible).toBe(false)
  })

  it('a district way past its box rebuilds the cells it reaches, and tells only those', () => {
    showStreets('full')
    settle()
    const { cells } = city.stats(), asked = sent.length
    const way = { kind: 'carriageway' as const, pts: [2e-6, 2e-6, 4e-6, 4e-6], halfM: 5, aboveM: [0, 6] as [number, number] }
    city.setOwnedStreets([way])
    settle()
    const again = sent.slice(asked)
    expect(again.length).toBeGreaterThan(0)
    expect(again.length).toBeLessThan(6)
    for (const m of again) expect(m.owned).toEqual([way])
    expect(city.stats().cells).toBe(cells)
  })
})
