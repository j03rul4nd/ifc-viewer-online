import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  aspectFactor, aspectFromGradient, blendSnowDepth, bpaBands, bpaLevelAt, bpaRose, normaliseBpa, openMeteoSnowUrl,
  parseOpenMeteoSnow, parseSnowQuality, profileDepthAt, snowCellRgb, snowRgb, stationDepthAt, FRESH_MIN_CM,
} from './ski-snow'
import { snowCellRgba } from './ski-snow-layer'
import {
  createPoller, liveMode, normaliseLiveSnow, normaliseLiveStatus, sectorCounters, sectorOfEntry, SkiLiveSource, statusCounters,
  type PollDoc,
} from './ski-live-source'
import { frameIndexAt, parseRainViewer, parseServerFrames, tilesFor } from './ski-radar'

const fixture = JSON.parse(readFileSync(resolve(__dirname, '../../../public/models/ski/grandvalira-status-2026-12-04.json'), 'utf8'))

describe('snow blending', () => {
  const station = { minCm: 25, maxCm: 215 }
  it('interpolates the station min/max over elevation and clamps outside', () => {
    expect(stationDepthAt(1710, station)).toBe(25)
    expect(stationDepthAt(2640, station)).toBe(215)
    expect(stationDepthAt(2175, station)).toBeCloseTo(120)
    expect(stationDepthAt(1000, station)).toBe(25)
    expect(stationDepthAt(3000, station)).toBe(215)
  })
  it('interpolates a model profile piecewise', () => {
    const p = [{ elevM: 2500, depthCm: 100 }, { elevM: 1700, depthCm: 20 }]
    expect(profileDepthAt(2100, p)).toBeCloseTo(60)
    expect(profileDepthAt(1000, p)).toBe(20)
    expect(profileDepthAt(2100, [])).toBeNull()
  })
  it('blends station 60 % with model 40 %, and falls back to either', () => {
    const p = [{ elevM: 1710, depthCm: 75 }, { elevM: 2640, depthCm: 75 }]
    expect(blendSnowDepth(1710, null, station, p)).toBeCloseTo(0.6 * 25 + 0.4 * 75)
    expect(blendSnowDepth(1710, null, station, null)).toBe(25)
    expect(blendSnowDepth(1710, null, null, p)).toBe(75)
    expect(blendSnowDepth(1710, null, null, null)).toBeNull()
  })
  it('north faces keep more snow than south faces', () => {
    expect(aspectFactor(0)).toBeCloseTo(1.15)
    expect(aspectFactor(180)).toBeCloseTo(0.85)
    expect(aspectFactor(null)).toBe(1)
    const n = blendSnowDepth(2200, 0, station, null)!; const s = blendSnowDepth(2200, 180, station, null)!
    expect(n).toBeGreaterThan(s)
  })
  it('reads the downhill aspect from height gradients', () => {
    // Height rises to the south → the slope faces north.
    expect(aspectFromGradient(0, -0.5)).toBeCloseTo(0)
    expect(aspectFromGradient(-0.5, 0)).toBeCloseTo(90)
    expect(aspectFromGradient(0, 0)).toBeNull()
  })
  it('runs the depth scale from orange (thin) to purple (deep) and highlights fresh snow', () => {
    expect(snowRgb(0)).toEqual([0xb3, 0x58, 0x06])
    expect(snowRgb(500)).toEqual([0x54, 0x27, 0x88])
    const mid = snowRgb(75)
    expect(mid[0]).toBeGreaterThan(0xd8 - 1)
    expect(snowCellRgb(100, FRESH_MIN_CM)).not.toEqual(snowRgb(100))
    expect(snowCellRgb(100, 1)).toEqual(snowRgb(100))
    expect(snowCellRgba(2000, null, { mode: 'depth', station: null, profile: null })[3]).toBe(0)
  })
  it('parses snow quality words in several languages', () => {
    expect(parseSnowQuality('Neu pols')).toBe('powder')
    expect(parseSnowQuality('Nieve primavera')).toBe('spring')
    expect(parseSnowQuality('neu dura i glaçada')).toBe('hard')
    expect(parseSnowQuality('Neige humide')).toBe('wet')
    expect(parseSnowQuality('')).toBeNull()
  })
  it('builds the Open-Meteo ICON-EU snow profile at a time', () => {
    const url = openMeteoSnowUrl(42.55, 1.67, [1700, 2500])
    expect(url).toContain('models=icon_eu')
    expect(url).toContain('elevation=1700%2C2500')
    const hours = ['2026-12-04T10:00', '2026-12-04T11:00', '2026-12-04T12:00']
    const json = [
      { elevation: 1700, hourly: { time: hours, snow_depth: [0.1, 0.12, 0.15], snowfall: [1, 2, 3] } },
      { elevation: 2500, hourly: { time: hours, snow_depth: [0.8, 0.9, 1.0], snowfall: [2, 2, 2] } },
    ]
    const p = parseOpenMeteoSnow(json, [1700, 2500], new Date('2026-12-04T12:10:00Z'))
    expect(p).toHaveLength(2)
    expect(p[0].depthCm).toBeCloseTo(15)
    expect(p[1]).toMatchObject({ elevM: 2500, depthCm: 100, fresh24hCm: 6 })
  })
})

