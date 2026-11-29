import { describe, it, expect } from 'vitest'
import { mapFeatureOrigin } from './Sidebar'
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
