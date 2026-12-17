import { afterEach, expect, it, vi } from 'vitest'
import { setSceneDatumProvider } from './bcf-viewpoint'
import { showViewpoint, takeViewpoint } from './embed-viewpoint'

const cam = { position: { x: 10, y: 2, z: 5 }, direction: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 }, target: { x: 0, y: 0, z: 0 }, fovDeg: 60, aspect: 1.5 }
const viewer = () => ({ getCameraViewpoint: () => cam, setCameraViewpoint: vi.fn(), getSectionPlanes: () => [{ point: { x: 1, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } }], applySectionPlanes: vi.fn(), takeSnapshot: () => 'data:image/png;base64,AA' })
const finder = (found: string[]) => ({
  findElements: vi.fn(async () => found.map((g, i) => ({ expressId: i + 1, modelId: 'm', globalId: g, ifcClass: 'IFCDOOR', name: g }))),
  clearSelection: vi.fn(), setPresentationLook: vi.fn(async () => undefined), setCameraLookAt: vi.fn(),
  getElementsBox: vi.fn(async () => ({ min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 2, z: 1 } })),
}) as unknown as Parameters<typeof showViewpoint>[1]
afterEach(() => setSceneDatumProvider(() => null))

it('leaves a scene in real coordinates and lands in another one at the same place', async () => {
  setSceneDatumProvider(() => ({ x: -400000, y: 0, z: 4600000 }))
  const vp = takeViewpoint(viewer())!
  expect(vp.cameraPosition).toEqual({ x: 400010, y: 2, z: -4599995 })
  setSceneDatumProvider(() => ({ x: -400001, y: 0, z: 4600000 }))
  const v = viewer()
  await showViewpoint(v, finder([]), vp)
  expect(v.setCameraViewpoint).toHaveBeenCalledWith({ x: 9, y: 2, z: 5 }, cam.direction)
  expect(v.applySectionPlanes.mock.calls[0][0][0].point.x).toBe(0)
})
it('without a camera goes to the elements, paints them and counts the ones missing', async () => {
  const v = viewer(), f = finder(['a', 'b'])
  expect(await showViewpoint(v, f, { guid: 'x', componentGuids: ['a', 'b', 'c', 'a'] })).toEqual({ found: 2, of: 3 })
  expect(v.setCameraViewpoint).not.toHaveBeenCalled()
  expect(f.setCameraLookAt).toHaveBeenCalled()
  expect(vi.mocked(f.setPresentationLook).mock.calls[0][0]?.overrides).toEqual([{ modelId: 'm', ids: [1, 2], color: '#d6402b' }])
  // The next issue has none of its elements here: nothing stays painted.
  const g = finder([]); await showViewpoint(v, g, { guid: 'x', componentGuids: ['z'] })
  expect(g.setPresentationLook).toHaveBeenCalledWith(null)
})
