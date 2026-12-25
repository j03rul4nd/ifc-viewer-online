import { describe, it, expect, beforeEach } from 'vitest'
import { useGeoStore } from './geoStore'
import type { GeoPlacement, GeorefExtraction } from '../lib/geo/geo-types'

const PLACEMENT: GeoPlacement = {
  lat: 41.3851, lon: 2.1734, rotationDeg: 0, heightOffsetM: 0,
  source: 'manual', confidence: 'approximate',
}

const EXTRACTION: GeorefExtraction = {
  status: 'found', rung: 1, epsgCode: 'EPSG:25832',
  lat: null, lon: null, heightM: 0, rotationDeg: 0,
  eastings: 500000, northings: 5000000, scale: 1,
  raw: {}, reasons: [], largeWcsOffset: false, siteExpressId: null,
}

beforeEach(() => {
  localStorage.clear()
  useGeoStore.getState().resetForScene()
  // resetForScene leaves persisted fields (consent/layer/terms) — clear those too
  useGeoStore.setState({ consentGiven: false, baseLayerId: 'osm', termsAccepted: {} })
})

describe('geoStore · mapMode state machine', () => {
  it('off → starting → on', () => {
    const epoch = useGeoStore.getState().startEnable()
    expect(useGeoStore.getState().mapMode).toBe('starting')
    useGeoStore.getState().confirmEnabled(epoch)
    expect(useGeoStore.getState().mapMode).toBe('on')
  })

  it('stale confirmEnabled is ignored (enable → disable → late confirm)', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().disable()
    useGeoStore.getState().confirmEnabled(epoch) // stale epoch
    expect(useGeoStore.getState().mapMode).toBe('off')
  })

  it('disable bumps the epoch (cancels in-flight work)', () => {
    const e1 = useGeoStore.getState().startEnable()
    useGeoStore.getState().disable()
    expect(useGeoStore.getState().epoch).toBeGreaterThan(e1)
  })

  it('fail moves starting → error with an i18n key, retry is possible', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().fail(epoch, 'errors.chunkLoad')
    expect(useGeoStore.getState().mapMode).toBe('error')
    expect(useGeoStore.getState().mapErrorKey).toBe('errors.chunkLoad')
    // retry
    const e2 = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(e2)
    expect(useGeoStore.getState().mapMode).toBe('on')
  })

  it('stale fail is ignored', () => {
    const e1 = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(e1)
    useGeoStore.getState().fail(e1 - 1, 'errors.chunkLoad') // stale
    expect(useGeoStore.getState().mapMode).toBe('on')
  })

  it('startEnable while already on throws in dev (illegal transition)', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    expect(() => useGeoStore.getState().startEnable()).toThrow(/illegal transition/)
  })

  it('resetForScene forces everything off and bumps epoch', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setPlacement(PLACEMENT)
    useGeoStore.getState().setGeoref('m1', EXTRACTION)
    useGeoStore.getState().resetForScene()
    const s = useGeoStore.getState()
    expect(s.mapMode).toBe('off')
    expect(s.placement).toBeNull()
    expect(s.georefByModel).toEqual({})
    expect(s.epoch).toBeGreaterThan(epoch)
  })
})

describe('geoStore · terrain epoch guard', () => {
  it('stale terrain status updates are dropped', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setTerrainStatus(epoch, 'loading')
    expect(useGeoStore.getState().terrainStatus).toBe('loading')
    useGeoStore.getState().disable()
    useGeoStore.getState().setTerrainStatus(epoch, 'ready') // stale
    expect(useGeoStore.getState().terrainStatus).toBe('idle')
  })
})

describe('geoStore · placement editing', () => {
  it('beginEditing seeds the draft from current placement', () => {
    useGeoStore.getState().setPlacement(PLACEMENT)
    useGeoStore.getState().beginEditing({ ...PLACEMENT, lat: 0, lon: 0 })
    expect(useGeoStore.getState().draftPlacement?.lat).toBe(PLACEMENT.lat)
  })

  it('beginEditing falls back when no placement exists', () => {
    useGeoStore.getState().beginEditing({ ...PLACEMENT, lat: 7 })
    expect(useGeoStore.getState().draftPlacement?.lat).toBe(7)
  })

  it('updateDraft patches only while editing; applyDraft commits', () => {
    useGeoStore.getState().updateDraft({ lat: 50 }) // not editing — no-op
    expect(useGeoStore.getState().draftPlacement).toBeNull()

    useGeoStore.getState().beginEditing(PLACEMENT)
    useGeoStore.getState().updateDraft({ rotationDeg: 90 })
    useGeoStore.getState().applyDraft()
    const s = useGeoStore.getState()
    expect(s.editing).toBe(false)
    expect(s.placement?.rotationDeg).toBe(90)
    expect(s.draftPlacement).toBeNull()
  })

  it('cancelEditing restores the pre-edit placement bit-exact', () => {
    useGeoStore.getState().setPlacement(PLACEMENT)
    useGeoStore.getState().beginEditing(PLACEMENT)
    useGeoStore.getState().updateDraft({ lat: -33, rotationDeg: 45 })
    useGeoStore.getState().cancelEditing()
    expect(useGeoStore.getState().placement).toEqual(PLACEMENT)
    expect(useGeoStore.getState().editing).toBe(false)
  })
})

