import { describe, it, expect } from 'vitest'
import { resolveDatum, withinDatum, isShifted, crsPlacement, relativePlacement, placementBeside, boundsAsFiled, DATUM_JOIN_RADIUS_M, RELATIVE_JOIN_RADIUS_M, type Vec3 } from './coordination-datum'

// Scene axes: x = easting, y = up, z = −northing. The coordination is what the
// loader added: drawn = real + c. Civil 3D in UTM 31N around Castellbisbal.
const real = (e: number, n: number, h = 0): Vec3 => ({ x: e, y: h, z: -n })
const shiftFor = (r: Vec3): Vec3 => ({ x: -r.x, y: -r.y, z: -r.z })   // web-ifc: minus the first mesh
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const drawnAt = (r: Vec3, own: Vec3, offset: Vec3 = { x: 0, y: 0, z: 0 }) => add(add(r, own), offset)

describe('resolveDatum', () => {
  const roadFirstMesh = real(412706.8, 4593519.1, 149.3)
  const roadCentre    = real(412700, 4593510, 151)
  const road = shiftFor(roadFirstMesh)

  it('a model in local coordinates leaves everything alone', () => {
    const r = resolveDatum({ own: { x: 0, y: 0, z: 0 }, drawnCentre: { x: 3, y: 1, z: -4 }, datum: null })
    expect(r).toMatchObject({ role: 'local', datum: null, objectOffset: { x: 0, y: 0, z: 0 } })
  })

  it('the first shifted model sets the datum and is drawn as converted', () => {
    const r = resolveDatum({ own: road, drawnCentre: drawnAt(roadCentre, road), datum: null })
    expect(r.role).toBe('set')
    expect(r.datum).toEqual(road)
    expect(r.coordination).toEqual(road)
    expect(r.objectOffset).toEqual({ x: 0, y: 0, z: 0 })
  })

  it('a second file of the same site lands exactly where its real coordinates say', () => {
    // Drainage: its first mesh is 63 m from the road's, so web-ifc shifts it differently.
    const drainFirstMesh = real(412650.2, 4593480.7, 147.9)
    const drainCentre    = real(412660, 4593490, 148)
    const drain = shiftFor(drainFirstMesh)
    const r = resolveDatum({ own: drain, drawnCentre: drawnAt(drainCentre, drain), datum: road })
    expect(r.role).toBe('joined')
    expect(r.coordination).toEqual(road)
    // Drawn = real + datum, the same rule as the road: both files agree.
    const drawn = drawnAt(drainCentre, drain, r.objectOffset)
    const expected = add(drainCentre, road)
    expect(drawn.x).toBeCloseTo(expected.x, 6)
    expect(drawn.y).toBeCloseTo(expected.y, 6)
    expect(drawn.z).toBeCloseTo(expected.z, 6)
    // And the offset is small: geometry stays near the origin.
    expect(Math.hypot(r.objectOffset.x, r.objectOffset.z)).toBeLessThan(100)
  })

  it('a far model on another site keeps its own shift instead of being drawn hundreds of km out', () => {
    const madrid = shiftFor(real(440000, 4474000, 650))
    const r = resolveDatum({ own: madrid, drawnCentre: { x: 5, y: 2, z: -5 }, datum: road })
    expect(r.role).toBe('separate')
    expect(r.coordination).toEqual(madrid)
    expect(r.objectOffset).toEqual({ x: 0, y: 0, z: 0 })
    expect(r.datum).toEqual(road)
  })

  it('a local-coordinates model stays put when a datum exists', () => {
    const r = resolveDatum({ own: { x: 0, y: 0, z: 0 }, drawnCentre: { x: 10, y: 0, z: -10 }, datum: road })
    expect(r.role).toBe('local')
    expect(r.objectOffset).toEqual({ x: 0, y: 0, z: 0 })
  })

  it('an unshifted model whose real coordinates are on the datum site joins it', () => {
    // E.g. one file under the 100 km threshold the converter left alone.
    const datum = shiftFor(real(150000, 60000))
    const near = real(99990, 59990)
    const r = resolveDatum({ own: { x: 0, y: 0, z: 0 }, drawnCentre: near, datum })
    expect(r.role).toBe('joined')
    expect(r.objectOffset).toEqual(datum)
  })

  it('without bounds it decides from the shift alone', () => {
    const sibling = shiftFor(real(412720, 4593530, 150))
    expect(resolveDatum({ own: sibling, drawnCentre: null, datum: road }).role).toBe('joined')
  })
})

