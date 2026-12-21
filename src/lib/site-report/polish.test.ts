import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Provenance } from '../geo/elevation/types'
import { snczProvenance } from '../geo/flood-official/snczi'
import { gswProvenance } from '../geo/flood-official/jrc-gsw'
import { IgnWcsProvider, UserRasterProvider } from '../geo/elevation/providers'
import { buildSiteReport, type SiteReport } from './model'
import { composeSiteReport, textKey, type CanvasLike } from '../report/site-report-pdf'
import { humanUnit, withUnit } from './units'
import { mergeRoofsByGuid, roofCount, roofSun, type RoofInput } from './roof-sun'

const LOCALES = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th']
const geo = (l: string): Record<string, unknown> => JSON.parse(readFileSync(join(__dirname, '../../locales', l, 'geo.json'), 'utf8'))
const at = (o: unknown, key: string): unknown => key.split('.').reduce<unknown>((x, k) => (x && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined), o)

/** i18next-like t over one locale file that records the keys it could not find. */
function makeT(l: string, missing: Set<string>) {
  const j = geo(l)
  return (key: string, vars?: Record<string, unknown>): string => {
    const v = at(j, key)
    if (typeof v !== 'string') { missing.add(key); return vars && 'defaultValue' in vars ? String(vars.defaultValue) : key }
    return v.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars?.[k] ?? ''))
  }
}

const fakeCanvas = (w: number, h: number): CanvasLike => {
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (o, k) => (k === 'measureText' ? (s: string) => ({ width: s.length * 10 }) : k in o ? o[k] : () => undefined),
    set: (o, k, v) => { o[k] = v; return true },
  }) as unknown as CanvasRenderingContext2D
  return { width: w, height: h, getContext: () => ctx, toBlob: (cb) => cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' })) }
}

function realReport(grid: Provenance): SiteReport {
  const now = new Date('2026-12-01T10:00:00Z')
  const ring: Array<Array<[number, number]>> = [[[-0.418, 39.428], [-0.417, 39.428], [-0.417, 39.429], [-0.418, 39.429]]]
  return buildSiteReport({
    createdAt: now, appVersion: 't',
    model: { name: 'm.ifc', siteGuid: '0jpXMOmebLghOdW6M8ShtA', georef: { lat: 39.4285, lon: -0.4175, source: 'manual' } },
    inputs: { platformZ: null, profileBearingDeg: 90, profileLengthM: 120, demSourceId: 'ign-mdt' },
    footprint: { polygon4326: ring, areaM2: 900, method: 'projected-outline' },
    terrain: { grid, cutFill: null, slope: null, profile: null, contours: null },
    floodOfficial: {
      flood: { status: 'ok', rows: [], provenance: snczProvenance(now, 0.6) } as never,
      gsw: { maxPct: 0, meanPct: 0, provenance: gswProvenance(now, 15) } as never,
    },
    simulated: { flood: false, hazard: false },
  })
}

const ign = new IgnWcsProvider().meta
const ignProv: Provenance = {
  sourceId: ign.id, sourceLabel: ign.label, licence: ign.licence, attribution: ign.attribution, retrievedAt: '2026-12-01T10:00:00Z',
  sourceDate: ign.date, resolutionM: 5, crs: 25830, verticalDatum: ign.verticalDatum, surface: 'DTM', method: 'WCS 2.0.1 GetCoverage, bilinear resample',
  limitations: ['Orthometric heights (REDNAP); Canaries and Balearics use their local datums'], label: 'official',
}
const user = new UserRasterProvider(new Blob([]), {}).meta
const userProv: Provenance = {
  ...ignProv, sourceId: user.id, sourceLabel: user.label, licence: user.licence, attribution: user.attribution, sourceDate: user.date,
  verticalDatum: 'unknown', label: 'dem-derived', method: 'GeoTIFF window read, bilinear resample',
  limitations: ['Coverage: 8.0% of the patch, 100% of the model footprint; Terrarium elsewhere (shifted -0.9 m to meet it, blended over 250 m)'],
}