describe('geoStore · persistence', () => {
  it('persists consent, layer and terms to localStorage', () => {
    useGeoStore.getState().setConsent(true)
    useGeoStore.getState().setBaseLayer('opentopomap')
    useGeoStore.getState().acceptTerms('esri-imagery')
    expect(localStorage.getItem('ifc-geo-consent:v1')).toBe('1')
    expect(localStorage.getItem('ifc-geo-layer:v1')).toBe('opentopomap')
    expect(JSON.parse(localStorage.getItem('ifc-geo-terms:v1')!)).toEqual({ 'esri-imagery': true })
  })

  it('forgets the tile consent when it is withdrawn', () => {
    useGeoStore.getState().setConsent(true)
    expect(localStorage.getItem('ifc-geo-consent:v1')).toBe('1')
    useGeoStore.getState().setConsent(false)
    expect(useGeoStore.getState().consentGiven).toBe(false)
    // Kept, the stored '1' would have granted it again on the next visit.
    expect(localStorage.getItem('ifc-geo-consent:v1')).toBeNull()
  })

  it("keeps an embedding page's consent for the session only", () => {
    useGeoStore.getState().setConsent(false)
    useGeoStore.getState().setConsent(true, false)
    expect(useGeoStore.getState().consentGiven).toBe(true)
    expect(localStorage.getItem('ifc-geo-consent:v1')).toBeNull()
  })

  it('tolerates corrupt terms JSON (falls back to empty)', () => {
    localStorage.setItem('ifc-geo-terms:v1', '{not json')
    // re-evaluate the reader through a fresh accept (merges onto parsed-empty)
    useGeoStore.setState({ termsAccepted: {} })
    useGeoStore.getState().acceptTerms('osm')
    expect(useGeoStore.getState().termsAccepted).toEqual({ osm: true })
  })
})

describe('geoStore · georef + attributions', () => {
  it('stores and removes per-model extractions', () => {
    useGeoStore.getState().setGeoref('m1', EXTRACTION)
    expect(useGeoStore.getState().georefByModel['m1']?.status).toBe('found')
    useGeoStore.getState().removeGeoref('m1')
    expect(useGeoStore.getState().georefByModel['m1']).toBeUndefined()
    // removing a missing id is a no-op, not an error
    useGeoStore.getState().removeGeoref('missing')
  })

  it('setAttributions skips identical lists (no churn re-renders)', () => {
    useGeoStore.getState().setAttributions(['© OpenStreetMap contributors'])
    const ref = useGeoStore.getState().attributions
    useGeoStore.getState().setAttributions(['© OpenStreetMap contributors'])
    expect(useGeoStore.getState().attributions).toBe(ref) // same reference
  })
})

// ── Surrounding OSM buildings ─────────────────────────────────────────────────
//
// Regression guard for a state/UI mismatch: the buildings query is epoch-guarded
// like everything else, so a reply that lands after the user turned map mode off
// is dropped — which used to leave `buildingsStatus` on 'loading' forever. The
// panel then showed a ticked checkbox above a permanent "Loading buildings…"
// with no way out except toggling twice.

