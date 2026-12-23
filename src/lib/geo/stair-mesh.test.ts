import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import carmel from './__fixtures__/city/stairs-carmel.json'
import toStreet from './__fixtures__/city/stairs-to-street.json'
import { latLonToNormalized } from './geo-math'
import { parseOsmFeatures } from './osm-features'
import { buildLinearLayer } from './osm-scene'
import { appendStair, clearOfRoad, flightFor, type StairFrame, type StairRun } from './stair-mesh'
import { Solids } from './street-solids'

const { lat, lon } = carmel.centre
const origin = latLonToNormalized(lat, lon)
const mToN = 1 / (40_075_016.686 * Math.cos((lat * Math.PI) / 180))
const frame = (z: (x: number, y: number) => number): StairFrame => ({
  origin, mToN, groundZ: (x, y) => z((x - origin.nx) / mToN, (y - origin.ny) / mToN) * mToN,
})
const run = (over: Partial<StairRun> = {}, w = 3): StairRun => {
  const v = (x: number, y: number) => new THREE.Vector2(origin.nx + x * mToN, origin.ny + y * mToN)
  return {
    centre: [v(0, 0), v(20, 0)], left: [v(0, w / 2), v(20, w / 2)], right: [v(0, -w / 2), v(20, -w / 2)],
    lift: 0.31 * mToN, tone: [0.5, 0.5, 0.5], escalator: false, ...over,
  }
}

/** Faces that look up, and are not a cheek or rail, seen from above at (x, y). */
function surfaceAt(s: Solids, x: number, y: number): number {
  let top = -Infinity
  for (let i = 0; i < s.pos.length; i += 9) {
    if (s.nor[i + 2] < 0.99) continue
    const p = (k: number) => [s.pos[i + k * 3], s.pos[i + k * 3 + 1], s.pos[i + k * 3 + 2]]
    const [a, b, c] = [p(0), p(1), p(2)]
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if (Math.abs(d) < 1e-9) continue
    const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d
    const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d
    if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, a[2])
  }
  return top
}

describe('a stair on a slope', () => {
  // Uphill along x, and across: the hill rises to the left.
  const hill = (x: number, y: number): number => 0.4 * x + 0.12 * y

  it('covers its whole length above the hill, and meets the path at both ends', () => {
    const out = new Solids()
    const drawn = appendStair(out, run({ handrail: { left: false, right: false, centre: false } }), frame(hill))
    expect(drawn).toBe(Math.round(8 / 0.165) + 1)
    expect(out.pos.every(Number.isFinite)).toBe(true)
    for (let x = 0.05; x < 20; x += 0.21) for (const y of [-1.4, 0, 1.4]) {
      const over = surfaceAt(out, x, y) - hill(x, y)
      expect(over).toBeGreaterThan(0.1)
      expect(over).toBeLessThan(1.2)
    }
    // From the path at 0.31 m the first riser stands right at the foot.
    expect(surfaceAt(out, 0.01, 0) - 0.31).toBeCloseTo(8 / (drawn - 1), 3)
    expect(surfaceAt(out, 19.99, 0)).toBeCloseTo(8 + 0.31, 3)
  })

  it('tells an escalator and a wheelchair ramp from plain steps', () => {
    const colours = (r: StairRun) => { const s = new Solids(); appendStair(s, r, frame(hill)); return s.pos.length }
    expect(colours(run({ rampM: 1 }))).toBeGreaterThan(colours(run()))
    const e = new Solids()
    appendStair(e, run({ escalator: true }), frame(hill))
    expect(e.col.slice(0, 3)).not.toEqual([0.5, 0.5, 0.5])
  })

  it('leaves a stair on the flat to its ribbon', () => {
    expect(flightFor(run(), frame(() => 7))).toBeNull()
  })
})

