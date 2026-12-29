import * as THREE from 'three'
import { beforeEach, expect, it, vi } from 'vitest'
import { showAcross } from '../embed-viewpoint'
import type { V3 } from './see'

type Finder = Parameters<typeof showAcross>[1]
const BLUE = '#4d94ff', AMBER = '#ffb000'
/** Elements by GlobalId, metres of the scene (y up); null has no shape. */
const things: Record<string, [V3, V3] | null> = {
  wall: [[-3, 0, -0.1], [3, 3, 0.1]], pipe: [[-0.1, 1, -2], [0.1, 1.2, 2]], other: [[1, 1, -2], [1.2, 1.2, 2]], twin: [[-3, 0, -0.1], [3, 3, 0.1]], mute: null, faraway: [[50, 0, 0], [51, 1, 1]],
  post: [[-0.15, 0, -0.15], [0.15, 3, 0.15]], ductWas: [[-4, 2, -0.2], [4, 2.4, 0.2]], ductNow: [[-4, 2, 0.5], [4, 2.4, 0.9]],
}
const box = (min: V3, max: V3): ArrayLike<number> => new THREE.BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]).toNonIndexed().translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2).getAttribute('position').array
const names = Object.keys(things)
let read: string[] = [], held: Promise<void> | null = null
function stage() {
  const scene = new THREE.Scene(), cam = { position: { x: 9, y: 9, z: 9 }, target: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 }, fovDeg: 60, aspect: 0.8 }
  const viewer = { getCameraViewpoint: () => cam, setCameraViewpoint: vi.fn(), getSectionPlanes: () => [], applySectionPlanes: vi.fn(), takeSnapshot: () => '' }
  const model = {
    object: new THREE.Object3D(), getLocalIdsByGuids: async (g: string[]) => g.map((x) => (names.includes(x) ? names.indexOf(x) + 1 : null)), getItemsChildren: async () => [],
    getItemsGeometry: async (ids: number[]) => { await held; read.push(...ids.map((i) => names[i - 1])); return ids.map((i) => { const t = things[names[i - 1]]; return t ? [{ positions: box(...t), transform: new THREE.Matrix4() }] : [] }) },
  }
  const f = { clearSelection: vi.fn(), setSpotlight: vi.fn(async () => undefined), waitForModelIdle: async () => 'idle', getModelBounds: () => null, getModelCoordination: () => null, getFragmentsModel: () => model, setCameraLookAt: vi.fn(), drawingHost: () => ({ scene, requestRender: () => {} }) }
  const show = (a: string, b: string, o: object = {}) => showAcross(viewer as never, f as unknown as Finder, { models: [{ modelId: 'x', globalIds: [a], color: AMBER, more: [] }, { modelId: 'y', globalIds: [b], color: BLUE, more: [] }], look: 'x', theme: 'light', around: { at: [0, 0, 1.1], reach: 2.5 }, ...o } as never)
  /** What is drawn, in the order the graphics card gets it. */
  const drawn = () => {
    const all = scene.getObjectByName('crossing-pair')?.children.filter((o) => (o as THREE.Mesh).isMesh && !(o as { isLineSegments2?: boolean }).isLineSegments2) as THREE.Mesh[] | undefined
    return (all ?? []).map((o) => ({ blue: o.geometry.getAttribute('color').getZ(0) > 0.3, order: o.renderOrder, clear: (o.material as THREE.Material).transparent, age: (o.material as THREE.Material & { id: number }).id }))
      .sort((a, b) => Number(a.clear) - Number(b.clear) || a.order - b.order || a.age - b.age).map((x) => `${x.blue ? 'blue' : 'amber'} ${x.clear ? 'after' : 'first'}`)
  }
  return { scene, f, show, drawn }
}
beforeEach(() => { read = []; held = null })

