import { describe, expect, it } from 'vitest'
import { buildPisteField, insidePisteM, pistePoles, roundLine, type FieldPiste } from './piste-field'
import { netRuns } from './piste-furniture'
import { illustrativeSnowLineM, skiReliefSteps } from './ski-relief'
import { sampleLoop } from './ski-lift-motion'
import { liftLoop, sagPoint, solveCable } from './ski-lifts3d'
import { liftSpec } from './lift-types'

const box = { minX: -200, minZ: -200, maxX: 200, maxZ: 200 }
const run = (pts: Array<[number, number]>, widthM: number, cls: number): FieldPiste => ({ pts: pts.map(([x, z]) => ({ x, z })), area: false, widthM, cls })

describe('pistes as one surface', () => {
  const across = run([[-150, 0], [150, 0]], 30, 1), down = run([[0, 0], [0, 150]], 20, 2)

  it('is as wide as asked, and nothing beyond', () => {
    const f = buildPisteField([across], box, 512)
    expect(insidePisteM(f, 20, 0)).toBeGreaterThan(12)
    expect(insidePisteM(f, 20, 13)).toBeGreaterThan(0)
    expect(insidePisteM(f, 20, 17)).toBeLessThan(0)
    expect(insidePisteM(f, 20, 120)).toBeLessThan(-10)
  })

  it('has no edge inside a junction', () => {
    const f = buildPisteField([across, down], box, 512)
    // The mouth of one run in the other: both edges have gone.
    for (let x = -9; x <= 9; x += 3) expect(insidePisteM(f, x, 14.5)).toBeGreaterThan(0)
  })

  it('has no edge where two mapped areas share a border', () => {
    const half = (x0: number, x1: number): FieldPiste => ({ pts: [{ x: x0, z: -40 }, { x: x1, z: -40 }, { x: x1, z: 40 }, { x: x0, z: 40 }, { x: x0, z: -40 }], area: true, widthM: 0, cls: 1 })
    const f = buildPisteField([half(-60, 0), half(0, 60)], box, 512)
    for (let z = -25; z <= 25; z += 5) expect(insidePisteM(f, 0, z)).toBeGreaterThan(8)
    // And the real edges stay where they were.
    expect(Math.abs(insidePisteM(f, 60, 0))).toBeLessThan(0.8)
  })

  it('keeps a hole in an area open', () => {
    const ring = (h: number) => [{ x: -h, z: -h }, { x: h, z: -h }, { x: h, z: h }, { x: -h, z: h }, { x: -h, z: -h }]
    const f = buildPisteField([{ pts: ring(100), area: true, holes: [ring(20)], widthM: 0, cls: 1 }], box, 512)
    expect(insidePisteM(f, 60, 0)).toBeGreaterThan(5)
    expect(insidePisteM(f, 0, 0)).toBeLessThan(-5)
  })

  it('puts poles on the edges, both sides, and none in a junction', () => {
    const f = buildPisteField([across, down], box, 512)
    const poles = pistePoles(f, [across, down], 20, 500, { x: 0, z: 0 })
    expect(new Set(poles.map((p) => p.side)).size).toBe(2)
    for (const p of poles) {
      expect(insidePisteM(f, p.x, p.z)).toBeLessThan(0)
      expect(insidePisteM(f, p.x, p.z)).toBeGreaterThan(-3.5)
    }
    expect(pistePoles(f, [across, down], 20, 7, { x: 0, z: 0 }).length).toBe(7)
  })

  it('nets the outside of a sharp bend only', () => {
    const bend = { ...run([[-120, 0], [0, 0], [0, 120]], 20, 1) }
    bend.pts = roundLine(bend.pts)
    const f = buildPisteField([bend], box, 512)
    const nets = netRuns(f, [bend], () => true)
    expect(nets.length).toBe(1)
    // Outside of a turn from east to south is north-east.
    const m = nets[0].pts[3]
    expect(m.x).toBeGreaterThan(0)
    expect(netRuns(f, [bend], () => false)).toEqual([])
    expect(netRuns(buildPisteField([across], box, 512), [across], () => true)).toEqual([])
  })
})

