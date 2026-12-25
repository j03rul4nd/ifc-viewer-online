import { describe, expect, it } from 'vitest'
import tokyo from './__fixtures__/city/mouths-tokyo.json'
import bangkok from './__fixtures__/city/mouths-bangkok.json'
import { parseOsmFeatures, type FeatureLoss } from './osm-features'
import { entrancePlanSteps, type EntrancePlan } from './metro-entrance'
import { entranceConvention, exitNumber } from './entrance-style'
import { buildEntranceLayer } from './metro-entrance-mesh'
import { runToEnd } from './steps'

const plansOf = (f: { centre: { lat: number; lon: number } }): { plans: Map<string, EntrancePlan>; losses: FeatureLoss[]; access: (id: string) => NonNullable<ReturnType<typeof parseOsmFeatures>[number]['style']['access']> } => {
  const kx = 111_320 * Math.cos((f.centre.lat * Math.PI) / 180), losses: FeatureLoss[] = []
  const features = parseOsmFeatures(f, { onDrop: (l) => losses.push(l) })
  const plans = runToEnd(entrancePlanSteps(features, (p) => ({ x: (p.lon - f.centre.lon) * kx, y: (p.lat - f.centre.lat) * 111_132 })))
  return { plans: new Map(plans.map((p) => [p.id, p])), losses, access: (id) => features.find((q) => q.id === id)!.style.access! }
}
const deg = (r: number): number => ((r * 180) / Math.PI + 360) % 360

describe('mouths of Tokyo, as mapped', () => {
  const { plans, losses } = plansOf(tokyo)

  it('a small building round the stairs is their house: one thing, where it was mapped', () => {
    const p = plans.get('n5995890364')!
    expect(p).toMatchObject({ kind: 'stairs', type: 'kiosk', shiftM: 0, ref: '3', orientation: 'steps' })
    // The outline is 5.7 by 3.2 m; the stairs go down its length, away from the node.
    expect(p.lengthM).toBeCloseTo(5.7, 0); expect(p.widthM).toBeCloseTo(3.2, 0)
    expect(deg(p.yaw)).toBeGreaterThan(155); expect(deg(p.yaw)).toBeLessThan(175)
    expect(losses.find((l) => l.id === 'w155784975')?.reason).toBe('drawn-as-stair-house')
  })

  it('the long one too, though nobody said how high it is', () => {
    expect(plans.get('n2237586116')).toMatchObject({ type: 'kiosk', ref: '7' })
    expect(plans.get('n2237586116')!.lengthM).toBeGreaterThan(9)
  })

  it('an exit inside a building has its door where its path meets the street', () => {
    const p = plans.get('n6281365242')!
    expect(p).toMatchObject({ kind: 'facade', type: 'doorway', orientation: 'path', ref: 'A4' })
    expect(p.shiftM).toBeLessThan(6)
  })

  it('a stair in the pavement keeps to its mapped head and line', () => {
    const p = plans.get('n5995890376')!
    expect(p).toMatchObject({ kind: 'stairs', orientation: 'steps', shiftM: 0, ref: '18' })
    // A roof is mapped (`covered`), or it is the custom of the country and says so.
    expect(p.type).toBe('shelter')
    expect(p.covered || p.estimated.includes('type')).toBe(true)
  })

  it('builds in at most six draw calls, all finite', () => {
    const features = parseOsmFeatures(tokyo)
    const layer = buildEntranceLayer(features, { anchorLat: tokyo.centre.lat, anchorLon: tokyo.centre.lon })!
    expect(layer.object.children.length).toBeLessThanOrEqual(6)
    layer.object.traverse((o) => {
      const g = (o as { geometry?: { attributes: Record<string, { array: ArrayLike<number> }> } }).geometry
      for (const a of Object.values(g?.attributes ?? {})) expect(Array.from(a.array).every(Number.isFinite)).toBe(true)
    })
    expect(layer.triangles / layer.count).toBeLessThan(700)
  })
})

describe('entrances of an elevated station', () => {
  const { plans, access } = plansOf(bangkok)

  it('digs no hole for stairs that go up', () => {
    expect([...plans.values()].filter((p) => p.kind === 'stairs')).toHaveLength(0)
    expect(access('n1700628493').up).toBeDefined()
    expect(plans.get('n1700628493')).toMatchObject({ kind: 'sign', type: 'raised', ref: '2' })
  })

  it('leaves its stairs on the map', () => {
    expect(parseOsmFeatures(bangkok).some((f) => f.id === 'w159378403')).toBe(true)
  })

  it('draws nothing at the street for a door on a skywalk', () => {
    expect(access('n1697030021').offStreet).toBe('deck')
    expect(plans.has('n1697030021')).toBe(false)
  })
})

describe('signs by custom', () => {
  it('follows the country, and claims nobody’s letter where there is none', () => {
    expect(entranceConvention(35.69, 139.7)).toMatchObject({ glyph: 'train', roofed: true, numbered: true })
    expect(entranceConvention(41.38, 2.15)).toMatchObject({ glyph: 'M', plate: 'disc', roofed: false })
    expect(entranceConvention(52.5, 13.4).glyph).toBe('U')
    expect(entranceConvention(51.53, -0.12).glyph).toBe('train')
  })
  it('reads exit numbers', () => {
    expect([exitNumber('A5b'), exitNumber('2(閉鎖中)'), exitNumber('Main hall'), exitNumber(undefined)]).toEqual(['A5b', '2', undefined, undefined])
  })
})