describe('geoStore · buildings status', () => {
  it('reports the outcome of a query that finishes in the same epoch', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setBuildingsEnabled(true)
    expect(useGeoStore.getState().buildingsStatus).toBe('loading')

    useGeoStore.getState().setBuildingsResult(epoch, {
      status: 'ready',
      counts: { building: 12, water: 1, green: 3, sand: 0, rock: 0, tree: 40, bridge: 0, road: 0, rail: 0, signal: 0, pier: 0, furniture: 0, barrier: 0 },
      estimated: 4,
    })
    expect(useGeoStore.getState().buildingsStatus).toBe('ready')
    expect(useGeoStore.getState().buildingsCounts.building).toBe(12)
    expect(useGeoStore.getState().buildingsEstimated).toBe(4)
  })

  it('does not leave the status on "loading" when map mode is disabled mid-query', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setBuildingsEnabled(true)
    expect(useGeoStore.getState().buildingsStatus).toBe('loading')

    useGeoStore.getState().disable()
    expect(useGeoStore.getState().buildingsStatus).toBe('idle')

    // The late reply is still dropped — it must not resurrect a stale count.
    useGeoStore.getState().setBuildingsResult(epoch, {
      status: 'ready',
      counts: { building: 99, water: 0, green: 0, sand: 0, rock: 0, tree: 0, bridge: 0, road: 0, rail: 0, signal: 0, pier: 0, furniture: 0, barrier: 0 },
    })
    expect(useGeoStore.getState().buildingsStatus).toBe('idle')
    expect(useGeoStore.getState().buildingsCounts.building).toBe(0)
  })

  it('keeps the enabled preference across a disable (it is persisted, not a result)', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setBuildingsEnabled(true)
    useGeoStore.getState().disable()
    expect(useGeoStore.getState().buildingsEnabled).toBe(true)
    expect(localStorage.getItem('ifc-geo-buildings:v1')).toBe('1')
  })

  it('clears counts and status when the scene is reset', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setBuildingsEnabled(true)
    useGeoStore.getState().setBuildingsResult(epoch, {
      status: 'ready',
      counts: { building: 7, water: 0, green: 0, sand: 0, rock: 0, tree: 0, bridge: 0, road: 0, rail: 0, signal: 0, pier: 0, furniture: 0, barrier: 0 },
      truncated: true,
    })
    useGeoStore.getState().resetForScene()
    expect(useGeoStore.getState().buildingsStatus).toBe('idle')
    expect(useGeoStore.getState().buildingsCounts.building).toBe(0)
    expect(useGeoStore.getState().buildingsTruncated).toBe(false)
  })

  it('turning the toggle off clears the previous results', () => {
    const epoch = useGeoStore.getState().startEnable()
    useGeoStore.getState().confirmEnabled(epoch)
    useGeoStore.getState().setBuildingsEnabled(true)
    useGeoStore.getState().setBuildingsResult(epoch, {
      status: 'ready',
      counts: { building: 5, water: 0, green: 0, sand: 0, rock: 0, tree: 0, bridge: 0, road: 0, rail: 0, signal: 0, pier: 0, furniture: 0, barrier: 0 },
    })
    useGeoStore.getState().setBuildingsEnabled(false)
    expect(useGeoStore.getState().buildingsStatus).toBe('idle')
    expect(useGeoStore.getState().buildingsCounts.building).toBe(0)
    expect(localStorage.getItem('ifc-geo-buildings:v1')).toBe('0')
  })

  it('one layer toggle does not disturb the others', () => {
    useGeoStore.getState().setFeatureLayer('tree', false)
    const layers = useGeoStore.getState().featureLayers
    expect(layers.tree).toBe(false)
    expect(layers.building).toBe(true)
    expect(layers.water).toBe(true)
    // Persisted, so the choice survives a reload.
    expect(JSON.parse(localStorage.getItem('ifc-geo-osm-layers:v1') ?? '{}').tree).toBe(false)
  })
})

describe('persisted detail level', () => {
  // Rehydration runs at module init, so the only honest way to test it is to
  // seed localStorage and re-import. The bug this guards: the reader tested for
  // one level and fell through to 'simple', so adding a third level silently
  // demoted anyone who picked it on their next reload.
  it('restores every level the type allows, not just the two it used to know', async () => {
    const { vi } = await import('vitest')
    for (const level of ['simple', 'detailed', 'showcase'] as const) {
      localStorage.clear()
      localStorage.setItem('ifc-geo-detail:v1', level)
      vi.resetModules()
      const fresh = await import('./geoStore')
      expect(fresh.useGeoStore.getState().contextDetail, `after reload with "${level}"`)
        .toBe(level)
    }
  })

  it('opens as the device allows for a value it does not recognise', async () => {
    const { vi } = await import('vitest')
    localStorage.clear()
    localStorage.setItem('ifc-geo-detail:v1', 'ultra')
    vi.resetModules()
    const fresh = await import('./geoStore')
    const { startingDetail } = await import('../lib/geo/starting-detail')
    expect(fresh.useGeoStore.getState().contextDetail).toBe(startingDetail())
  })

  it('remembers that this device could not hold the level nobody asked for', async () => {
    const { vi } = await import('vitest')
    localStorage.clear()
    vi.resetModules()
    const first = await import('./geoStore')
    first.useGeoStore.getState().setContextDetail('simple', false)
    expect(localStorage.getItem('ifc-geo-detail:v1')).toBeNull()
    vi.resetModules()
    expect((await import('./geoStore')).useGeoStore.getState().contextDetail).toBe('simple')
  })
})

