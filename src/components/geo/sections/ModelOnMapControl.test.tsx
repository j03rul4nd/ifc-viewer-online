// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GeoControllerProvider, type GeoController } from '../useGeoController'
import { ModelOnMapControl } from './ModelOnMapControl'
import { useGeoStore } from '../../../stores/geoStore'
import { useSceneStore } from '../../../stores/sceneStore'
import { useValidationStore } from '../../../stores/validationStore'

vi.mock('react-i18next', async (real) => ({
  ...(await real<object>()),
  useTranslation: () => ({ t: (k: string, v?: Record<string, unknown>) => (v ? `${k} ${Object.values(v).join(' ')}` : k) }),
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root, host: HTMLElement
const raiseModel = vi.fn(async () => undefined)
const fit = { zeroY: 0, pavementY: 0, topM: 43, bottomM: 34, reachesStreet: false, liftM: 0, stated: true }
const ctl = {
  getGeo: async () => ({ measureFit: () => fit }), raiseModel,
  viewerApiRef: { current: { getStoreyLevels: async () => [{ name: 'Hall', y: 35 }, { name: 'Street', y: 40 }] } },
} as unknown as GeoController

beforeEach(async () => {
  useSceneStore.setState({ models: [{ id: 'm1', fileName: 'a.ifc', visible: true }] as never, activeModelId: 'm1' })
  useValidationStore.setState({ spatialTrees: { m1: [{ ifcClass: 'IFCBUILDING', name: 'Accés metro', children: [] }] } as never })
  useGeoStore.setState({
    mapMode: 'on', suppressContext: true, editing: false, keptFeatures: [], modelKinds: {},
    modelDepths: { m1: { topM: 43, bottomM: 34, mouths: [] } },
    hiddenByModels: [{ id: 'n1', kind: 'furniture', why: 'mouth', name: 'Drassanes' }, { id: 'w2', kind: 'building', why: 'same' }] as never,
  })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root.render(<GeoControllerProvider value={ctl}><ModelOnMapControl /></GeoControllerProvider>) })
})
afterEach(() => { act(() => root.unmount()); host.remove() })
const button = (text: string): HTMLButtonElement => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!

describe('the model on the map', () => {
  it('says what the file is, and takes the user at their word', async () => {
    const pick = host.querySelector('select')!
    expect(pick.value).toBe('metro-entrance')
    await act(async () => { pick.value = 'station'; pick.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(useGeoStore.getState().modelKinds.m1).toBe('station')
    await act(async () => { button('kindAuto').click() })
    expect(useGeoStore.getState().modelKinds.m1).toBeUndefined()
  })
  it('proposes the height with its reason and moves nothing until asked', async () => {
    expect(host.textContent).toContain('heightStorey Street 40.0')
    expect(host.textContent).toContain('heightStated')
    expect(raiseModel).not.toHaveBeenCalled()
    await act(async () => { button('modelOnMap.lower').click() })
    expect(raiseModel).toHaveBeenCalledWith(-40)
  })
  it('lists what it took off the map with the reason, and brings any of it back', async () => {
    await act(async () => { button('modelOnMap.hidden 2').click() })
    expect(host.textContent).toContain('Drassanes')
    expect(host.textContent).toContain('modelOnMap.why.mouth')
    await act(async () => { button('hiddenRestore').click() })
    expect(useGeoStore.getState().keptFeatures).toEqual(['n1'])
  })
})
