import { describe, expect, it } from 'vitest'
import { carPoses, joinTracks, nearestOnTrack, platformStops, trackAt, type P3, type RailWay } from './rail-tracks'
import { planRun, TrainMotion } from './train-motion'
import { feedServices, mappedServices, ServiceFinder, type TrainRecord } from './train-service'
import { simulateTrainAnswer } from './train-sim'
import { feedStations, trainRecords, trainSource } from './train-feed'
import { parseReadings } from '../twin/devices'

const p = (x: number, y: number, z = 0): P3 => ({ x, y, z })
const way = (id: string, pts: P3[], more: Partial<RailWay> = {}): RailWay => ({ id, pts, line: 'Ring', ...more })
/** A quarter turn of 300 m, then straight on: a curve as it is mapped, a point every few degrees. */
const bend = (r: number): P3[] => Array.from({ length: 31 }, (_, i) => { const a = (i / 30) * (Math.PI / 2); return p(r * Math.sin(a), r - r * Math.cos(a), i / 10) })

describe('rail tracks', () => {
  it('joins pieces drawn in any direction into one track, with its height', () => {
    const t = joinTracks([way('b', [p(200, 0, 2), p(100, 0, 1)]), way('a', [p(0, 0), p(100, 0, 1)]), way('c', [p(200, 0, 2), p(300, 5, 3)])])
    expect(t).toHaveLength(1)
    expect(t[0].length).toBeCloseTo(200 + Math.hypot(100, 5), 3)
    expect(new Set(t[0].ways)).toEqual(new Set(['a', 'b', 'c']))
    const s = nearestOnTrack(t[0], 50, 0).s
    expect(trackAt(t[0], s).z).toBeCloseTo(0.5, 6)
  })

  it('goes straight on at a switch and keeps to its own line', () => {
    const t = joinTracks([
      way('in', [p(0, 0), p(100, 0)]), way('on', [p(100, 0), p(200, 0)]),
      way('off', [p(100, 0), p(200, 1)], { line: undefined, service: true }), way('cross', [p(100, 0), p(100, 80)], { line: 'Other' }),
    ])
    expect(t.find((x) => x.ways.includes('in'))!.ways).toEqual(['in', 'on'])
    expect(t).toHaveLength(3)
  })

  it('closes a ring without going round for ever', () => {
    const ring = Array.from({ length: 41 }, (_, i) => p(100 * Math.cos((i / 40) * 2 * Math.PI), 100 * Math.sin((i / 40) * 2 * Math.PI)))
    const t = joinTracks([way('n', ring.slice(0, 21)), way('s', ring.slice(20))])
    expect(t).toHaveLength(1)
    expect(t[0].ways).toHaveLength(2)
  })

  it('runs on the left where trains do: the other track of the pair is on the right', () => {
    const pair = [way('north', [p(0, 0), p(0, 300)]), way('other', [p(4, 0), p(4, 300)])]
    const left = joinTracks(pair, { leftHand: true }), right = joinTracks(pair, { leftHand: false })
    expect(left.find((t) => t.id === 'north')!.runs).toBe(1)
    expect(left.find((t) => t.id === 'other')!.runs).toBe(-1)
    expect(right.find((t) => t.id === 'north')!.runs).toBe(-1)
    // What is mapped wins.
    expect(joinTracks([way('north', pair[0].pts, { runs: -1 }), pair[1]])[0].runs).toBe(-1)
  })

  it('stands every car with both bogies on the rails, and never jumps round a curve', () => {
    const [t] = joinTracks([way('w', [...bend(300), ...bend(300).slice(-1).map((q) => p(q.x, q.y + 200, 3))])])
    let before = carPoses(t, 160, 1, 6)
    for (let head = 160.5; head < t.length; head += 0.5) {
      const now = carPoses(t, head, 1, 6)
      now.forEach((c, i) => {
        expect(Math.hypot(c.x - before[i].x, c.y - before[i].y)).toBeLessThan(0.56)
        expect(Math.abs(c.yaw - before[i].yaw)).toBeLessThan(0.02)
        if (c.on) expect(nearestOnTrack(t, c.x, c.y).d).toBeLessThan(0.25)
      })
      before = now
    }
    // The first car leads whichever way it runs.
    const back = carPoses(t, 100, -1, 2)
    expect(back[0].s).toBeLessThan(back[1].s)
  })

  it('knows which part of a track is in tunnel', () => {
    const [t] = joinTracks([way('a', [p(0, 0), p(100, 0)]), way('b', [p(300, 0), p(100, 0)], { tunnel: true }), way('c', [p(300, 0), p(400, 0)])])
    expect(t.under).toEqual([[100, 300]]); expect(t.tunnelM).toBe(200)
    expect(carPoses(t, 210, 1, 2).map((c) => c.under)).toEqual([true, true])
    expect(carPoses(t, 90, 1, 1)[0].under).toBe(false)
  })

  it('finds the platform a track runs beside, not the one across the station', () => {
    const [t] = joinTracks([way('w', [p(0, 0), p(600, 0)])])
    const near = [p(200, 1.7), p(400, 1.7), p(400, 9), p(200, 9)], far = [p(100, 20), p(500, 20), p(500, 28), p(100, 28)]
    const [stop, ...more] = platformStops(t, [near, far])
    expect(more).toEqual([])
    expect(stop.s).toBeGreaterThan(290); expect(stop.s).toBeLessThan(310)
    expect(platformStops(t, [near.map((q) => ({ ...q, z: 9 }))])).toEqual([])
  })
})

