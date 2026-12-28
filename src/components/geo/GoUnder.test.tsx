// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { GeoControllerProvider } from './useGeoController'
import { GoUnder } from './GoUnder'
import { lookUnder } from '../../lib/layers/look-under'
import { useGeoStore } from '../../stores/geoStore'

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true

it('turns the ground to glass when somebody connects something buried, and leaves a view below alone', () => {
  const setSubsurfaceMode = vi.fn(), ctl = { setSubsurfaceMode, getGeo: () => null } as never, root = createRoot(document.createElement('div'))
  act(() => { useGeoStore.setState({ mapMode: 'on', subsurfaceMode: 'surface' }); root.render(<GeoControllerProvider value={ctl}><GoUnder /></GeoControllerProvider>) })
  act(() => lookUnder())
  expect(setSubsurfaceMode).toHaveBeenCalledExactlyOnceWith('xray')
  for (const now of [{ subsurfaceMode: 'cut' }, { subsurfaceMode: 'surface', mapMode: 'off' }] as const) {
    act(() => useGeoStore.setState(now))
    act(() => lookUnder())
  }
  act(() => root.unmount())
  lookUnder()
  expect(setSubsurfaceMode).toHaveBeenCalledTimes(1)
})