it('both are drawn, the small one last, whatever was on the screen before', async () => {
  // One of the two went missing when its paint was older than the paint of the big one.
  const fresh = stage(); await fresh.show('wall', 'pipe')
  const want = fresh.drawn()
  expect(want[0]).toBe('amber first'); expect(want[want.length - 1]).toBe('blue after')
  const s = stage()
  for (const [a, b] of [['pipe', 'wall'], ['wall', 'pipe'], ['wall', 'twin'], ['pipe', 'other'], ['wall', 'pipe']]) await s.show(a, b)
  expect(s.drawn()).toEqual(want)
  expect(s.scene.children.filter((x) => x.name === 'crossing-pair')).toHaveLength(1)
  // The library paints neither: it only fades everything.
  expect(s.f.setSpotlight).toHaveBeenLastCalledWith([{ modelId: 'x', ids: [] }, { modelId: 'y', ids: [] }])
})
it('until the new one is there, the one before is not', async () => {
  const s = stage(); await s.show('wall', 'pipe')
  let go = () => {}
  held = new Promise((r) => { go = r })
  const wait = s.show('other', 'wall')
  await vi.waitFor(() => expect(s.drawn()).toEqual([]))
  go(); await wait; expect(s.drawn().length).toBeGreaterThan(1)
})
it('one made ready is not read again, and says how much of each is seen', async () => {
  const s = stage(); await s.show('pipe', 'wall', { prepare: true })
  expect(s.drawn()).toEqual([]); expect(s.f.setCameraLookAt).not.toHaveBeenCalled()
  read = []
  const r = await s.show('pipe', 'wall') as { share?: number[]; how?: unknown }
  expect(read).toEqual([]); expect(Math.min(...r.share!)).toBeGreaterThan(0.01); expect(s.f.setCameraLookAt).toHaveBeenCalledTimes(1)
})
it('says who has no shape and who is somewhere else', async () => {
  const s = stage()
  const mute = await s.show('wall', 'mute') as { models: Array<{ found: number; drawn: boolean; away?: boolean }> }
  expect(mute.models).toMatchObject([{ drawn: true }, { found: 1, drawn: false }])
  expect((await s.show('wall', 'faraway') as typeof mute).models.map((m) => !!m.away)).toEqual([false, true])
})
it('something else on the screen takes the crossing away', async () => {
  const s = stage(); await s.show('wall', 'pipe')
  await s.show('wall', 'pipe', { wipe: true, models: [], look: '', around: undefined })
  expect(s.drawn()).toEqual([])
})
it('mended, it is seen from where it crossed: the camera is the same in both versions, and nobody says it is out of place', async () => {
  const was = [{ modelId: 'x', globalIds: ['wall'], color: AMBER, more: [] }, { modelId: 'y', globalIds: ['pipe'], color: BLUE, more: [] }]
  const a = stage(); await a.show('wall', 'pipe')
  const b = stage(), r = await b.show('wall', 'faraway', { other: { models: was, stand: true } }) as { models: Array<{ away?: boolean }>; apart?: boolean }
  expect(b.f.setCameraLookAt.mock.calls).toEqual(a.f.setCameraLookAt.mock.calls)
  expect([r.models.some((m) => m.away), r.apart]).toEqual([false, undefined])
  // Only what there is now is drawn, and pressing the version before does not move the camera.
  expect(b.scene.children.filter((x) => x.name === 'crossing-pair')).toHaveLength(1)
  await b.show('wall', 'pipe', { from: 'x', other: { models: [{ modelId: 'y', globalIds: ['faraway'], color: BLUE, more: [] }] } })
  expect(b.f.setCameraLookAt).toHaveBeenCalledTimes(1)
})

it('mended and near: it says how much air there is, shows it, and pressing the version before is the same place', async () => {
  const pair = (b: string) => [{ modelId: 'x', globalIds: ['post'], color: AMBER, more: [] }, { modelId: 'y', globalIds: [b], color: BLUE, more: [] }], around = { at: [0, 0, 2.2], reach: 2.5 }
  const s = stage(), now = await s.show('post', 'ductNow', { around, other: { models: pair('ductWas'), stand: true } }) as { gap?: number; how?: unknown }
  expect(now.gap).toBeCloseTo(0.35, 4); expect(now.how).toBe('solid')
  const lines = () => s.scene.getObjectByName('crossing-pair')!.children.filter((o) => (o as { isLineSegments2?: boolean }).isLineSegments2).length
  expect(lines()).toBe(1)
  // "Back to the element" from the version before chooses again, and it is the same place.
  const was = await s.show('post', 'ductWas', { around, other: { models: pair('ductNow') } }) as { gap?: number }
  expect(was.gap).toBeUndefined(); expect(s.f.setCameraLookAt.mock.calls[1]).toEqual(s.f.setCameraLookAt.mock.calls[0])
})
