import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { siteMayBeCentre, exportToolString, OUR_PREPROCESSOR, SITE_ORIGIN_MARK } from './site-convention'
import { stampIfcHeader } from '../ifc-header'
import { isOurExportBuffer } from '../benchmark-guard'
import { runGeorefLadder } from './georef-ladder'
import { placementFromExtraction, siteCoordinatesFor } from './placement'

const file = (tool: string): Uint8Array => new TextEncoder().encode(
  `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((''),'2;1');\nFILE_NAME('a.ifc','2026-10-01T00:00:00',(''),(''),'${tool}','Revit','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;`)
const OLD = file(`${OUR_PREPROCESSOR} 1.0`), FOREIGN = file('EDM 5.0'), NEW = file(`${OUR_PREPROCESSOR} 1.1 ${SITE_ORIGIN_MARK}`)
const TOOL = `${OUR_PREPROCESSOR} 1.1`
/** The file as the export worker signs it. */
const exported = (from: Uint8Array, saved: boolean): Uint8Array =>
  stampIfcHeader(from, { preprocessorVersion: exportToolString(TOOL, from, saved) })

describe('site convention · which files may carry the centre', () => {
  it('only an export of ours without the mark', () => {
    expect([OLD, FOREIGN, NEW].map(siteMayBeCentre)).toEqual([true, false, false])
  })
  it('a file without a header is nobody’s', () => {
    expect(siteMayBeCentre(new Uint8Array([1, 2, 3]))).toBe(false)
  })
  it('exporting keeps what the file means, and saving the location settles it', () => {
    expect(siteMayBeCentre(exported(OLD, false))).toBe(true)
    expect(siteMayBeCentre(exported(OLD, true))).toBe(false)
    expect(siteMayBeCentre(exported(FOREIGN, false))).toBe(false)
    expect(siteMayBeCentre(exported(exported(FOREIGN, false), false))).toBe(false)
  })
  it('a marked export is still recognised as ours', () => {
    expect(isOurExportBuffer(exported(FOREIGN, false).slice().buffer as ArrayBuffer)).toBe(true)
  })
})

describe('site convention · where the model lands', () => {
  // Vienna: the centre is 3.51 m east and 18.52 m north of the origin.
  const bounds = { center: { x: 3.51, y: 5, z: -18.52 }, size: { x: 36, y: 12, z: 37 } }
  const site = { refLatitude: [48, 14, 21, 681555], refLongitude: [16, 25, 58, 549550], refElevation: null, expressId: 1 }
  const place = (bytes: Uint8Array): { lat: number; lon: number } => {
    const r = placementFromExtraction(runGeorefLadder({
      mapConversion: null, epsetConversion: null, site, trueNorth: null, siteMayBeCentre: siteMayBeCentre(bytes),
    }), bounds)
    if (!r.ok) throw r.error
    return r.value
  }
  it('an old export stays exactly where its author put it', () => {
    expect(place(OLD).lat).toBeCloseTo(48.2393560, 6)
    expect(place(OLD).lon).toBeCloseTo(16.4329304, 6)
  })
  it('any other file is placed by its origin, 18.5 m further north here', () => {
    for (const f of [FOREIGN, NEW]) expect((place(f).lat - place(OLD).lat) * 111_200).toBeCloseTo(18.5, 0)
  })
  it('opened old, saved new: same place', () => {
    const at = place(OLD), w = siteCoordinatesFor(at, bounds, 0)
    const back = placementFromExtraction({ ...runGeorefLadder({ mapConversion: null, epsetConversion: null, site, trueNorth: null }), lat: w.lat, lon: w.lon }, bounds)
    expect(back.ok && Math.abs(back.value.lat - at.lat) < 1e-8 && Math.abs(back.value.lon - at.lon) < 1e-8).toBe(true)
  })
})

describe('site convention · the Vielha sample', () => {
  it('stands where its pages photographed it', () => {
    const text = readFileSync(resolve(__dirname, '../../../public/models/fzk-haus/AC20-FZK-Haus-vielha.ifc'), 'latin1')
    const [, la, lo] = text.match(/=\s*IFCSITE\(.*?\((\d+,\d+,\d+,\d+)\),\((\d+,\d+,\d+,\d+)\)/)!
    const n = (s: string): number[] => s.split(',').map(Number)
    const r = placementFromExtraction(runGeorefLadder({ mapConversion: null, epsetConversion: null, trueNorth: { x: 0.766044443119, y: 0.642787609687 }, site: { refLatitude: n(la), refLongitude: n(lo), refElevation: 1000 } }),
      { center: { x: 6, y: 3, z: -5 }, size: { x: 13, y: 6, z: 11 } })
    expect(r.ok).toBe(true)
    if (r.ok) { expect(r.value.lat).toBeCloseTo(42.69914, 5); expect(r.value.lon).toBeCloseTo(0.79765, 5) }
  })
})