describe('real data: Carrer de Santa Elionor, Barcelona, 92 mapped steps', () => {
  const features = parseOsmFeatures(carmel)
  const stair = features.find((f) => f.id === 'w237964437')!
  const [a, b] = [stair.ring![0], stair.ring![stair.ring!.length - 1]].map((p) => latLonToNormalized(p.lat, p.lon))
  const len = Math.hypot(b.nx - a.nx, b.ny - a.ny) / mToN
  // 15 m from foot to head: the climb of its 92 steps.
  const slope = (nx: number, ny: number): number =>
    100 - (15 * ((nx - a.nx) * (b.nx - a.nx) + (ny - a.ny) * (b.ny - a.ny))) / (len * mToN) ** 2
  const build = (over: object = {}) => buildLinearLayer(features, 'road', {
    anchorLat: lat, anchorLon: lon, sampleGroundM: slope, anchorElevationM: 100, quality: 'detailed', ...over,
  })!
  const stairs = (o: THREE.Object3D) => o.getObjectByName('osm-stairs')

  it('reads its tags', () => {
    expect(stair.style).toMatchObject({ accessKind: 'stairs', stepCount: 92, handrail: { left: true, right: true, centre: false } })
    expect(stair.style.stairRampM).toBeUndefined()
  })

  it('climbs in the mapped number of steps, near and far', () => {
    const group = stairs(build().object)!
    expect(group.userData).toMatchObject({ approximate: true })
    // The way is trimmed where it meets the streets; the steps left keep their size.
    expect(group.userData.stats.stairs).toBe(1)
    expect(group.userData.stats.steps).toBeGreaterThan(80)
    expect(group.userData.stats.steps).toBeLessThanOrEqual(93)
    const steps = group.getObjectByName('osm-stairs-steps') as THREE.Mesh
    const far = group.getObjectByName('osm-stairs-far') as THREE.Mesh
    for (const m of [steps, far]) expect([...m.geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true)
    expect(far.geometry.getAttribute('position').count / 3).toBeLessThan(300)
  })

  it('does not lift the whole road layer over what is drawn on it', () => {
    // A Group's renderOrder outranks its children's: metro traces vanished.
    build().object.traverse((o) => { if ((o as THREE.Group).isGroup) expect(o.renderOrder).toBe(0) })
  })

  it('draws only the ribbon from far away', () => {
    const group = stairs(build().object)!
    group.updateMatrixWorld(true)
    const steps = group.getObjectByName('osm-stairs-steps') as THREE.Mesh
    const camera = new THREE.PerspectiveCamera()
    const ball = steps.geometry.boundingSphere!.center.clone().applyMatrix4(steps.matrixWorld)
    const drawn = (metres: number) => {
      camera.position.copy(ball).add(new THREE.Vector3(0, 0, metres * mToN))
      camera.updateMatrixWorld(true)
      steps.onBeforeRender(null!, null!, camera, steps.geometry, null!, null!)
      return steps.geometry.drawRange.count
    }
    expect(drawn(20)).toBe(steps.geometry.index!.count)
    expect(drawn(900)).toBeLessThan(0)
  })

  it('stays one striped ribbon without relief or without detail', () => {
    expect(stairs(build({ sampleGroundM: null }).object)).toBeUndefined()
    expect(stairs(build({ quality: 'simple' }).object)).toBeUndefined()
  })
})

describe('where a stair comes out on a street', () => {
  it('stops at the kerb, at either end, and vanishes when it is all road', () => {
    const f = frame((x) => 0.4 * x)
    const xs = (r: StairRun) => r.centre.map((p) => (p.x - origin.nx) / mToN)
    const cut = clearOfRoad(run(), f, (p) => p.x < 3 || p.x > 18)!
    expect(xs(cut)[0]).toBeCloseTo(3, 0)
    expect(xs(cut)[xs(cut).length - 1]).toBeCloseTo(18, 0)
    expect(cut.left[0].distanceTo(cut.right[0]) / mToN).toBeCloseTo(3, 3)
    expect(clearOfRoad(run(), f, () => false)).toMatchObject({ lift: 0.31 * mToN })
    // A drive across the middle is the drive's business.
    expect(xs(clearOfRoad(run(), f, (p) => p.x > 8 && p.x < 11)!)).toHaveLength(2)
    expect(clearOfRoad(run(), f, () => true)).toBeNull()
  })

  const built = (crop: { centre: { lat: number; lon: number }; elements: unknown[] }) => {
    const o = latLonToNormalized(crop.centre.lat, crop.centre.lon)
    const features = parseOsmFeatures(crop)
    const layer = buildLinearLayer(features, 'road', {
      anchorLat: crop.centre.lat, anchorLon: crop.centre.lon, anchorElevationM: 50, quality: 'detailed',
      sampleGroundM: (nx: number, ny: number) => 50 + ((nx - o.nx) / mToN) * 0.3 - ((ny - o.ny) / mToN) * 0.3,
    })!
    const steps: Array<{ x: number; y: number }> = []
    layer.object.traverse((m) => {
      if (m.name !== 'osm-stairs-steps') return
      const v = (m as THREE.Mesh).geometry.getAttribute('position')
      for (let i = 0; i < v.count; i++) steps.push({ x: v.getX(i), y: v.getY(i) })
    })
    const roads = features.filter((f) => f.kind === 'road' && f.style.roadClass === 'vehicular').map((f) => ({
      half: f.widthM! / 2,
      line: f.ring!.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } }),
    }))
    /** Metres from a point to the nearest nominal kerb; under zero, on the road. */
    const toKerb = (p: { x: number; y: number }): number => Math.min(...roads.flatMap(({ half, line }) => line.slice(1).map((b, k) => {
      const a = line[k], dx = b.x - a.x, dy = b.y - a.y
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
      return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) - half
    })))
    return { steps, toKerb }
  }

  it('real data: no step or handrail stands in the carriageway it was mapped to', () => {
    const { steps, toKerb } = built(toStreet.slant)
    expect(steps.length).toBeGreaterThan(0)
    // Grace: the cheek outside the steps, and a kerb drawn on a smoothed line.
    expect(Math.min(...steps.map(toKerb))).toBeGreaterThan(-0.65)
  })

  it('real data: a stair beside an escalator reaches the street too', () => {
    // Both come out on one corner. The stair stopped 6 m short, over bare ground.
    const { steps, toKerb } = built(toStreet.escalator)
    // Across their common run: the two flights are 2.5 m apart.
    const [dx, dy] = [0.945, -0.327]
    const across = steps.filter((p) => toKerb(p) < 1.5).map((p) => p.x * dx + p.y * dy)
    expect(Math.max(...across) - Math.min(...across)).toBeGreaterThan(3)
  })
})
