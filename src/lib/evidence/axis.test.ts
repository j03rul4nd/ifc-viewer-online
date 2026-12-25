import { describe, expect, it } from 'vitest'
import { alongOf, isAxis, lengthOf, pointAt, readStation, saidAt, signsOf, spanOf, stationText, whereSays, type Axis, type Vertex } from './axis'

/** 12 km that begin at 100+000: 3 km on, 500 m were added (it jumps back), and at 9 km a new stretch begins at zero. */
const road: Axis = { name: 'A-7', facing: 'Valencia', path: [[0, 0, 10], [4000, 0, 50], [4000, 8000, null]], stations: [{ m: 0, says: 100_000, dir: 1 }, { m: 3000, says: 103_500, dir: 1 }, { m: 9000, says: 0, dir: 1, tag: 'B' }] }

describe('along an axis', () => {
  it('a point has its metres and its side, looking where it goes', () => {
    expect(lengthOf(road)).toBe(12_000)
    expect(alongOf(road, [1000, -12])).toEqual([{ m: 1000, off: 12, z: 20 }]); expect(alongOf(road, [1000, 12])[0].off).toBe(-12)
    // On the second leg it goes north: the right is the east.
    expect(alongOf(road, [4012, 500])).toEqual([{ m: 4500, off: 12, z: null }])
  })
  it('there and back is the same place, also far away and to a side', () => {
    const far: Axis = { ...road, path: road.path.map(([x, y, z]): Vertex => [x + 430_000.123, y + 4_580_000.456, z]) }
    for (const m of [0, 0.004, 3999.99, 4000.01, 7654.321, 12_000]) for (const off of [-8, 0, 3.5]) {
      const [x, y] = pointAt(far, m, off), l = alongOf(far, [x, y]); if (Math.abs(m - 4000) > 10) { expect(l[0].m).toBeCloseTo(m, 4); expect(l[0].off).toBeCloseTo(off, 4) }
      const [u, v] = pointAt(far, l[0].m, l[0].off); expect(Math.hypot(u - x, v - y)).toBeLessThan(0.01)
    }
  })
  it('past its ends the metres go on, and it is said', () => {
    expect(alongOf(road, [-30, 4])).toEqual([{ m: -30, off: -4, z: 10, past: 'start' }]); expect(alongOf(road, [3990, 8025])[0]).toMatchObject({ m: 12_025, past: 'end' }); expect(pointAt(road, -30).slice(0, 2)).toEqual([-30, 0])
  })
  it('where a road goes over itself there are two, and nobody chooses', () => {
    const loop = { path: [[0, 0, 0], [100, 0, 0], [100, 50, 5], [50, 50, 5], [50, -50, 5]] as Vertex[] }
    expect(alongOf(loop, [50.4, 0.3], 0).length).toBe(1); expect(alongOf(loop, [50.4, 0.3], 1).map((x) => Math.round(x.m)).sort((a, b) => a - b)).toEqual([50, 250])
    // A corner is not two places.
    expect(alongOf(loop, [101, -1], 1).length).toBe(1)
  })
  it('points repeated in the file do not break it', () => {
    const p = { path: [[0, 0, 0], [0, 0, 0], [10, 0, 1], [10, 0, 1]] as Vertex[] }
    expect(alongOf(p, [4, 1])[0]).toMatchObject({ m: 4, off: -1 }); expect(pointAt(p, 4, 1).slice(0, 2)).toEqual([4, -1]); expect(pointAt(p, 12).slice(0, 2)).toEqual([12, 0]); expect(alongOf(p, [-1, 0])[0].past).toBe('start'); expect(alongOf(p, [12, 0])[0]).toMatchObject({ m: 12, past: 'end' })
  })
})

describe('what the ground says', () => {
  it('starts where it starts, jumps, and begins again', () => {
    expect([0, 2999, 3000, 8999, 9000, 9240].map((m) => stationText(saidAt(road, m).says))).toEqual(['100+000', '102+999', '103+500', '109+499', '0+000', '0+240']); expect(saidAt(road, 9240).tag).toBe('B')
  })
  it('none in a jump; two where it is repeated; the stretch says which', () => {
    expect(whereSays(road, 103_200)).toEqual([]); expect(whereSays(road, 103_500)).toEqual([3000]); expect(whereSays(road, 240)).toEqual([9240]); expect(whereSays(road, 99_000)).toEqual([])
    const twice: Axis = { ...road, stations: [{ m: 0, says: 0, dir: 1, tag: 'A' }, { m: 5000, says: 0, dir: 1, tag: 'B' }] }
    expect(whereSays(twice, 240)).toEqual([240, 5240]); expect(whereSays(twice, 240, 'B')).toEqual([5240])
  })
  it('it may go backwards', () => {
    const back: Axis = { ...road, stations: [{ m: 0, says: 12_000, dir: -1 }] }
    expect(saidAt(back, 100).says).toBe(11_900); expect(whereSays(back, 0)).toEqual([12_000]); expect(whereSays(back, 11_900)).toEqual([100])
  })
  it('is written and read as people do', () => {
    expect([3240, 0, 40, 999.6, -50, 10_350].map((v) => stationText(v))).toEqual(['3+240', '0+000', '0+040', '1+000', '-0+050', '10+350']); expect(stationText(3240.46, 'es', 1)).toBe('3+240,5'); expect(stationText(3999.96, 'en', 1)).toBe('4+000.0'); expect(stationText(-0.2)).toBe('0+000')
    for (const [t, v] of [['3+240', 3240], ['PK 3+240,5', 3240.5], ['P.K. 3+240', 3240], ['K10+350.000', 10_350], ['3 + 240', 3240], ['km 3,24', 3240], ['3.24 km', 3240], ['850 m', 850], ['-0+050', -50], ['Sta 10+350', 10_350]] as const) expect([t, readStation(t)]).toEqual([t, v])
    for (const t of ['', '3240', '3+24', 'pilar 3', '3+2400', '12/3', '+240']) expect([t, readStation(t)]).toEqual([t, null])
  })
  it('one without length or with its stretches out of order is not used', () => {
    expect(isAxis(road)).toBe(true); expect(isAxis({ ...road, path: [[1, 1, 0], [1, 1, 0]] })).toBe(false); expect(isAxis({ ...road, stations: [] })).toBe(false); expect(isAxis({ ...road, stations: [{ m: 5, says: 0, dir: 1 }, { m: 5, says: 1, dir: 1 }] })).toBe(false); expect(isAxis(null)).toBe(false)
  })
})

describe('what is drawn of it', () => {
  it('the round numbers, also after a jump, where it begins again and backwards', () => {
    expect(signsOf(road, 1000, 2000, 5000)).toEqual([{ m: 2000, says: 102_000 }, { m: 3000, says: 103_000 }, { m: 3500, says: 104_000 }, { m: 4500, says: 105_000 }])
    expect(signsOf(road, 500, 8800, 9600)).toEqual([{ m: 9000, says: 109_500 }, { m: 9000, says: 0 }, { m: 9500, says: 500 }])
    expect(signsOf({ ...road, stations: [{ m: 0, says: 250, dir: -1 }] }, 100, 0, 400).map((s) => [s.m, s.says])).toEqual([[50, 200], [150, 100], [250, 0], [350, -100]]); expect(signsOf(road, 0, 0, 100)).toEqual([])
  })
  it('a beam goes from one place to another, and its middle is to one side', () => {
    const s = spanOf(road, [1000, -2, 1030, -2, 1030, -3, 1000, -3])!; expect(s).toEqual({ from: 1000, to: 1030, off: 2.5 }); expect(spanOf(road, [])).toBeNull()
  })
})