describe('withinDatum / isShifted', () => {
  it('measures in plan only, up to the join radius', () => {
    const datum = { x: -1_000_000, y: -2000, z: 0 }
    expect(withinDatum({ x: DATUM_JOIN_RADIUS_M - 1, y: 5000, z: 0 }, datum, datum)).toBe(true)
    expect(withinDatum({ x: DATUM_JOIN_RADIUS_M + 1, y: 0, z: 0 }, datum, datum)).toBe(false)
  })

  it('treats float noise as no shift', () => {
    expect(isShifted({ x: 1e-9, y: 0, z: -1e-9 })).toBe(false)
    expect(isShifted({ x: 0.01, y: 0, z: 0 })).toBe(true)
    expect(isShifted(null)).toBe(false)
  })
})

describe('crsPlacement (local model with IfcMapConversion next to a UTM model)', () => {
  // A UTM file drawn shifted by its first mesh: real (412 700 E, 4 593 500 N, 150)
  // is drawn at the scene origin. Scene axes: x = E, y = H, z = −N.
  const D: Vec3 = { x: -412_700, y: -150, z: 4_593_500 }
  // Apply a placement to a local point (IFC axes X east, Y north, Z up).
  const draw = (p: { position: Vec3; yawRad: number }, local: { x: number; y: number; z: number }): Vec3 => {
    const sx = local.x, sy = local.z, sz = -local.y
    const c = Math.cos(p.yawRad), s = Math.sin(p.yawRad)
    return { x: sx * c + sz * s + p.position.x, y: sy + p.position.y, z: -sx * s + sz * c + p.position.z }
  }

  it('draws the local origin where its grid point is drawn in the datum', () => {
    const p = crsPlacement({ eastings: 412_730, northings: 4_593_520, heightM: 151, rotationDeg: 0 }, D)!
    // 30 m east, 20 m north and 1 m above the UTM model's datum origin.
    const o = draw(p, { x: 0, y: 0, z: 0 })
    expect(o.x).toBeCloseTo(30, 6)
    expect(o.y).toBeCloseTo(1, 6)
    expect(o.z).toBeCloseTo(-20, 6)
  })

  it('turns the local frame by the conversion rotation (X axis CCW from grid east)', () => {
    const p = crsPlacement({ eastings: 412_700, northings: 4_593_500, heightM: 150, rotationDeg: 90 }, D)!
    // Local +X points grid north after a 90° CCW turn: 10 m north of the origin.
    const q = draw(p, { x: 10, y: 0, z: 0 })
    expect(q.x).toBeCloseTo(0, 6)
    expect(q.z).toBeCloseTo(-10, 6)
  })

  it('refuses without a datum, and for a conversion on another site', () => {
    const conv = { eastings: 412_730, northings: 4_593_520, heightM: null, rotationDeg: 0 }
    expect(crsPlacement(conv, null)).toBeNull()
    expect(crsPlacement({ ...conv, northings: 4_593_520 + DATUM_JOIN_RADIUS_M + 1 }, D)).toBeNull()
    expect(crsPlacement({ ...conv, eastings: NaN }, D)).toBeNull()
  })
})

