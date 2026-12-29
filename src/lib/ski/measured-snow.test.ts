// The answer is the service's own, saved on 28 December 2026 with seven of its 85 points:
// the three of Reinswald, two nobody has looked at for years, one with no depth, one with no place.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isFresh, isSnowUrl, italianTime, measuringRecords, SNOW_KNOTS, SNOW_MAX_AGE_S, SNOW_SOURCE_ID, snowByHeight, snowDay, snowPoints, snowUrl, snowWhen } from './measured-snow'
import { deviceKey, parseReadings, type Binding } from '../twin/devices'
import { labelText, measuredWords } from '../twin/label-text'
import { bindingItems } from '../scene-explore/explore-items'
import { fetchDeviceSource } from '../twin/device-runner'

const answer = JSON.parse(readFileSync(resolve(__dirname, '__fixtures__/snow-points-2026-12-28.json'), 'utf8')) as { Items: Array<Record<string, unknown>> }
const BOTTOM = '0800905DB9362FFAA0DD46FCA1494BA2', TOP = '116107F2300B9524375385F18FB10F8A'
const source = { id: SNOW_SOURCE_ID, mapping: { listPath: '', idField: 'id', timeField: 'measured_at' } }
const NOW = Date.parse('2026-12-28T00:30:00+01:00'), H = 3_600_000
const read = (now = NOW) => parseReadings(answer, source, now)

describe('measured snow', () => {
  it('reads a page and the bare list a query by id gives as the same points', () => {
    expect(measuringRecords(answer)).toHaveLength(7)
    expect(measuringRecords(answer.Items)).toEqual(measuringRecords(answer))
    expect(measuringRecords(answer)![0]).toEqual({
      id: BOTTOM, name: 'Talstation Kabinenbahn Skigebiet Reinswald', depth_cm: 30, new_cm: 20, temperature_c: 4, last_snow: '2026-12-25',
      measured_at: '2026-12-27T06:54:40.563Z', altitude_m: 1570, lat: 46.68830108642578, lon: 11.42020034790039, licence: 'CC0',
    })
  })
  it('leaves every other answer to the mapping of its source', () => {
    for (const body of [null, 'x', [], {}, { Items: [] }, { Items: [{ Id: 'a' }] }, [{ Id: 'a', SnowHeight: '3' }], [1]]) expect(measuringRecords(body)).toBeNull()
  })
  it('takes the clock of Italy, winter and summer, wherever the reader is', () => {
    expect(italianTime('2026-12-27T07:54:40.563')).toBe(Date.parse('2026-12-27T06:54:40.563Z'))
    expect(italianTime('2026-07-01T07:54:00')).toBe(Date.parse('2026-07-01T05:54:00Z'))
    expect(italianTime('2026-03-29T03:30:00')).toBe(Date.parse('2026-03-29T01:30:00Z'))
    expect(italianTime('2026-12-27T07:54:40Z')).toBe(Date.parse('2026-12-27T07:54:40Z'))
    for (const bad of [null, '', 'yesterday', '0001-01-01T00:00:00']) expect(italianTime(bad)).toBeNull()
  })
  it('shows as current only what was told in the last 48 hours', () => {
    const { fresh, newestAt } = snowPoints(read(), NOW)
    expect(fresh.map((p) => [p.altM, p.depthCm])).toEqual([[1570, 30], [2130, 40], [2460, 40]])
    expect(newestAt).toBe(Date.parse('2026-12-27T06:54:40.563Z'))
    // Two days later nobody has been there: nothing is current, and the date of the last stays.
    const late = snowPoints(read(), NOW + 48 * H)
    expect(late.fresh).toEqual([])
    expect(late.newestAt).toBe(newestAt)
    expect(isFresh(NOW - SNOW_MAX_AGE_S * 1000, NOW)).toBe(true)
    expect(isFresh(NOW - SNOW_MAX_AGE_S * 1000 - 1, NOW)).toBe(false)
    expect(isFresh(0, NOW)).toBe(false)
  })
  it('never takes a missing depth for bare ground, nor a missing date for now', () => {
    const none = read().find((r) => r.props.find((p) => p.field === 'name')?.value === 'Pustertal Kiens')!
    expect(none.props.find((p) => p.field === 'depth_cm')?.value).toBeNull()
    const [undated] = parseReadings([{ ...answer.Items[0], LastUpdate: null }], source, NOW)
    expect(undated.at).toBe(0)
    expect(snowPoints([undated], NOW).fresh).toEqual([])
  })
  it('makes a depth for every height out of the points, and a snow line under the lowest', () => {
    const { fresh } = snowPoints(read(), NOW)
    // 30 cm at 1,570 m thin out at 5 cm for every 100 m: nothing at 970 m.
    expect(snowByHeight(fresh)).toEqual([{ altM: 970, cm: 0 }, { altM: 1570, cm: 30 }, { altM: 2130, cm: 40 }, { altM: 2460, cm: 40 }])
    // Bare below, deep above: the line is where the last bare point stands, and a steep loss is kept.
    expect(snowByHeight([{ altM: 1000, depthCm: 0 }, { altM: 2000, depthCm: 80 }])).toEqual([{ altM: 1000, cm: 0 }, { altM: 2000, cm: 80 }])
    expect(snowByHeight([{ altM: 1000, depthCm: 20 }, { altM: 1500, depthCm: 120 }])![0]).toEqual({ altM: 900, cm: 0 })
    expect(snowByHeight([{ altM: 1500, depthCm: 30 }])).toBeNull()
    expect(snowByHeight([{ altM: 1500, depthCm: 30 }, { altM: null, depthCm: 80 }])).toBeNull()
    expect(snowByHeight([1, 2, 3, 4, 5, 6].map((i) => ({ altM: i * 400, depthCm: i * 10 })))!.length).toBeLessThanOrEqual(SNOW_KNOTS)
  })
  it('writes day and hour of the place, whatever the clock of the reader', () => {
    const at = Date.parse('2026-12-27T06:54:40Z')
    expect(snowWhen(at, 'en-GB')).toBe('27 Dec, 07:54')
    expect(snowDay(at, 'es')).toBe('27 dic 2026')
  })
})

