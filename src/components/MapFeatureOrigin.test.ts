import { describe, it, expect } from 'vitest'
import { mapFeatureOrigin } from './Sidebar'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ResolvedProvenance } from '../lib/geo/provenance'

const prov = (sourceId: string) => ({ provenance: { sourceId } as ResolvedProvenance })

describe('mapFeatureOrigin (T-354i)', () => {
  it('labels the id row and footer by the feature source', () => {
    expect(mapFeatureOrigin(prov('overture'))).toBe('overture')
    expect(mapFeatureOrigin(prov('seeded'))).toBe('seeded')
    expect(mapFeatureOrigin(prov('osm-overpass'))).toBe('osm')
    expect(mapFeatureOrigin({ provenance: undefined })).toBe('osm')
  })
})

describe('Catastro-only buildings name Catastro, not OSM (T-355f)', () => {
  it('reads the catastro source as its own origin', () => {
    expect(mapFeatureOrigin(prov('catastro'))).toBe('catastro')
  })
  it('has the id label and footer in all 10 languages', () => {
    for (const l of ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'th', 'zh']) {
      const j = JSON.parse(readFileSync(join(__dirname, '..', 'locales', l, 'sidebar.json'), 'utf8'))
      expect(j.inspector.map.catastroId, l).toBeTruthy()
      expect(j.inspector.map.contextNoteCatastro, l).toMatch(/Catastro|Cadastre/)
    }
  })
})
