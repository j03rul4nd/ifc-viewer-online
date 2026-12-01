// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { FloodOfficialPanel } from './FloodOfficialPanel'
import { gswProvenance, type GswResult } from '../../lib/geo/flood-official/jrc-gsw'
import { snczProvenance, type FloodOfficialResult } from '../../lib/geo/flood-official/snczi'
import en from '../../locales/en/geo.json'
import es from '../../locales/es/geo.json'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
let host: HTMLDivElement | null = null
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null })

const NOW = new Date('2026-12-01T00:00:00Z')
const result: FloodOfficialResult = {
  status: 'ok', rows: [{ period: 'T100', layer: 'x', hit: true, areaM2: 812, pctFootprint: 64, plotAreaM2: 2400, plotPct: 71,
    depthBuilding: { medianM: 0.5, maxM: 0.6, nWithData: 20, nSampled: 25 }, depthPlot: { medianM: 1, maxM: 3.4, nWithData: 25, nSampled: 25 } }],
  plotBbox4326: null, footprintAreaM2: 1270, cellM: 1, grid: { width: 8, height: 8 }, provenance: snczProvenance(NOW, 1),
}
const gsw: GswResult = { status: 'ok', maxPct: 12, meanPct: 3, samples: 40, zoom: 12, provenance: gswProvenance(NOW, 12) }

function mount() {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(createElement(FloodOfficialPanel, { result, gsw })))
  return (s: string) => host!.querySelector(s)
}

describe('FloodOfficialPanel', () => {
  it('badges SNCZI official and JRC observed, never official', () => {
    const q = mount()
    expect(q('[data-testid="flood-official-badge"]')?.getAttribute('data-label')).toBe('official')
    expect(q('[data-testid="flood-official-gsw-badge"]')?.getAttribute('data-label')).toBe('observed')
    expect(q('[data-testid="flood-official-gsw"]')?.textContent).toMatch(/not flood hazard/)
    expect(q('[data-testid="flood-row-T100"]')?.textContent).toMatch(/812 m²/)
    const b = q('[data-testid="flood-depth-building-T100"]')!
    expect([b.getAttribute('data-median'), b.getAttribute('data-max'), b.getAttribute('data-n')]).toEqual(['0.5', '0.6', '20/25'])
    const pl = q('[data-testid="flood-depth-plot-T100"]')!
    expect([pl.getAttribute('data-max'), pl.getAttribute('data-n')]).toEqual(['3.4', '25/25'])
    expect(pl.textContent).toMatch(/3\.40 m/)
  })
})

describe('floodOfficial i18n', () => {
  it('has the observed label and the panel keys in en and es', () => {
    for (const j of [en, es]) {
      expect(j.dem.label.observed).toBeTruthy()
      expect(j.floodOfficial.periods.T100).toBeTruthy()
      expect(j.floodOfficial.gsw).toContain('{{max}}')
    }
  })
})