describe('train motion', () => {
  it('speeds up, cruises, brakes and stops at the mark', () => {
    const run = planRun(0, 0, 0, 1000), end = run[run.length - 1]
    expect(run).toHaveLength(3)
    expect(end.u + end.v * (end.ms / 1000) + (end.a * (end.ms / 1000) ** 2) / 2).toBeCloseTo(1000, 6)
    const slow = planRun(0, 0, 0, 1000, 150).reduce((n, q) => n + q.ms, 0)
    expect(slow / 1000).toBeCloseTo(150, 1)
  })

  const watch = (m: TrainMotion, from: number, to: number): { u: number; v: number }[] => {
    let last = m.at(from)
    const seen = [last]
    for (let t = from + 100; t <= to; t += 100) {
      const now = m.at(t)
      expect(now.u).toBeGreaterThanOrEqual(last.u - 1e-6)
      expect(now.u - last.u).toBeLessThan(2.6)
      expect(Math.abs(now.v - last.v)).toBeLessThan(0.25)
      seen.push(now); last = now
    }
    return seen
  }

  it('goes from answer to answer without a jump', () => {
    const m = new TrainMotion()
    m.report({ at: 0 }, 0)
    expect(m.at(20_000)).toEqual({ u: 0, v: 0, reported: true })
    m.report({ from: 0, to: 900 }, 30_000)
    m.report({ from: 0, to: 900 }, 60_000)
    expect(watch(m, 30_000, 60_000).pop()!.v).toBeGreaterThan(10)
    expect(m.at(60_000).reported).toBe(false)
    m.report({ at: 900 }, 90_000)
    watch(m, 60_000, 120_000)
    expect(m.at(120_000)).toEqual({ u: 900, v: 0, reported: true })
  })

  it('catches up when the feed is ahead, and stops where it did not see it stop', () => {
    const m = new TrainMotion()
    m.report({ at: 0 }, 0)
    m.report({ from: 0, to: 1500 }, 30_000)
    m.report({ from: 1500, to: 2500 }, 60_000)
    const seen = watch(m, 60_000, 260_000)
    expect(seen.some((s) => s.v === 0 && Math.abs(s.u - 1500) < 0.5)).toBe(true)
    expect(seen[seen.length - 1].u).toBeCloseTo(2500, 3)
  })

  it('is put right, not run backwards, when it was somewhere else', () => {
    const m = new TrainMotion()
    m.report({ at: 3000 }, 0)
    expect(m.report({ at: 0 }, 30_000)).toBe(true)
    expect(m.at(30_000).u).toBe(0)
  })
})

