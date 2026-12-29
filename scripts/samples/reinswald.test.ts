// The two files of Reinswald and their scene, read as text: what the map, the twin and the
// words on screen lean on must stay in them. Written by build-ski-base-station.py,
// build-snow-gauge-top.py and reinswald-scene.py.
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isSnowUrl, SNOW_SOURCE_ID } from '../../src/lib/ski/measured-snow'
import ground from './reinswald-ground.json'

const at = (p: string): string => path.join(process.cwd(), 'public', p)
const read = (p: string): string => readFileSync(at(p), 'utf8')
const STATION = 'models/ski/reinswald-gondola-station.ifc', TOP = 'models/ski/reinswald-snow-gauge-top.ifc'
const station = read(STATION), top = read(TOP)
const count = (ifc: string, cls: string): number => (ifc.match(new RegExp(`=${cls}\\(`, 'g')) ?? []).length
const scene = JSON.parse(read('scenes/reinswald-gondola.scene.json'))
const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']

describe('the station of Reinswald', () => {
  it('stands where the mapped gondola starts, on the grid of its country, turned to its line', () => {
    expect(station).toMatch(/FILE_SCHEMA\(\('IFC4X3/)
    expect(station).toContain('EPSG:25832')
    const m = station.match(/=IFCMAPCONVERSION\([^,]*,[^,]*,([\d.-]+),([\d.-]+),[\d.-]+,([\d.-]+),([\d.-]+)/)!
    expect(Number(m[1])).toBeGreaterThan(685_000); expect(Number(m[1])).toBeLessThan(685_400)
    expect(Number(m[2])).toBeGreaterThan(5_173_000); expect(Number(m[2])).toBeLessThan(5_174_000)
    // Up the valley side to the east north east.
    expect(Math.atan2(Number(m[3]), Number(m[4])) * 180 / Math.PI).toBeCloseTo(61.1, 0)
    expect(station).toContain('w28167475')
  })
  it('has what makes it work, once each, with the property sets of the standard', () => {
    expect(station.match(/=IFCTRANSPORTELEMENT\([^;]*'Drive wheel'[^;]*\.HAULINGGEAR\.\)/g)).toHaveLength(1)
    expect(count(station, 'IFCELECTRICMOTOR')).toBe(1)
    expect(count(station, 'IFCSIGNAL')).toBe(9)
    expect(station.match(/=IFCSENSOR\(.*\.SNOWDEPTHSENSOR\.\)/g)).toHaveLength(1)
    expect(station.match(/=IFCSENSOR\(.*\.WINDSENSOR\.\)/g)).toHaveLength(1)
    for (const p of ['Pset_ElectricMotorTypeCommon', 'Pset_ElectricalDeviceCommon', 'Pset_SensorTypeSnowSensor', 'Pset_DoorTypeTurnstile', 'Pset_TransportElementCommon']) expect(station).toContain(`'${p}'`)
  })
  it('says that it is invented, and holds no depth', () => {
    for (const f of [station, top]) {
      expect(f).toContain('IFCVO_Provenance'); expect(f).toMatch(/invented/)
      expect(f).toMatch(/Not in this file: a depth without its date says nothing/)
      expect(f).not.toMatch(/IFCSNOWDEPTH|'SnowDepth'/)
    }
  })
  it('gives every rooted thing an id of its own, in both files', () => {
    const ids = [station, top].flatMap((f) => [...f.matchAll(/=IFC\w+\('([0-9A-Za-z_$]{22})',#/g)].map((m) => m[1]))
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('weighs little', () => { for (const f of [STATION, TOP]) expect(statSync(at(f)).size).toBeLessThan(2e6) })
})

describe('the two gauges', () => {
  it('have a scale of twenty fields and the point they stand for', () => {
    for (const [f, tag, point] of [[station, 'valley', ground.valley_point[1]], [top, 'top', ground.top.point[1]]] as const) {
      expect(f.match(new RegExp(`'Snow scale ${tag}, \\d+-\\d+ cm'`, 'g'))).toHaveLength(20)
      expect(f).toContain(String(point))
    }
  })
  it('stands clear of the top of the lift, or the map would take its station away', () => {
    const k = 111_132, dn = (ground.top.lat - 46.6954214) * k, de = (ground.top.lon - 11.4407587) * k * Math.cos(46.7 * Math.PI / 180)
    expect(Math.hypot(dn, de)).toBeGreaterThan(27); expect(Math.hypot(dn, de)).toBeLessThan(70)
  })
})

describe('its scene', () => {
  it('keeps what is simulated and what is measured apart', () => {
    const src = new Map<string, { url: string; name: string; intervalS: number }>(scene.twin.sources.map((s: { id: string }) => [s.id, s]))
    expect(isSnowUrl(src.get(SNOW_SOURCE_ID)!.url)).toBe(true)
    expect(src.get(SNOW_SOURCE_ID)!.intervalS).toBeGreaterThanOrEqual(900)
    expect(src.get(SNOW_SOURCE_ID)!.name).toMatch(/measured/)
    for (const b of scene.twin.bindings) {
      const snow = b.sourceId === SNOW_SOURCE_ID, names = b.rules.flatMap((r: { name: string }) => r.name)
      if (snow) { expect(names.join()).not.toMatch(/simul/i); expect(b.staleAfterS).toBe(48 * 3600) } else { expect(src.get(b.sourceId)!.url).toBe('sim:ski-day'); for (const n of names) expect(n).toMatch(/simulated/) }
    }
  })
  it('paints parts that are in the files, and each part once', () => {
    const all = scene.twin.bindings.flatMap((b: { targets: Array<{ globalId: string }> }) => b.targets.map((t) => t.globalId))
    expect(new Set(all).size).toBe(all.length)
    for (const id of all) expect(station.includes(`'${id}'`) || top.includes(`'${id}'`)).toBe(true)
  })
  it('fills a field of the scale from its middle on: 30 cm are three fields', () => {
    const full = (cm: number): number => scene.twin.bindings.filter((b: { id: string; part?: boolean; rules: Array<{ filters: Array<{ value: number }> }> }) => b.part && b.id.startsWith('snow-valley') && cm >= b.rules[0].filters[0].value).length
    expect([0, 4, 30, 34, 36, 200, 260].map(full)).toEqual([0, 0, 3, 3, 4, 20, 20])
  })
  it('names no depth in its words, and speaks ten languages', () => {
    expect(scene.story.steps).toHaveLength(7)
    for (const s of scene.story.steps) for (const f of [s.title, s.text]) {
      for (const l of LANGS) expect(typeof f[l]).toBe('string')
      for (const v of Object.values(f)) expect(v).not.toMatch(/\d\s?cm\b/)
    }
    const ids = new Set(scene.twin.bindings.map((b: { id: string }) => b.id))
    for (const s of scene.story.steps) if (s.binding) expect(ids.has(s.binding)).toBe(true)
  })
})
