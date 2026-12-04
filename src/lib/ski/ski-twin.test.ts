// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseSkiArea } from './ski-data'
import { normaliseLiftStatus } from '../layers/connectors/lift-status'
import {
  GRANDVALIRA_NDSI_URL, GRANDVALIRA_STATUS_URL, grandvaliraAnchor, itemLine, parseNdsiBounds, skiItems, snapshotDate, statusMaps,
} from './ski-twin'

const pub = (u: string) => JSON.parse(readFileSync(resolve(__dirname, '../../../public', u.replace(/^\//, '')), 'utf8')) as unknown
const area = parseSkiArea(pub('/models/ski/grandvalira-runs.geojson'), pub('/models/ski/grandvalira-lifts.geojson'), pub('/models/ski/grandvalira-peaks.geojson'))

describe('ski-twin helpers', () => {
  it('anchors the scene at Grandvalira, north up, at the origin', () => {
    const a = grandvaliraAnchor()
    expect(a.lat).toBeCloseTo(42.553, 3)
    expect(a.rotationDeg).toBe(0)
    expect(a.scene).toEqual({ x: 0, y: 0, z: 0 })
  })

  it('matches the shipped status snapshot to the OSM lifts and runs', () => {
    const status = normaliseLiftStatus(pub(GRANDVALIRA_STATUS_URL), 'grandvalira')
    expect(snapshotDate(status)).toBe('2026-12-04')
    const m = statusMaps(area, status)
    expect(m.matched.lifts).toBeGreaterThan(10)
    for (const id of m.lifts.keys()) expect(area.lifts.some((l) => l.id === id)).toBe(true)
  })

  it('lists named runs and lifts with a flyable line', () => {
    const items = skiItems(area)
    expect(items.some((i) => i.kind === 'run')).toBe(true)
    expect(items.some((i) => i.kind === 'lift')).toBe(true)
    const first = items[0]
    expect(itemLine(area, first.kind, first.id)!.length).toBeGreaterThanOrEqual(2)
    expect(itemLine(area, 'lift', 'nope')).toBeNull()
  })

  it('reads the NDSI bounds JSON from ndsi.py and finds the PNG beside it', () => {
    const o = parseNdsiBounds({ crs: 'EPSG:4326', bounds: [1.55, 42.5, 1.8, 42.62], date: '2026-12-01', attribution: 'Contains modified Copernicus Sentinel data' }, GRANDVALIRA_NDSI_URL)
    expect(o?.imageUrl).toBe('/models/ski/grandvalira-ndsi.png')
    expect(o?.bounds).toEqual([1.55, 42.5, 1.8, 42.62])
    expect(parseNdsiBounds({ bounds: [1, 2, 0, 3] }, GRANDVALIRA_NDSI_URL)).toBeNull()
    expect(parseNdsiBounds({ crs: 'EPSG:25831', bounds: [1, 2, 3, 4] }, GRANDVALIRA_NDSI_URL)).toBeNull()
    expect(parseNdsiBounds('<html>', GRANDVALIRA_NDSI_URL)).toBeNull()
  })
})