describe('relief picture', () => {
  it('points uphill faces the right way and marks woods', () => {
    const steps = skiReliefSteps({
      box, cellM: 20, groundAt: (x) => x * 0.5, woods: [[{ x: 50, z: 50 }, { x: 150, z: 50 }, { x: 150, z: 150 }, { x: 50, z: 150 }]],
    }) as Generator<unknown, ReturnType<typeof Object>>
    let r = steps.next(); while (!r.done) r = steps.next()
    const { w, data } = r.value as { w: number; data: Uint8Array }
    const at = (x: number, z: number): number => (Math.floor((z + 200) / 20) * w + Math.floor((x + 200) / 20)) * 4
    expect(data[at(0, 0)]).toBeLessThan(100) // ground rises east: its face looks west
    expect(data[at(0, 0) + 1]).toBeCloseTo(128, -1)
    expect(data[at(100, 100) + 2]).toBe(255)
    expect(data[at(-100, 100) + 2]).toBe(0)
  })

  it('starts the snow under the resort', () => {
    expect(illustrativeSnowLineM([1500, 1800, 2400])).toBeLessThan(1500)
  })
})

describe('lifts that work their line', () => {
  const chair = liftSpec({ kind: 'chair_lift', occupancy: 4, detachable: true })
  // A hump in the middle that a straight cable would go through.
  const ground = (x: number): number => 40 * Math.exp(-(((x - 300) / 60) ** 2))
  const proj = { project: (lon: number, lat: number) => ({ x: lon, z: lat }), groundAt: (x: number) => ground(x) }
  const tops = [0, 150, 300, 450, 600].map((x) => ({
    x, z: 0, base: ground(x), y: ground(x) + (x === 0 || x === 600 ? chair.stationM : 10), station: x === 0 || x === 600,
  }))

  it('lifts the cable clear of the ground, sag included, and hangs it from no pylon', () => {
    const sup = solveCable(tops, chair, proj)
    for (let i = 1; i < sup.length; i++) for (let k = 1; k < 10; k++) {
      const p = sagPoint(sup[i - 1], sup[i], k / 10)
      expect(p.y - ground(p.x)).toBeGreaterThan(2)
    }
    expect(sup[0].y).toBe(tops[0].y)
    for (const s of sup) expect(s.y - s.base).toBeLessThanOrEqual(33)
  })

  it('runs up one cable and down the other in one closed loop', () => {
    const loop = liftLoop(solveCable(tops, chair, proj), chair.trackM)
    const { xyz, lengthM } = sampleLoop(loop, 64)
    expect(lengthM).toBeGreaterThan(1200)
    expect(lengthM).toBeLessThan(1500)
    let biggest = 0
    for (let i = 0; i < 64; i++) {
      const j = (i + 1) % 64
      biggest = Math.max(biggest, Math.hypot(xyz[i * 3] - xyz[j * 3], xyz[i * 3 + 1] - xyz[j * 3 + 1], xyz[i * 3 + 2] - xyz[j * 3 + 2]))
    }
    expect(biggest).toBeLessThan((lengthM / 64) * 1.05)
    // Round the far wheel, beyond the last support.
    expect(Math.max(...loop.map((p) => p.x))).toBeGreaterThan(601)
  })
})

describe('a run that leaves its own outline', () => {
  it('has one edge, not a second one along the outline it crosses', () => {
    // An outline 16 m wide whose run, 30 m wide, is mapped along one of its sides.
    const field = buildPisteField([
      { pts: [{ x: -100, z: -8 }, { x: 100, z: -8 }, { x: 100, z: 8 }, { x: -100, z: 8 }], area: true, widthM: 0, cls: 1 },
      { pts: [{ x: -100, z: 6 }, { x: 100, z: 6 }], area: false, widthM: 30, cls: 1 },
    ], { minX: -140, minZ: -60, maxX: 140, maxZ: 60 }, 60)
    // Across it, over the outline's far side at z = 8: always well inside until the real edge.
    for (let x = -60; x <= 60; x += 3) for (let z = -2; z <= 12; z++) expect(insidePisteM(field, x, z)).toBeGreaterThan(3)
  })
})
