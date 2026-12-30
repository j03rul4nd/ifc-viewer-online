import { describe, expect, it } from 'vitest'
import { degreeAt, frameAt, frameOf } from '../frame'
import { settledFrame, type World } from '../world'
import { AT, TURNED, UTM } from './own.truth'
import { cornersOf, guessSystem, isPrj, isWorldFile, pointOn, readSix, seatOn, stem, systemName, systemOf, type Corners } from './seat'

const off = (a: World, [lat, lon]: number[]): number => { const m = degreeAt(lat); return Math.hypot((a.lat - lat) * m.n, (a.lon - lon) * m.e) }
describe('a drawing that knows its place', () => {
  it('in UTM: under five centimetres at each corner, and it says which system it took', () => {
    const s = readSix(UTM.world)!, g = guessSystem(s, 400, 300, AT); expect([g[0].code, systemName(g[0].code)]).toEqual(['EPSG:25831', 'ETRS89 / UTM 31N']); expect(g[0].km).toBeLessThan(0.1)
    UTM.corners.forEach((c, i) => expect(off(g[0].corners[i], c)).toBeLessThan(0.05))
    // The other one that also looks right, and is not the same place.
    expect(g.map((x) => x.code)).toContain('EPSG:23031'); expect(off(g.find((x) => x.code === 'EPSG:23031')!.corners[0], UTM.corners[0])).toBeGreaterThan(50)
  })
  it('in degrees and turned', () => { const g = guessSystem(readSix(TURNED.world)!, 400, 300, AT); expect(g).toHaveLength(1); expect(g[0].code).toBe('EPSG:4326'); TURNED.corners.forEach((c, i) => expect(off(g[0].corners[i], c)).toBeLessThan(0.05)) })
  it('far from the project nothing is guessed', () => { expect(guessSystem(readSix(UTM.world)!, 400, 300, { lat: 60, lon: 25 })).toEqual([]); expect(guessSystem(readSix('1\n0\n0\n-1\n0\n0')!, 400, 300, AT)).toEqual([]) })
  it('goes to its place on the plan, also of a project that is turned', () => {
    for (const w of [UTM, TURNED]) for (const deg of [0, 37]) {
      const f = frameAt(AT.lat, AT.lon, deg, { x: 500, y: -20 }, 1), c = w.corners.map(([lat, lon]) => ({ lat, lon })) as Corners, s = seatOn(c, f)!
      ;[[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => { const p = pointOn(s, u, v), q = f.toPlan(c[i].lat, c[i].lon)!; expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(0.05) }); expect(s.twist).toBeLessThan(0.05)
    }
  })
  it('on the frame of a file in UTM, with its scale of the grid', () => {
    const f = frameOf({ status: 'ok', lat: null, lon: null, eastings: 430617.0045534514, northings: 4583272.709666392, epsgCode: 'EPSG:25831', rotationDeg: 0, scale: 1 } as never)!, s = seatOn(UTM.corners.map(([lat, lon]) => ({ lat, lon })) as Corners, f)!
    expect(s.o.x).toBeCloseTo(-100.005, 2); expect(s.o.y).toBeCloseTo(75.29, 2); expect(s.a.x).toBeCloseTo(200, 2); expect(s.d.y).toBeCloseTo(-150, 2)
  })
  it('the files that go beside', () => {
    expect(['a.pgw', 'a.JGW', 'a.wld', 'a.tfw', 'a.dwg', 'a.png'].map(isWorldFile)).toEqual([true, true, true, true, false, false]); expect(isPrj('a.PRJ')).toBe(true); expect(stem('Plano.1.PNG')).toBe('plano.1')
    expect(readSix('hello')).toBeNull(); expect(readSix('0,5 0 0 -0,5 100 200')).toEqual([0.5, 0, 99.75, 0, -0.5, 200.25])
    expect(systemOf('PROJCS["ETRS_1989_UTM_Zone_31N",GEOGCS["GCS_ETRS_1989"]]')).toBe('EPSG:25831'); expect(systemOf('PROJCS["x",GEOGCS["y",AUTHORITY["EPSG","4258"]],AUTHORITY["EPSG","2154"]]')).toBe('EPSG:2154'); expect(systemOf('GEOGCS["GCS_WGS_1984"]')).toBe('EPSG:4326'); expect(systemOf('PROJCS["Mine"]')).toBeNull()
    expect(cornersOf([1, 0, 0, 0, -1, 0], 2, 2, 'EPSG:999999')).toBeNull(); expect(settledFrame([])).toBeNull()
  })
})
