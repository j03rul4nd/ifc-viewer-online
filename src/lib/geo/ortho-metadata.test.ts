import { describe, it, expect } from 'vitest'
import {
  parsePnoaFeatureInfo, parseIcgcLatestYear, fetchOrthoInfo, orthoLabel, orthoProvenanceSource,
  orthoOffsetPx, pnoaFeatureInfoUrl, ORTHO_CLASS,
} from './ortho-metadata'
import { orthoSourceAt, squareRasterPlan, PNOA } from './basemap/raster-sources'
import { squareSource } from './terrain-detail-layer'

const PNOA_HTML = `<html><body><table><tr><th>Fecha (a&ntilde;o-mes)</th><td>2024-07</td></tr>
<tr><th>Resolución</th><td>0.25 m</td></tr><tr><th>Ortoimagen verdadera</th><td>NO</td></tr></table></body></html>`

describe('ortho provider by coverage', () => {
  it('Barcelona → ICGC, Madrid → PNOA, Paris → none, Zaragoza → PNOA', () => {
    expect(orthoSourceAt(2.17, 41.39)?.id).toBe('icgc')
    expect(orthoSourceAt(-3.7, 40.42)?.id).toBe('pnoa')
    expect(orthoSourceAt(2.35, 48.86)).toBeNull()
    expect(orthoSourceAt(-0.88, 41.65)?.id).toBe('pnoa')
  })
  it('a square in Catalonia is painted from ICGC; other sources unchanged', () => {
    const bcn = { cx: 2.17 / 360, cy: Math.log(Math.tan(Math.PI / 4 + (41.39 * Math.PI) / 360)) / (2 * Math.PI) }
    expect(squareSource('pnoa', bcn).id).toBe('icgc')
    expect(squareSource('cadastre', bcn).id).toBe('cadastre')
  })
  it('a constrained level cap lowers the WMTS level', () => {
    const sq = { cx: -3.7 / 360, cy: 0.124, half: 4e-6 }
    expect(squareRasterPlan(PNOA, sq, 21, 81).level).toBe(19)
    expect(squareRasterPlan(PNOA, sq, 21, 81, 18).level).toBe(18)
  })
})

describe('flight metadata', () => {
  it('parses PNOA GetFeatureInfo date and resolution', () => {
    expect(parsePnoaFeatureInfo(PNOA_HTML)).toEqual({ date: '2024-07', resolutionM: 0.25 })
    expect(parsePnoaFeatureInfo('<p>nothing</p>')).toEqual({ date: undefined, resolutionM: undefined })
  })
  it('takes the newest ICGC year layer', () => {
    const xml = '<Layer><Name>ortofoto-color-2019</Name></Layer><Layer><Name>ortofoto-color-2023</Name></Layer><Layer><Name>ortofoto-infraroig-2021</Name></Layer><Name>topo</Name>'
    expect(parseIcgcLatestYear(xml)).toBe('2023')
    expect(parseIcgcLatestYear('<Name>x</Name>')).toBeUndefined()
  })
  it('asks the right service once and labels it "PNOA 2024-07, 0,25 m"', async () => {
    const urls: string[] = []
    const fake = async (url: string) => { urls.push(url); return { ok: true, text: async () => PNOA_HTML } }
    const info = await fetchOrthoInfo(40.42, -3.7, fake)
    expect(urls).toHaveLength(1)
    expect(urls[0]).toContain('OI.MosaicElement')
    expect(orthoLabel(info!)).toBe('PNOA 2024-07, 0,25 m')
    const src = orthoProvenanceSource(info!, '2026-11-30T00:00:00Z')
    expect(src).toMatchObject({ method: 'orthophoto', sourceDate: '2024-07', resolutionM: 0.25, licence: 'CC BY 4.0' })
    expect(src.attribution).toContain('Instituto Geográfico Nacional')
    expect(ORTHO_CLASS).toBe('visual-only')
  })
  it('ICGC in Catalonia, nothing outside Spain, offline degrades to no date', async () => {
    const icgc = await fetchOrthoInfo(41.39, 2.17, async () => ({ ok: true, text: async () => '<Name>ortofoto-color-2024</Name>' }))
    expect(orthoLabel(icgc!)).toBe('ICGC 2024, 0,25 m')
    expect(await fetchOrthoInfo(48.86, 2.35, async () => { throw new Error('no') })).toBeNull()
    const off = await fetchOrthoInfo(40.42, -3.7, async () => { throw new Error('offline') })
    expect(orthoLabel(off!)).toBe('PNOA')
  })
  it('builds a WMS 1.3.0 lat,lon bbox', () => {
    expect(pnoaFeatureInfoUrl(41.39, 2.2)).toContain('BBOX=41.385000,2.195000,41.395000,2.205000')
  })
})

describe('ortho ↔ footprint offset', () => {
  it('recovers a known 3,-2 px shift', () => {
    const w = 48, h = 48
    const foot = new Uint8Array(w * h)
    const edges = new Float32Array(w * h)
    // A footprint outline (square ring) and the same ring in the photo, shifted.
    const ring = (x: number, y: number) => (x === 10 || x === 30 || y === 12 || y === 28) && x >= 10 && x <= 30 && y >= 12 && y <= 28
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (ring(x, y)) foot[y * w + x] = 1
      if (ring(x - 3, y + 2)) edges[y * w + x] = 1
    }
    const r = orthoOffsetPx(edges, foot, w, h, 6)
    expect([r.dx, r.dy]).toEqual([3, -2])
    expect(r.px).toBeCloseTo(Math.hypot(3, 2))
  })
  it('aligned data → 0 px', () => {
    const a = new Float32Array(16 * 16); a[5 * 16 + 5] = 1
    expect(orthoOffsetPx(a, a, 16, 16, 3).px).toBe(0)
  })
})
