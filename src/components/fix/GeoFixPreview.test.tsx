// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import GeoFixPreview from './GeoFixPreview'
import type { GeoProbeResult } from '../../workers/probes/geo'
import type { GeorefExtraction } from '../../lib/geo/geo-types'

const probe: GeoProbeResult = {
  kind: 'geo', schema: 'IFC4',
  unit: { unitAssignmentId: 2, unitId: 3, prefix: 'MILLI', name: 'METRE', conversionBased: false, factor: 0.001 },
  mapConversion: {
    source: 'entity', crsId: 80, contextId: 11, scaled: false, eastings: 450000, northings: 4600000, orthogonalHeight: 0,
    xAxisAbscissa: null, xAxisOrdinate: null, scale: null, crsName: 'epsg 25831', mapUnitScale: 1,
  },
  modelContextId: 11,
  site: { expressId: 30, axisPlacementId: 32, location: [450000000, 4600000000, 0] },
  building: null, storeyElevations: [0, 3000, 6000], wallHeights: [],
  sampleCentres: [[450000, 4600000, 1]], extraction: { status: 'found', epsgCode: null } as GeorefExtraction,
}

describe('GeoFixPreview', () => {
  it('lists each fix with before/after values and warns that the model moves', () => {
    const html = renderToStaticMarkup(<GeoFixPreview probe={probe} issues={[]} selection={null} onSelectionChange={() => {}} />)
    for (const id of ['epsgPrefix', 'mapScale', 'doubleOffset']) expect(html).toContain(`geo-fix-${id}`)
    expect(html).toContain('epsg 25831')
    expect(html).toContain('EPSG:25831')
    expect(html).toContain('0.001')
    expect(html).toContain('(450000000, 4600000000, 0)')
    expect(html).toContain('geo-fix-moves')
  })

  it('a clean model says there is nothing to fix', () => {
    const clean: GeoProbeResult = { ...probe, unit: { ...probe.unit, prefix: null, factor: 1 }, storeyElevations: [0, 3],
      mapConversion: { ...probe.mapConversion!, crsName: 'EPSG:25831' }, site: { ...probe.site!, location: [0, 0, 0] } }
    const html = renderToStaticMarkup(<GeoFixPreview probe={clean} issues={[]} selection={null} onSelectionChange={() => {}} />)
    expect(html).toContain('geo-fix-none')
    expect(html).not.toContain('geo-fix-moves')
  })
})
