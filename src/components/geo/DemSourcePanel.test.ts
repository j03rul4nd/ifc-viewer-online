import { describe, expect, it, vi, afterEach } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { DemSourcePanel, type DemSourcePanelProps } from './DemSourcePanel'
import type { Provenance } from '../../lib/geo/elevation/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
let host: HTMLDivElement | null = null
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null })

function mount(p: Partial<DemSourcePanelProps> = {}) {
  const onChange = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(createElement(DemSourcePanel, { lat: 40.42, lon: -3.7, value: null, onChange, ...p })))
  const q = (s: string) => host!.querySelector(s)
  const radio = (id: string) => q(`input[value="${id}"]`) as HTMLInputElement | null
  return { onChange, q, radio, host: host! }
}

const MADRID_IGN: Provenance = {
  sourceId: 'ign-mdt', sourceLabel: 'IGN MDT (Spain)', licence: 'CC BY 4.0', attribution: 'MDT © IGN',
  retrievedAt: '2026-11-26T00:00:00Z', sourceDate: 'MDT05', resolutionM: 5, crs: 25830, verticalDatum: 'REDNAP',
  surface: 'DTM', method: 'WCS', limitations: [], label: 'official',
}

describe('DemSourcePanel', () => {
  it('lists Terrarium, IGN and own file; Copernicus absent without the paid flag', () => {
    const { radio } = mount()
    expect(radio('terrarium')).not.toBeNull()
    expect(radio('ign-mdt')).not.toBeNull()
    expect(radio('user-raster')).not.toBeNull()
    expect(radio('copernicus-glo30')).toBeNull()
  })

  it('Copernicus locked with the paid flag but no proxy, selectable with both', () => {
    const a = mount({ paidEnabled: true, paidProxyUrl: null })
    expect(a.radio('copernicus-glo30')!.disabled).toBe(true)
    expect(a.q('[data-testid="dem-locked"]')).not.toBeNull()
    act(() => root!.unmount()); a.host.remove(); root = null
    const b = mount({ paidEnabled: true, paidProxyUrl: 'https://proxy.example' })
    expect(b.radio('copernicus-glo30')!.disabled).toBe(false)
    act(() => b.radio('copernicus-glo30')!.click())
    expect(b.onChange).toHaveBeenCalledWith({ id: 'copernicus-glo30', params: { paidEnabled: true, paidProxyUrl: 'https://proxy.example' } })
  })

  it('IGN is out of coverage outside Spain', () => {
    const { radio } = mount({ lat: 48.85, lon: 2.35 })
    expect(radio('ign-mdt')!.disabled).toBe(true)
  })

  it('choosing IGN emits its ref; Terrarium emits null (default path)', () => {
    const { radio, onChange } = mount({ value: { id: 'ign-mdt' } })
    act(() => radio('terrarium')!.click())
    expect(onChange).toHaveBeenLastCalledWith(null)
    act(() => root!.render(createElement(DemSourcePanel, { lat: 40.42, lon: -3.7, value: null, onChange })))
    act(() => radio('ign-mdt')!.click())
    expect(onChange).toHaveBeenLastCalledWith({ id: 'ign-mdt', params: {} })
  })

  it('a dropped file travels as a Blob in the ref (read by the worker, not here)', () => {
    const { q, onChange } = mount()
    const input = q('[data-testid="dem-file-input"]') as HTMLInputElement
    const file = new File([new Uint8Array([0x49, 0x49, 42, 0])], 'site.tif', { type: 'image/tiff' })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    act(() => { input.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(onChange).toHaveBeenCalledWith({ id: 'user-raster', params: { file, meta: { label: 'site.tif' } } })
  })

  it('ficha shows every field and changes with the source', () => {
    const t = mount()
    const field = (k: string) => t.q(`[data-testid="dem-field-${k}"]`)!.textContent
    for (const k of ['resolution', 'coverage', 'licence', 'attribution', 'datum', 'crs', 'date', 'surface']) {
      expect(t.q(`[data-testid="dem-field-${k}"]`)).not.toBeNull()
    }
    const terrDatum = field('datum')
    const terrCrs = field('crs')
    act(() => root!.render(createElement(DemSourcePanel, { lat: 40.42, lon: -3.7, value: { id: 'ign-mdt' }, provenance: MADRID_IGN, onChange: t.onChange })))
    expect(t.q('[data-testid="dem-ficha-source"]')!.textContent).toBe('IGN MDT (Spain)')
    expect(field('resolution')).toBe('5.0 m')
    expect(field('datum')).toBe('REDNAP')
    expect(field('crs')).toBe('EPSG:25830')
    expect(field('licence')).toBe('CC BY 4.0')
    expect(field('datum') !== terrDatum || field('crs') !== terrCrs).toBe(true)
    expect(t.q('[data-testid="dem-label-badge"]')!.getAttribute('data-label')).toBe('official')
  })

  it('automatic path: the card describes the source actually used (ICGC in Catalonia)', () => {
    const t = mount({ lat: 41.37, lon: 2.19, defaultSourceId: 'icgc-met5' })
    expect(t.q('[data-testid="dem-ficha-source"]')!.textContent).toMatch(/icgc/i)
  })

  it('while rebuilding: neutral loading state, never the previous source or a fallback', () => {
    const t = mount({ value: { id: 'ign-mdt' }, loading: true, provenance: { ...MADRID_IGN, sourceId: 'terrarium', sourceLabel: 'terrarium' } })
    expect(t.q('[data-testid="dem-loading"]')).not.toBeNull()
    expect(t.q('[data-testid="dem-fallback"]')).toBeNull()
    expect(t.q('[data-testid="dem-ficha-source"]')!.textContent).toBe('IGN MDT (Spain)')
    expect(t.q('[data-testid="dem-field-datum"]')).toBeNull()
  })

  it('automatic option names the source properly, never a raw id', () => {
    const t = mount({ defaultSourceId: 'terrarium' })
    expect(t.host.textContent).not.toMatch(/: terrarium/)
    expect(t.q('[data-testid="dem-ficha-source"]')!.textContent).toBe('dem.terrarium')
  })

  it('partial own DEM: coverage shows the real share, not "Global"', () => {
    const t = mount({ value: { id: 'user-raster' }, provenance: { ...MADRID_IGN, sourceId: 'user-raster', limitations: ['Coverage: 53.1% of the patch, 100% of the model footprint; Terrarium elsewhere'] } })
    const cov = t.q('[data-testid="dem-field-coverage"]')!.textContent!
    expect(cov).not.toMatch(/Global|coverageGlobal/)
    expect(cov).toContain('dem.coverageShare')
  })

  it('a rebuild that did not finish shows an error state', () => {
    const t = mount({ value: { id: 'ign-mdt' }, failed: 'timeout' })
    expect(t.q('[data-testid="dem-failed"]')).not.toBeNull()
  })

  it('flags a Terrarium fallback when IGN had no data', () => {
    const t = mount({
      value: { id: 'ign-mdt' },
      provenance: { ...MADRID_IGN, sourceId: 'terrarium', sourceLabel: 'terrarium', label: 'dem-derived', limitations: ['Fallback to Terrarium: (nodata) ign-mdt: 5% of the model footprint has data'] },
    })
    expect(t.q('[data-testid="dem-fallback"]')).not.toBeNull()
    expect(t.q('[data-testid="dem-fallback"]')!.getAttribute('data-reason')).toBe('nodata')
  })
})