describe('simulated and real answers', () => {
  const pair = joinTracks([way('n', [p(0, 0), p(0, 1500)]), way('s', [p(4, 0), p(4, 1500)])])
  const platforms = [[p(-1.7, 600), p(-1.7, 800), p(-8, 800), p(-8, 600)], [p(5.7, 600), p(5.7, 800), p(12, 800), p(12, 600)]]
  const services = mappedServices(pair, platforms, [{ name: 'Middle', x: 0, y: 700 }])
  const T0 = Date.UTC(2026, 11, 25, 3)

  it('answers in the shape of ODPT, and says it is made up', () => {
    expect(services.map((s) => s.stops.map((x) => x.name))).toEqual([['', 'Middle', ''], ['', 'Middle', '']])
    const answer = simulateTrainAnswer(services, T0) as Array<Record<string, unknown>>
    expect(answer.length).toBeGreaterThan(1)
    for (const t of answer) {
      expect(t['@type']).toBe('odpt:Train')
      expect(String(t['owl:sameAs'])).toMatch(/^sim\./)
      expect(String(t['odpt:operator'])).toMatch(/^sim\./)
      expect(t['dc:date']).toBe('2026-12-25T12:00:00+09:00')
    }
  })

  it('turns a train back where its line ends inside the map', () => {
    const ends = joinTracks([way('in', [p(0, -900), p(0, 0)]), way('round', [p(-500, -900), p(500, 900)], { line: 'Through' })])
    const [into, back, ...more] = mappedServices(ends, [[p(-1.7, -300), p(-1.7, -80), p(-8, -80), p(-8, -300)]], []).filter((s) => s.line === 'Ring')
    expect(more).toEqual([])
    expect(into.back).toBe(back)
    expect(into.stops[into.stops.length - 1].station).toBe(back.stops[0].station)
    const src = trainSource('simulated', 'x'), finder = new ServiceFinder([into, back]), dirs = new Map<string, Set<number>>()
    for (let t = T0; t < T0 + 900_000; t += 30_000) {
      const now = trainRecords(parseReadings(simulateTrainAnswer([into, back], t), src, t))
      // One track, one train.
      expect(now.length).toBeLessThanOrEqual(1)
      for (const r of now) dirs.set(r.id, (dirs.get(r.id) ?? new Set()).add(finder.find(r)!.service.dir))
    }
    expect([...dirs.values()].some((d) => d.size === 2)).toBe(true)
  })

  it('moves every simulated train through a poll every 30 s without a jump', () => {
    const src = trainSource('simulated', 'x'), finder = new ServiceFinder(services), motions = new Map<string, { m: TrainMotion; u: number }>()
    let stopped = 0
    for (let t = T0; t < T0 + 900_000; t += 500) {
      if ((t - T0) % 30_000 === 0) for (const r of trainRecords(parseReadings(simulateTrainAnswer(services, t), src, t))) {
        const at = finder.find(r)!
        expect(at).not.toBeNull()
        const had = motions.get(r.id) ?? { m: new TrainMotion(), u: NaN }
        const moved = had.m.report('at' in at ? { at: at.at } : { from: at.from, to: at.to }, t)
        if (motions.has(r.id)) expect(moved).toBe(false)
        motions.set(r.id, had)
      }
      for (const had of motions.values()) {
        const now = had.m.at(t)
        if (!Number.isNaN(had.u)) { expect(now.u).toBeGreaterThanOrEqual(had.u - 1e-6); expect(now.u - had.u).toBeLessThan(13) }
        if (now.reported) stopped++
        had.u = now.u
      }
    }
    expect(stopped).toBeGreaterThan(0)
  })

  it('puts the trains of a real railway on the track that runs their way', () => {
    const oedo = joinTracks([
      way('n', [p(0, 0), p(0, 1500)], { line: '都営地下鉄大江戸線' }), way('s', [p(4, 0), p(4, 1500)], { line: '都営地下鉄大江戸線' }),
    ])
    const st = (id: string, y: number) => ({ id: `odpt.Station:Toei.Oedo.${id}`, railway: 'odpt.Railway:Toei.Oedo', name: id, x: 0, y })
    const list = feedServices(oedo, [], [st('A', -700), st('B', 700), st('C', 2300)])
    const rec = (from: string, to: string | null, direction: string, id = direction): TrainRecord =>
      ({ id, railway: 'odpt.Railway:Toei.Oedo', from: `odpt.Station:Toei.Oedo.${from}`, to: to && `odpt.Station:Toei.Oedo.${to}`, direction, number: '1', at: 0 })
    const f = new ServiceFinder(list)
    // A direction nobody has seen running: the station is right, the platform a guess, and not the same for both.
    const asleep = new ServiceFinder(list), one = asleep.find(rec('B', null, 'Inner'))!, other = asleep.find(rec('B', null, 'Outer'))!
    expect('at' in one && one.at).toBeTruthy()
    expect(one.service.track.id).not.toBe(other.service.track.id)
    // And it is said to be a guess, until the train is seen running.
    expect('guess' in one && one.guess).toBe(true)
    asleep.find(rec('A', 'B', 'Inner'))
    expect('guess' in asleep.find(rec('B', null, 'Inner'))!).toBe(false)
    // A stub that ends before the next station, and the track that goes there: the second.
    const long = { ...list[0], dir: 1 as const, stops: [{ station: st('B', 0).id, name: '', u: 10 }, { station: st('C', 0).id, name: '', u: list[0].track.length - 10 }] }
    const stub = { ...long, track: { ...long.track, length: 60 } }
    expect(new ServiceFinder([stub, long]).find(rec('B', 'C', 'Inner'))!.service).toBe(long)
    // A station that is not on this map: nothing.
    expect(f.find(rec('Z', null, 'Inner'))).toBeNull()
    const north = f.find(rec('A', 'B', 'Inner'))!, south = f.find(rec('C', 'B', 'Outer'))!
    expect(north.service.track.id).toBe('n'); expect(south.service.track.id).toBe('s')
    expect(north.service.proper && south.service.proper).toBe(true)
    expect(f.find(rec('B', null, 'Inner', 'another'))).toMatchObject({ service: north.service, at: 700 })
  })

  it('reads stations and forgets trains that left the feed', () => {
    expect(feedStations([{ 'owl:sameAs': 'a', 'odpt:railway': 'r', 'dc:title': 'X', 'geo:lat': 1, 'geo:long': 2 }, { 'owl:sameAs': 'b' }])).toEqual([{ id: 'a', railway: 'r', name: 'X', lat: 1, lon: 2 }])
    const src = trainSource('live', 'x')
    const one = (id: string, at: string) => ({ 'owl:sameAs': id, 'odpt:railway': 'r', 'odpt:fromStation': 'a', 'odpt:toStation': null, 'dc:date': at })
    const old = parseReadings([one('gone', '2026-12-26T05:00:00+09:00')], src, 0), now = parseReadings([one('here', '2026-12-26T05:02:00+09:00')], src, 0)
    expect(trainRecords([...old, ...now]).map((r) => [r.id, r.to])).toEqual([['here', null]])
  })
})
