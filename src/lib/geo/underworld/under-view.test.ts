import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { createUnderView, type UnderHost } from './under-view'

const city = new THREE.Group()
const host = (): UnderHost => {
  const eye = new THREE.Vector3(0, 100, 100), aim = new THREE.Vector3(), canvas = { addEventListener() {}, removeEventListener() {}, clientWidth: 800, clientHeight: 600 }
  return {
    scene: new THREE.Scene(), renderer: { domElement: canvas, toneMappingExposure: 1 } as unknown as THREE.WebGLRenderer, camera: () => new THREE.PerspectiveCamera(),
    controls: { getPosition: (o) => o.copy(eye), getTarget: (o) => o.copy(aim), setLookAt: (a, b, c, d, e, f) => { eye.set(a, b, c); aim.set(d, e, f) } },
    cityRoot: () => city, model: () => null, relight() {}, fill() {}, trains: () => null,
  }
}
const nothing = { features: [], railFeatures: [], opts: { anchorLat: 41.38, anchorLon: 2.17 }, given: [] } as unknown as Parameters<ReturnType<typeof createUnderView>['build']>[0]

describe('going under the street', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  it('shows what is there also when one frame takes longer than the dimming', async () => {
    const view = createUnderView(host())
    view.setClock(1000); view.enter()
    view.update(0)
    await view.build(nothing)
    // The first frame after the build, seconds later: a slow machine.
    view.setClock(9000); view.update(0)
    expect(view.active()).toBe(true)
    expect(view.root.visible).toBe(true)
    view.dispose()
  })
  it('shows it to whoever asks for less motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const view = createUnderView(host())
    view.enter(); view.update(100)
    await view.build(nothing)
    view.update(200)
    expect(view.root.visible).toBe(true)
    view.dispose()
  })
})