describe('the label of a measured value', () => {
  const b: Binding = { id: 'g', name: 'Gauge', sourceId: SNOW_SOURCE_ID, deviceId: BOTTOM, targets: [], rules: [], staleColor: '#8a9097', staleAfterS: SNOW_MAX_AGE_S, label: { field: 'depth_cm', unit: 'cm', measured: 'Europe/Rome' } }
  const en = JSON.parse(readFileSync(resolve(__dirname, '../../locales/en/viewer.json'), 'utf8')) as { explorer: { measured: Record<string, string> } }
  const words = measuredWords((k, o) => Object.entries(o ?? {}).reduce((s, [a, v]) => s.replace(`{{${a}}}`, v), en.explorer.measured[k.split('.').pop()!]), 'en-GB')
  const r = read().find((x) => x.deviceId === BOTTOM)!
  it('says that it was measured and when; once old, only the date', () => {
    expect(labelText(b, r, NOW, words)).toBe('30 cm · measured 27 Dec, 07:54')
    expect(labelText(b, r, NOW + 48 * H, words)).toBe('No recent measurement · last 27 Dec 2026')
    expect(labelText(b, { ...r, at: 0 }, NOW, words)).toBe('No recent measurement')
    expect(labelText(b, undefined, NOW, words)).toBe('—')
  })
  it('is the same in the explorer and the tour, which do not call it live', () => {
    const [row] = bindingItems([b], new Map([[deviceKey(SNOW_SOURCE_ID, BOTTOM), r]]), NOW + 48 * H, words)
    expect(row).toMatchObject({ measured: true, state: 'stale', value: 'No recent measurement · last 27 Dec 2026' })
  })
  it('leaves the other labels as they were', () => {
    expect(labelText({ ...b, label: { field: 'temperature_c' } }, r, NOW, words)).toBe('4')
  })
})

describe('asking for it', () => {
  const url = snowUrl([BOTTOM, TOP]), kept = new Map<string, string>()
  const src = { ...source, name: 'Snow', url, intervalS: 900, enabled: true }
  beforeEach(() => {
    kept.clear()
    vi.useFakeTimers({ now: NOW })
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v) } })
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  it('names the points and the fields it reads', () => {
    expect(isSnowUrl(url)).toBe(true)
    expect(isSnowUrl('https://tourism.opendatahub.com/v1/Weather/Measuringpoint/?pagesize=100')).toBe(true)
    expect(isSnowUrl('https://tourism.opendatahub.com/v1/Weather')).toBe(false)
    expect(url).toContain(`idlist=${BOTTOM},${TOP}`)
  })
  it('asks once in fifteen minutes, a page that is opened again included', async () => {
    const get = vi.fn(async () => new Response(JSON.stringify(answer.Items.slice(0, 2)), { status: 200 }))
    vi.stubGlobal('fetch', get)
    for (const min of [0, 1, 14]) {
      vi.setSystemTime(NOW + min * 60_000)
      const a = await fetchDeviceSource(src)
      expect(a.ok && parseReadings(a.body, src, 0).map((x) => x.deviceId)).toEqual([BOTTOM, TOP])
    }
    expect(get).toHaveBeenCalledTimes(1)
    vi.setSystemTime(NOW + 15 * 60_000)
    await fetchDeviceSource(src)
    expect(get).toHaveBeenCalledTimes(2)
  })
})
