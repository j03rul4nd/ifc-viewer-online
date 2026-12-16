import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { MapFeatureBody } from './Sidebar'
import en from '../locales/en/sidebar.json'
import es from '../locales/es/sidebar.json'
import { resolveFeatureProvenance, Xf, type ProvenanceSource } from '../lib/geo/provenance'
import type { MapFeatureTarget } from '../lib/inspector'

const sources: ProvenanceSource[] = [
  { id: 'osm-overpass', label: 'OpenStreetMap', licence: 'ODbL', attribution: '© OSM', retrievedAt: '2026-11-26T10:00:00Z', method: 'Overpass query' },
  { id: 'overture', label: 'Overture', licence: 'ODbL', attribution: 'Overture', sourceDate: '2026-10-22', retrievedAt: '2026-11-26T10:00:00Z', resolutionM: 0.5, method: 'GeoParquet footprints' },
]

async function render(lng: 'en' | 'es', target: MapFeatureTarget) {
  const i18n = i18next.createInstance()
  await i18n.use(initReactI18next).init({ lng, resources: { [lng]: { sidebar: lng === 'en' ? en : es } }, interpolation: { escapeValue: false } })
  return renderToStaticMarkup(createElement(I18nextProvider, { i18n }, createElement(MapFeatureBody, { target, onClear: () => {} })))
}

/** A measured height, so the class shown is the feature's own (resolveFeatureProvenance reads it). */
const H = { heightM: 12, minHeightM: 0, estimated: false }

const base = (provenance?: MapFeatureTarget['provenance']): MapFeatureTarget => ({
  kind: 'map-feature', id: 'way/1', featureKind: 'building', heightM: 12, heightEstimated: true, provenance,
})

describe('MapFeatureBody provenance', () => {
  it('shows source, class and retrieval date for an OSM building', async () => {
    const p = resolveFeatureProvenance({ kind: 'building', height: H, prov: { s: 0, cls: 'observed' } }, sources)!
    const html = await render('en', base(p))
    expect(html).toContain('Source')
    expect(html).toContain('data-class="observed"')
    expect(html).toContain('Observed')
    expect(html).toContain('retrieved 2026-11-26')
    expect(html).toContain('Overpass query')
    expect(html).toContain('ODbL')
  })

  it('shows "Overture <release>", resolution and transforms', async () => {
    const p = resolveFeatureProvenance({ kind: 'building', height: H, prov: { s: 1, cls: 'observed', attrs: { height: 0 }, xf: Xf.Clipped | Xf.HeightFromPrior } }, sources)!
    const html = await render('es', base(p))
    expect(html).toContain('Overture 2026-10-22')
    expect(html).toContain('0.5 m')
    expect(html).toContain('Altura de')
    expect(html).toContain('recortado, altura del valor típico del barrio')
    expect(html).toContain('Fuente')
  })

  it('never gives procedural or visual-only the observed style', async () => {
    for (const cls of ['procedural', 'visual-only', 'interpolated', 'attribute-derived'] as const) {
      const p = resolveFeatureProvenance({ kind: 'tree', height: H, prov: { s: 0, cls } }, sources)!
      const html = await render('en', base(p))
      const badge = html.match(/<span[^>]*data-testid="provenance-class"[^>]*>/)![0]
      expect(badge).toContain('border-dashed')
      expect(badge).not.toContain('border-solid')
    }
  })

  it('renders without a Source block when the feature has no provenance', async () => {
    const html = await render('en', base())
    expect(html).not.toContain('map-feature-source')
    expect(html).toContain('OpenStreetMap')
  })
})

describe('tree header (T-354k)', () => {
  it('a tree is titled by its taxon, else "Tree"; a seeded one says procedural', async () => {
    const { mapFeatureTitle } = await import('./Sidebar')
    const t = (k: string) => { const h = mapFeatureTitle(JSON.parse(k)); return h.text ?? h.key }
    expect(t(JSON.stringify({ featureKind: 'tree', label: 'Platanus x hispanica' }))).toBe('Platanus x hispanica')
    expect(t(JSON.stringify({ featureKind: 'tree' }))).toBe('inspector.map.tree')
    expect(t(JSON.stringify({ featureKind: 'tree', provenance: { sourceId: 'seeded' } as never }))).toBe('inspector.map.treeProcedural')
    expect(t(JSON.stringify({ featureKind: 'building' }))).toBe('inspector.map.unnamed')
  })
  it('every locale has the tree keys', async () => {
    for (const l of ['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh']) {
      const j = (await import(`../locales/${l}/sidebar.json`)).default
      expect(j.inspector.map.tree).toBeTruthy()
      expect(j.inspector.map.treeProcedural).toBeTruthy()
    }
  })
})

describe('Barcelona tree inventory origin (T-358d)', () => {
  it('a bcn-arbrat tree shows the Ajuntament id row and footer, not OSM', async () => {
    const src: ProvenanceSource[] = [{ id: 'bcn-arbrat', label: 'Ajuntament de Barcelona — street-tree inventory', licence: 'CC BY 4.0', attribution: 'Ajuntament de Barcelona', retrievedAt: '2026-11-26T10:00:00Z', method: 'Open data' }]
    const p = resolveFeatureProvenance({ kind: 'tree', height: H, prov: { s: 0, cls: 'observed' } }, src)!
    const html = await render('es', { kind: 'map-feature', id: 'bcn/0109452AR', featureKind: 'tree', provenance: p })
    expect(html).toContain(es.inspector.map.bcnId)
    expect(html).toContain('Ajuntament de Barcelona')
    expect(html).not.toContain(es.inspector.map.osmId)
    expect(html).not.toContain(es.inspector.map.contextNote)
  })
  it('every locale has the bcn keys', async () => {
    for (const l of ['ca', 'de', 'en', 'es', 'fr', 'it', 'ja', 'pt', 'th', 'zh']) {
      const j = (await import(`../locales/${l}/sidebar.json`)).default
      expect(j.inspector.map.bcnId).toBeTruthy()
      expect(j.inspector.map.contextNoteBcn).toBeTruthy()
    }
  })
})