describe('site report PDF speaks the reader\'s language', () => {
  for (const grid of [ignProv, userProv]) {
    it(`every provenance text of a real ${grid.sourceId} + SNCZI + JRC report has a key in all 10 locales`, async () => {
      for (const l of LOCALES) {
        const missing = new Set<string>()
        await composeSiteReport({ report: realReport(grid), locale: l, t: makeT(l, missing), makeCanvas: fakeCanvas })
        expect([...missing].filter((k) => k.startsWith("siteReport.")).join(' | '), l).toBe('')
      }
    })
  }
  it('no leftover English in the Spanish text layer', async () => {
    const missing = new Set<string>()
    const blob = await composeSiteReport({ report: realReport(userProv), locale: 'es', t: makeT('es', missing), makeCanvas: fakeCanvas })
    const pdf = new TextDecoder('latin1').decode(new Uint8Array(await blob.arrayBuffer()))
    const hex = (x: string) => Array.from(x, (c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase()
    for (const en of ['unknown', 'not stated by the service', 'Free use with attribution', 'Source: EC JRC', 'of the patch', 'User-supplied']) {
      expect(pdf.includes(hex(en)), en).toBe(false)
    }
    expect(pdf).toContain(hex('Uso libre con atribución'))
  })
  it('a negative number keeps its sign in the template', () => {
    expect(textKey('shifted -0.9 m').vars.n0).toBe('-0.9')
    expect(textKey('MDT05 / 2011-2015').vars).toEqual({ n0: '05', n1: '2011', n2: '2015' })
  })
})

describe('human units', () => {
  const t = makeT('es', new Set())
  it('maps machine units to readable, localised ones', () => {
    expect(humanUnit('deg', t)).toBe('°')
    expect(humanUnit('m3', t)).toBe('m³')
    expect(humanUnit('m2', t)).toBe('m²')
    expect(humanUnit('h/yr', t)).toBe('h/año')
    expect(humanUnit('kWh/m2/yr', t)).toBe('kWh/m²·año')
    expect(humanUnit('count', t)).toBe('')
    expect(withUnit('7,27', 'deg', t)).toBe('7,27°')
    expect(withUnit('50.498', 'm3', t)).toBe('50.498 m³')
  })
  it('every locale has the two unit keys', () => {
    for (const l of LOCALES) for (const k of ['hoursPerYear', 'kwhPerM2Year']) expect(typeof at(geo(l), `siteReport.unit.${k}`), l).toBe('string')
  })
})

describe('sun per roof: one row group per roof GUID', () => {
  const plane = (u: number, a: number) => ({ e: 0, n: -Math.sqrt(1 - u * u), u, areaM2: a })
  it('pools items sharing a GUID and sums planes with the same normal', () => {
    const list: RoofInput[] = [
      { guid: 'A', name: 'Roof A', ifcClass: 'IFCROOF', planes: [plane(0.9, 10)] },
      { guid: 'A', name: '', ifcClass: 'IFCSLAB', planes: [plane(0.9, 5), plane(1, 2)] },
      { guid: 'B', name: 'B', ifcClass: 'IFCSLAB', planes: [plane(1, 40)] },
    ]
    const m = mergeRoofsByGuid(list)
    expect(m.map((r) => r.guid)).toEqual(['B', 'A'])
    const a = m.find((r) => r.guid === 'A')!
    expect(a.ifcClass).toBe('IFCROOF')
    expect(a.planes.length).toBe(2)
    expect(a.planes.reduce((s, p) => s + p.areaM2, 0)).toBe(17)
  })
  it('17 roofs give 17 roofs in the card, not their 136 rows', () => {
    const roofs: RoofInput[] = Array.from({ length: 17 }, (_, i) => ({ guid: `G${i}`, name: '', ifcClass: 'IFCROOF', planes: [plane(1, 10 + i)] }))
    const res = roofSun(roofs, { stepDeg: 10, elevDeg: new Float32Array(36) } as never, 39.43, -0.42, 2025, null)
    const r = buildSiteReport({
      appVersion: 't', model: { name: 'm', siteGuid: null, georef: { lat: 39.43, lon: -0.42, source: 'manual' } },
      inputs: { platformZ: null, profileBearingDeg: 0, profileLengthM: 100, demSourceId: 'auto' },
      footprint: { polygon4326: [], areaM2: 0, method: 'aabb' }, solarRoofs: res, simulated: { flood: false, hazard: false },
    })
    expect(r.sections.solarRoofs.rows.length).toBe(136)
    expect(roofCount(r.sections.solarRoofs.rows)).toBe(17)
  })
})

describe('footprint basis is stated', () => {
  it('ground floor, whole plan or bounding box', async () => {
    const { footprintBasis } = await import('./model')
    expect(footprintBasis({ method: 'projected-outline' })).toBe('ground-floor')
    expect(footprintBasis({ method: 'projected-outline', reason: 'ground band only 12 m² of 900 m²: plan of the whole model used' })).toBe('whole-plan')
    expect(footprintBasis({ method: 'aabb' })).toBe('bbox')
    expect(realReport(ignProv).footprint.basis).toBe('ground-floor')
  })
})

describe('map comes back after a reload', () => {
  it('only for a project saved on the map, in the full viewer, with consent', async () => {
    const { shouldRestoreSiteMap } = await import('./project-store')
    const base = { saved: { mapOn: true }, consentGiven: true, mapMode: 'off', embedded: false, clientMode: false, safeMapSession: false }
    expect(shouldRestoreSiteMap(base)).toBe(true)
    expect(shouldRestoreSiteMap({ ...base, saved: null })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, appleTouch: true })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, saved: { mapOn: false } })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, consentGiven: false })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, embedded: true })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, clientMode: true })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, safeMapSession: true })).toBe(false)
    expect(shouldRestoreSiteMap({ ...base, mapMode: 'starting' })).toBe(false)
  })
  it('turning the map off clears the wish', async () => {
    const { saveSiteProject, setSiteProjectMapOn, loadSiteProject } = await import('./project-store')
    const m = new Map<string, unknown>()
    const kv = { get: async (k: string) => m.get(k), put: async (k: string, v: unknown) => { m.set(k, v) }, delete: async (k: string) => { m.delete(k) } }
    await saveSiteProject({ key: 'k', savedAt: 'x', report: realReport(ignProv), dem: null, inputs: { platformZ: null, bearingDeg: 90, lengthM: 120 }, mapOn: true }, kv)
    await setSiteProjectMapOn('k', false, kv)
    expect((await loadSiteProject('k', kv))?.mapOn).toBe(false)
  })
})
