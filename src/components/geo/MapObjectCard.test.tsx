// The card of a thing of the map: what it says, what it offers, and to whom.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../../i18n/config'
import { formatFact, MapObjectBody, MapObjectCard } from './MapObjectCard'
import { useMapObjectStore } from '../../stores/mapObjectStore'
import { useGeoStore } from '../../stores/geoStore'
import type { ObjectSelection } from '../../lib/geo/map-object-system'
import type { ViewerAPI } from '../../lib/viewer'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLDivElement
let root: Root
const viewer = { current: null as unknown as ViewerAPI }

const bridge = {
  info: {
    id: 'w42', kind: 'road', type: 'street', carried: 'bridge', name: 'High Bridge', source: 'OpenStreetMap', invented: false,
    url: 'https://www.openstreetmap.org/way/42',
    facts: [
      { key: 'width', value: 9, unit: 'm', basis: 'osm' },
      { key: 'clearance', value: 5.25, unit: 'm', basis: 'solved', to: 'Long Street' },
      { key: 'ground', value: 31.4, unit: 'm', basis: 'relief' },
    ],
  },
  feature: { id: 'w42', kind: 'road' },
  stack: [{ id: 'w7', type: 'mainRoad', name: 'Long Street', overM: 0 }],
  gap: { modelId: 'm', horizontalM: 12.34, lowM: -5.2, basis: 'solved', flatBasis: 'shape' },
} as unknown as ObjectSelection

beforeEach(async () => {
  await i18n.changeLanguage('en'); await i18n.loadNamespaces('geo')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  useMapObjectStore.setState({ selection: null, hidden: null, hosted: false, focus: false })
  useGeoStore.getState().showAllFeatures()
})
afterEach(() => { act(() => root.unmount()); host.remove() })
const body = async (canEdit: boolean, s = bridge): Promise<void> => {
  await act(async () => { root.render(<MapObjectBody selection={s} viewerApiRef={viewer} canEdit={canEdit} onClose={vi.fn()} />) })
}
const button = (name: string): HTMLButtonElement | undefined => [...host.querySelectorAll('button')].find((b) => b.textContent === name)

describe('the numbers', () => {
  it('marks an estimate and keeps a measured one plain', () => {
    expect(formatFact({ value: 5.25, unit: 'm', basis: 'solved' }, 'en')).toBe('≈ 5.3 m')
    expect(formatFact({ value: 9, unit: 'm', basis: 'osm' }, 'en')).toBe('9 m')
    expect(formatFact({ value: 1234.6, unit: 'm2', basis: 'shape' }, 'es')).toMatch(/^1\.?235 m²$/)
  })
})

describe('the card', () => {
  it('says what it is, each measure with where it comes from, and how far the model is', async () => {
    await body(true)
    const text = host.textContent!
    expect(host.querySelector('h2')!.textContent).toBe('High Bridge')
    expect(text).toContain('Street · on a bridge')
    expect(text).toContain('mapped in OSM')
    expect(text).toContain('Clearance over Long Street')
    expect(text).toContain('estimate, worked out')
    expect(text).toContain('12.3 m')
    expect(text).toContain('≈ 5.2 m below')
  })
  it('links to the element on openstreetmap.org', async () => {
    await body(true)
    const a = host.querySelector('a')!
    expect(a.href).toBe(bridge.info.url)
    expect(a.rel).toContain('noopener')
    expect(a.getAttribute('aria-label')).toContain('w42')
  })
  it('gives a guest the facts, not the tools that change the map', async () => {
    await body(false)
    expect(button('Hide')).toBeUndefined()
    expect(button('GeoJSON')).toBeUndefined()
    expect(button('Copy data')).toBeTruthy()
  })
  it('hides it, keeps it listed, and offers it back', async () => {
    useMapObjectStore.setState({ selection: bridge })
    await act(async () => { root.render(<MapObjectCard viewerApiRef={viewer} canEdit />) })
    act(() => button('Hide')!.click())
    expect(useGeoStore.getState().hiddenFeatures.map((h) => h.id)).toEqual(['w42'])
    expect(host.textContent).toContain('High Bridge is hidden')
    act(() => button('Show again')!.click())
    expect(useGeoStore.getState().hiddenFeatures).toEqual([])
    expect(host.textContent).toBe('')
  })
  it('stands down where the scene explorer shows it', async () => {
    useMapObjectStore.setState({ selection: bridge, hosted: true })
    await act(async () => { root.render(<MapObjectCard viewerApiRef={viewer} canEdit={false} />) })
    expect(host.textContent).toBe('')
  })
})