describe('relativePlacement (local models, each with its own IfcMapConversion)', () => {
  // The three Shanghai examples, as their files say it.
  const deg = (abscissa: number, ordinate: number): number => (Math.atan2(ordinate, abscissa) * 180) / Math.PI
  const at = (eastings: number, northings: number, rotationDeg: number) => ({ eastings, northings, rotationDeg, heightM: 0, crs: 'EPSG:32651' })
  const tower = at(357267.339773265, 3456676.0240084343, deg(0.12113306370997871, 0.9926362782390307))
  const swfc = at(357437.64869439276, 3456786.973292876, deg(0.6552437212207285, 0.755417544011795))
  const pearl = at(356704.7992417848, 3457386.160918395, deg(0.9306732073488878, -0.36585158346375124))
  type P = { position: Vec3; yawRad: number } | null
  /** Where a point of the model (x east, y north of its own axes) is drawn. */
  const drawn = (p: P, x: number, y: number) => {
    const q = p ?? { position: { x: 0, y: 0, z: 0 }, yawRad: 0 }, c = Math.cos(q.yawRad), s = Math.sin(q.yawRad)
    return { x: x * c - y * s + q.position.x, z: -x * s - y * c + q.position.z }
  }
  const grid = (g: typeof tower, x: number, y: number) => {
    const r = (g.rotationDeg * Math.PI) / 180
    return { e: g.eastings + x * Math.cos(r) - y * Math.sin(r), n: g.northings + x * Math.sin(r) + y * Math.cos(r) }
  }

  it('keeps every distance the grid says, between any points, whichever is first', () => {
    for (const first of [tower, swfc, pearl]) for (const a of [tower, swfc, pearl]) for (const b of [tower, swfc, pearl]) {
      const p = drawn(relativePlacement(a, first), 30, -12), q = drawn(relativePlacement(b, first), -7, 41)
      const g = grid(a, 30, -12), h = grid(b, -7, 41)
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeCloseTo(Math.hypot(g.e - h.e, g.n - h.n), 5)
    }
  })

  it('puts the World Financial Center 203 m from the Shanghai Tower, turned 34 degrees, not mirrored', () => {
    const p = relativePlacement(swfc, tower)!
    expect(Math.hypot(p.position.x, p.position.z)).toBeCloseTo(203.26, 1)
    expect((p.yawRad * 180) / Math.PI).toBeCloseTo(-33.98, 1)
    expect(p.position.x).toBeGreaterThan(0)
    expect(p.position.z).toBeGreaterThan(0)
  })

  it('leaves alone files that share a conversion, other grids, unnamed grids and other sites', () => {
    expect(relativePlacement({ ...tower }, tower)).toBeNull()
    expect(relativePlacement({ ...tower, rotationDeg: tower.rotationDeg + 360 }, tower)).toBeNull()
    expect(relativePlacement({ ...swfc, crs: 'EPSG:4549' }, tower)).toBeNull()
    expect(relativePlacement({ ...swfc, crs: null }, { ...tower, crs: null })).toBeNull()
    expect(relativePlacement({ ...swfc, eastings: swfc.eastings + RELATIVE_JOIN_RADIUS_M }, tower)).toBeNull()
    expect(relativePlacement({ ...swfc, northings: NaN }, tower)).toBeNull()
  })

  it('does not pull apart files of one building that round the same place differently', () => {
    expect(relativePlacement({ ...tower, eastings: tower.eastings + 0.01, rotationDeg: tower.rotationDeg + 0.002 }, tower)).toBeNull()
    expect(relativePlacement({ ...tower, eastings: tower.eastings + 0.2 }, tower)).not.toBeNull()
  })

  it('gives the same distances beside a model that was already moved and turned', () => {
    const pose = { position: { x: 40, y: 2, z: -9 }, yawRad: 0.7 }
    const w = placementBeside(swfc, tower, pose)!, o = placementBeside(pearl, tower, pose)!
    expect(Math.hypot(w.position.x - 40, w.position.z + 9)).toBeCloseTo(203.26, 1)
    expect(Math.hypot(w.position.x - o.position.x, w.position.z - o.position.z)).toBeCloseTo(Math.hypot(swfc.eastings - pearl.eastings, swfc.northings - pearl.northings), 5)
    expect(w.position.y).toBe(2)
  })

  it('reads a moved box back in the coordinates of its file', () => {
    const pose = placementBeside(swfc, tower, { position: { x: 0, y: 0, z: 0 }, yawRad: 0 })!
    const c = Math.cos(pose.yawRad), s = Math.sin(pose.yawRad), own = { x: 12, y: 239, z: -5 }
    const moved = { x: own.x * c + own.z * s + pose.position.x, y: own.y, z: -own.x * s + own.z * c + pose.position.z }
    const back = boundsAsFiled({ center: moved, size: { x: 1, y: 1, z: 1 } }, pose).center
    expect(back.x).toBeCloseTo(12, 9); expect(back.y).toBe(239); expect(back.z).toBeCloseTo(-5, 9)
  })

  it('uses a difference of height only when both state one', () => {
    expect(relativePlacement({ ...swfc, heightM: 4 }, tower)!.position.y).toBe(4)
    expect(relativePlacement({ ...swfc, heightM: null }, tower)!.position.y).toBe(0)
  })
})