describe('avalanche danger (BPA)', () => {
  const b = normaliseBpa({ level: 2, byAltitude: [{ fromM: 2200, level: 3, aspects: ['n', 'NE', 'NW'] }, { toM: 1800, level: 1 }] })!
  it('normalises loose bulletins and rejects bad levels', () => {
    expect(b.byAltitude).toHaveLength(2)
    expect(b.byAltitude![0].aspects).toEqual(['N', 'NE', 'NW'])
    expect(normaliseBpa({ level: 7 })).toBeNull()
    expect(normaliseBpa({ level: '4' })).toEqual({ level: 4 })
  })
  it('gives the level by elevation and aspect', () => {
    expect(bpaLevelAt(b, 1500)).toBe(1)
    expect(bpaLevelAt(b, 2000)).toBe(2)
    expect(bpaLevelAt(b, 2400)).toBe(3)
    expect(bpaLevelAt(b, 2400, 'S')).toBe(2)
    expect(bpaLevelAt(b, 2400, 'N')).toBe(3)
  })
  it('splits into contiguous bands and an aspect rose', () => {
    expect(bpaBands(b, 1000, 3000)).toEqual([
      { fromM: 1000, toM: 1800, level: 1 },
      { fromM: 1800, toM: 2200, level: 2 },
      { fromM: 2200, toM: 3000, level: 3 },
    ])
    const rose = bpaRose(b)
    expect(rose.N).toBe(3); expect(rose.S).toBe(2)
    expect(snowCellRgba(2400, 0, { mode: 'avalanche', station: null, profile: null, bpa: b })[0]).toBe(0xff)
  })
})

describe('status counters', () => {
  const s = normaliseLiveStatus(fixture)
  it('counts the shipped snapshot like the resort counters', () => {
    const c = statusCounters(s)
    expect(c.runsTotal).toBe(142); expect(c.liftsTotal).toBe(73)
    expect(c.runsOpen).toBe(fixture.counters['slopes-progress'].open)
    expect(c.liftsOpen).toBe(fixture.counters['facilities-progress'].open)
  })
  it('splits per sector (Peretol into Grau Roig, El Pas → Pas de la Casa)', () => {
    expect(sectorOfEntry('peretol:x')).toBe('grau-roig')
    expect(sectorOfEntry('el-pas-de-la-casa:x')).toBe('pas-de-la-casa')
    expect(sectorOfEntry('nowhere:x')).toBeNull()
    const per = sectorCounters(s)
    const sum = Object.values(per).reduce((n, c) => n + c.liftsTotal, 0)
    expect(sum).toBe(73)
    expect(per['pas-de-la-casa'].liftsOpen).toBe(fixture.counters['facilities-progress_el-pas-de-la-casa'].open)
  })
  it('keeps resort snow min/max and parses the snow bulletin', () => {
    expect(normaliseLiveStatus({ ...fixture, snow: { minCm: 25, maxCm: 215 } }).snow).toEqual({ minCm: 25, maxCm: 215 })
    const sn = normaliseLiveSnow({ bpa: { level: 3 }, depthCm: 120, quality: 'Neu pols', fresh24hCm: 20, updatedAt: '2026-12-05T06:00:00Z' })
    expect(sn).toMatchObject({ bpa: { level: 3 }, depthCm: 120, quality: 'powder', fresh24hCm: 20 })
  })
})