describe('geoStore · hand-hidden map features', () => {
  const VELA = { id: 'w908035012', kind: 'building' as const, name: 'Hotel Vela' }

  beforeEach(() => { useGeoStore.setState({ hiddenFeatures: [] }) })

  it('hides, restores, and never lists the same feature twice', () => {
    const s = useGeoStore.getState()
    s.hideFeature(VELA)
    s.hideFeature(VELA)
    expect(useGeoStore.getState().hiddenFeatures).toHaveLength(1)

    s.showFeature(VELA.id)
    expect(useGeoStore.getState().hiddenFeatures).toEqual([])
  })

  it('keeps the name, because a list of raw ids cannot be undone by anyone', () => {
    useGeoStore.getState().hideFeature(VELA)
    expect(useGeoStore.getState().hiddenFeatures[0])
      .toMatchObject({ id: 'w908035012', kind: 'building', name: 'Hotel Vela' })
  })

  it('survives a reload', async () => {
    const { vi } = await import('vitest')
    useGeoStore.getState().hideFeature(VELA)
    vi.resetModules()
    const fresh = await import('./geoStore')
    expect(fresh.useGeoStore.getState().hiddenFeatures).toEqual([VELA])
  })

  it('drops a corrupt entry rather than rendering an undefined row', async () => {
    const { vi } = await import('vitest')
    localStorage.setItem('ifc-geo-hidden-features:v1',
      JSON.stringify([{ id: 'w1', kind: 'building' }, { kind: 'building' }, 'nope', null]))
    vi.resetModules()
    const fresh = await import('./geoStore')
    expect(fresh.useGeoStore.getState().hiddenFeatures).toEqual([{ id: 'w1', kind: 'building', name: undefined, label: undefined }])
  })

  it('restores every one of them at once', () => {
    const s = useGeoStore.getState()
    s.hideFeature(VELA)
    s.hideFeature({ id: 'w2', kind: 'green' })
    s.showAllFeatures()
    expect(useGeoStore.getState().hiddenFeatures).toEqual([])
    expect(localStorage.getItem('ifc-geo-hidden-features:v1')).toBe('[]')
  })
})

describe('the model hides the map under it in every new session', () => {
  it('starts on even when an earlier session switched it off', async () => {
    const { vi } = await import('vitest')
    localStorage.clear()
    localStorage.setItem('ifc-geo-suppress-context:v1', '0')
    vi.resetModules()
    const fresh = await import('./geoStore')
    expect(fresh.useGeoStore.getState().suppressContext).toBe(true)
    expect(localStorage.getItem('ifc-geo-suppress-context:v1')).toBeNull()
  })

  it('turning it off lasts for the session only', async () => {
    const { vi } = await import('vitest')
    localStorage.clear()
    vi.resetModules()
    const a = await import('./geoStore')
    a.useGeoStore.getState().setSuppressContext(false)
    expect(a.useGeoStore.getState().suppressContext).toBe(false)
    vi.resetModules()
    const b = await import('./geoStore')
    expect(b.useGeoStore.getState().suppressContext).toBe(true)
  })
})

describe('GeoStore — terrain and basemap survive a reload (T-361 bug 6)', () => {
  it('restores the 3D relief switch and the Hybrid basemap', async () => {
    const { vi } = await import('vitest')
    localStorage.clear()
    vi.resetModules()
    const first = await import('./geoStore')
    expect(first.useGeoStore.getState().terrainEnabled).toBe(false)
    first.useGeoStore.getState().setTerrainEnabled(true)
    first.useGeoStore.getState().setBaseLayer('vt-hybrid')
    vi.resetModules()
    const reloaded = await import('./geoStore')
    expect(reloaded.useGeoStore.getState().terrainEnabled).toBe(true)
    expect(reloaded.useGeoStore.getState().baseLayerId).toBe('vt-hybrid')
    reloaded.useGeoStore.getState().setTerrainEnabled(false)
    vi.resetModules()
    const again = await import('./geoStore')
    expect(again.useGeoStore.getState().terrainEnabled).toBe(false)
  })

  it('starts with the relief off in safe map mode but keeps the stored choice', async () => {
    const { vi } = await import('vitest')
    localStorage.clear()
    localStorage.setItem('ifc-geo-terrain:v1', '1')
    vi.resetModules()
    vi.doMock('../lib/geo/map-crash-guard', async (orig) => ({
      ...(await orig<typeof import('../lib/geo/map-crash-guard')>()),
      consumeMapCrashFlag: () => true,
    }))
    const fresh = await import('./geoStore')
    expect(fresh.useGeoStore.getState().terrainEnabled).toBe(false)
    expect(localStorage.getItem('ifc-geo-terrain:v1')).toBe('1')
    vi.doUnmock('../lib/geo/map-crash-guard')
  })
})