describe('live source', () => {
  it('uses our server only on Pro, the demo on our scene, else off', () => {
    expect(liveMode({ serverUrl: 'http://x', plan: 'pro', demo: false })).toBe('server')
    expect(liveMode({ serverUrl: 'http://x', plan: 'free', demo: true })).toBe('demo')
    expect(liveMode({ serverUrl: null, plan: 'pro', demo: false })).toBe('off')
  })
  it('marks the demo status as a snapshot and calls server endpoints', async () => {
    const calls: string[] = []
    const f = (async (u: string) => { calls.push(u); return new Response(JSON.stringify(fixture)) }) as unknown as typeof fetch
    const demo = await new SkiLiveSource({ mode: 'demo', fetchImpl: f }).status()
    expect(demo.snapshot).toBe(true)
    const srv = await new SkiLiveSource({ mode: 'server', serverUrl: 'http://s', fetchImpl: f }).status()
    expect(srv.snapshot).toBe(false)
    expect(calls).toContain('http://s/ski/live/status')
    const f2 = (async (u: string) => { calls.push(u); return new Response(JSON.stringify([fixture])) }) as unknown as typeof fetch
    await new SkiLiveSource({ mode: 'server', serverUrl: 'http://s', fetchImpl: f2 }).status(new Date(Date.now() - 6 * 3600_000))
    expect(calls.some((c) => c.startsWith('http://s/ski/live/status/history?from='))).toBe(true)
  })
})

describe('polling pauses while the tab is hidden', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  function fakeDoc(hidden = false) {
    let fn: (() => void) | null = null
    const d: PollDoc & { set(h: boolean): void } = {
      hidden,
      addEventListener: (_t, f) => { fn = f },
      removeEventListener: () => { fn = null },
      set(h) { d.hidden = h; fn?.() },
    }
    return d
  }
  it('ticks every interval, stops while hidden, refreshes when stale on return', () => {
    const doc = fakeDoc()
    const task = vi.fn()
    const p = createPoller(task, 1000, doc)
    expect(task).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(task).toHaveBeenCalledTimes(2)
    doc.set(true)
    vi.advanceTimersByTime(5000)
    expect(task).toHaveBeenCalledTimes(2)
    doc.set(false)
    expect(task).toHaveBeenCalledTimes(3)
    p.stop()
    vi.advanceTimersByTime(5000)
    expect(task).toHaveBeenCalledTimes(3)
  })
  it('does not reload a fresh value when the tab shows again', () => {
    const doc = fakeDoc()
    const task = vi.fn()
    createPoller(task, 1000, doc)
    doc.set(true); vi.advanceTimersByTime(200); doc.set(false)
    expect(task).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(800)
    expect(task).toHaveBeenCalledTimes(2)
  })
  it('waits for a hidden tab before the first load', () => {
    const doc = fakeDoc(true)
    const task = vi.fn()
    createPoller(task, 1000, doc)
    expect(task).not.toHaveBeenCalled()
    doc.set(false)
    expect(task).toHaveBeenCalledTimes(1)
  })
})

describe('radar frames', () => {
  const now = Date.parse('2026-12-05T12:00:00Z')
  it('keeps RainViewer past frames of the last 2 h, oldest first', () => {
    const json = { host: 'https://tc.example', radar: { past: [
      { time: now / 1000 - 600, path: '/v2/radar/b' },
      { time: now / 1000 - 3 * 3600, path: '/v2/radar/old' },
      { time: now / 1000 - 1200, path: '/v2/radar/a' },
    ] } }
    const r = parseRainViewer(json, now)
    expect(r.frames.map((f) => f.url)).toEqual([
      'https://tc.example/v2/radar/a/256/{z}/{x}/{y}/2/1_1.png',
      'https://tc.example/v2/radar/b/256/{z}/{x}/{y}/2/1_1.png',
    ])
    expect(r.attribution).toMatch(/RainViewer/)
  })
  it('parses server frames and picks the frame at a time', () => {
    const r = parseServerFrames({ bounds: [1, 42, 2, 43], frames: [{ t: '2026-12-05T11:50:00Z' }, { t: '2026-12-05T11:40:00Z' }] }, 'http://s/ski/wx/radar/frame/')
    expect(r.frames).toHaveLength(2)
    expect(r.frames[0].url).toBe('http://s/ski/wx/radar/frame/2026-12-05T11%3A40%3A00Z.png')
    expect(frameIndexAt(r.frames, new Date('2026-12-05T11:45:00Z'))).toBe(0)
    expect(frameIndexAt(r.frames, new Date(now))).toBe(1)
    expect(frameIndexAt([], new Date(now))).toBe(-1)
  })
  it('covers Grandvalira with one tile at zoom 7', () => {
    expect(tilesFor([1.55, 42.5, 1.78, 42.62], 7)).toHaveLength(1)
  })
})
