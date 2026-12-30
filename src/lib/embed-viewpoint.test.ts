import { afterEach, expect, it, vi } from 'vitest'
import { setSceneDatumProvider } from './bcf-viewpoint'
import { fillOf, framed, showAcross, showViewpoint, takeViewpoint, viewTowards } from './embed-viewpoint'

const cam = { position: { x: 10, y: 2, z: 5 }, direction: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 }, target: { x: 0, y: 0, z: 0 }, fovDeg: 60, aspect: 1.5 }
const viewer = () => ({ getCameraViewpoint: () => cam, setCameraViewpoint: vi.fn(), getSectionPlanes: () => [{ point: { x: 1, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } }], applySectionPlanes: vi.fn(), takeSnapshot: () => 'data:image/png;base64,AA' })
const finder = (found: string[]) => ({
  findElements: vi.fn(async () => found.map((g, i) => ({ expressId: i + 1, modelId: 'm', globalId: g, ifcClass: 'IFCDOOR', name: g }))),
  clearSelection: vi.fn(), setSpotlight: vi.fn(async () => undefined), setCameraLookAt: vi.fn(),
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
  expect(f.setSpotlight).toHaveBeenCalledWith([{ modelId: 'm', ids: [1, 2] }])
  // The next issue has none of its elements here: nothing stays painted.
  const g = finder([]); await showViewpoint(v, g, { guid: 'x', componentGuids: ['z'] })
  expect(g.setSpotlight).toHaveBeenCalledWith(null)
})
it('says when an issue has more elements than it looks for', async () => {
  const many = Array.from({ length: 3001 }, (_, i) => `g${i}`)
  expect(await showViewpoint(viewer(), finder(many.slice(0, 3000)), { guid: 'x', componentGuids: many })).toEqual({ found: 3000, of: 3000, total: 3001 })
})

// Two versions of one file: the same names and GlobalIds, in models 'old' and 'new'.
type AcrossFinder = Parameters<typeof showAcross>[1]
function scene(o: { ids: Record<string, Record<string, number>>; boxAt?: Record<string, number | null>; datum?: Record<string, { x: number; y: number; z: number }>; parts?: number[] }) {
  let at = { ...cam }
  const v = { ...viewer(), getCameraViewpoint: () => at }
  const setVisible = vi.fn(async () => undefined)
  const f = {
    clearSelection: vi.fn(), setSpotlight: vi.fn(async () => undefined), waitForModelIdle: vi.fn(async () => 'idle'),
    findElements: vi.fn(async (q: { globalId: string[]; modelId?: string }) => Object.entries(o.ids).filter(([m]) => !q.modelId || m === q.modelId).flatMap(([m, all]) => q.globalId.filter((g) => all[g]).map((g) => ({ modelId: m, expressId: all[g], globalId: g })))),
    getElementsBox: vi.fn(async (_ids: number[], m: string) => { const x = o.boxAt?.[m] === undefined ? 0 : o.boxAt[m]; return x === null ? null : { min: { x, y: 0, z: 0 }, max: { x: x + 2, y: 2, z: 2 } } }),
    getModelBounds: () => null,
    getModelCoordination: (m: string) => o.datum?.[m] ?? null,
    getFragmentsModel: () => ({ getItemsChildren: async () => o.parts ?? [], setVisible }),
    setCameraLookAt: vi.fn((position, target) => { at = { ...at, position, target } }),
  }
  return { v, f: f as unknown as AcrossFinder & typeof f, setVisible, target: () => at.target, position: () => at.position }
}
const both = (now: string[], before: string[], shift?: [number, number, number]) => [{ modelId: 'old', globalIds: before, ...(shift ? { shift } : {}) }, { modelId: 'new', globalIds: now }]

it('counts and paints each version by itself, although both have the same GlobalIds', async () => {
  const s = scene({ ids: { old: { a: 1, b: 2 }, new: { a: 7 } } })
  expect(await showAcross(s.v, s.f, { models: both(['a', 'b'], ['a']), look: 'new' })).toEqual({ models: [{ modelId: 'old', found: 1, of: 1, drawn: true }, { modelId: 'new', found: 1, of: 2, drawn: true }] })
  expect(s.f.setSpotlight).toHaveBeenCalledWith([{ modelId: 'old', ids: [1] }, { modelId: 'new', ids: [7] }])
  expect(s.setVisible).toHaveBeenCalledWith([7], true)
})
it('frames the element where it was and where it is, the same from either version', async () => {
  const seen = []
  for (const look of ['old', 'new']) { const s = scene({ ids: { old: { a: 1 }, new: { a: 7 } }, boxAt: { old: 0, new: 10 } }); await showAcross(s.v, s.f, { models: both(['a'], ['a']), look }); seen.push([s.target(), s.position()]) }
  expect(seen[0][0].x).toBe(6); expect(seen[1]).toEqual(seen[0])
})
it('a shift of the whole model and the datum of each one come off: the same place in both', async () => {
  // Drawn 10 m apart by the shift; the new one is drawn near the origin although its file has map coordinates.
  const s = scene({ ids: { old: { a: 1 }, new: { a: 7 } }, boxAt: { old: 0, new: 0 }, datum: { new: { x: -430000, y: 0, z: 4580000 } } })
  const models = both(['a'], ['a'], [430000, 4580000, 0])
  await showAcross(s.v, s.f, { models, look: 'new' }); expect(s.target()).toEqual({ x: 1, y: 1, z: 1 })
  const t = scene({ ids: { old: { a: 1 }, new: { a: 7 } }, boxAt: { old: 0, new: 10 } })
  await showAcross(t.v, t.f, { models: both(['a'], ['a'], [10, 0, 0]), look: 'new' }); expect(t.target().x).toBe(11)
  await showAcross(t.v, t.f, { models: both(['a'], ['a'], [10, 0, 0]), look: 'old', from: 'new' }); expect(t.target().x).toBe(1)
})
it('keeps the camera of the person, and goes back to the element only when asked and out of sight', async () => {
  const ids = { old: { a: 1 }, new: { a: 7 } }
  const s = scene({ ids, boxAt: { old: 300, new: 0 } }), models = both(['a'], ['a'])
  await showAcross(s.v, s.f, { models, look: 'old', from: 'new' }); expect(s.f.setCameraLookAt).not.toHaveBeenCalled()
  await showAcross(s.v, s.f, { models, look: 'old', from: 'new', refit: true }); expect(s.target().x).toBe(151)
  const near = scene({ ids, boxAt: { old: 10, new: 10 } })
  await showAcross(near.v, near.f, { models, look: 'old', from: 'new', refit: true }); expect(near.f.setCameraLookAt).not.toHaveBeenCalled()
})
it('an element deleted, without a shape or nowhere is told apart', async () => {
  const gone = scene({ ids: { old: { a: 1 }, new: {} } })
  expect((await showAcross(gone.v, gone.f, { models: both([], ['a']), look: 'new' })).models[1]).toEqual({ modelId: 'new', found: 0, of: 0, drawn: false })
  expect(gone.f.setCameraLookAt).toHaveBeenCalled(); expect(gone.f.setSpotlight).toHaveBeenCalledWith([{ modelId: 'old', ids: [1] }, { modelId: 'new', ids: [] }])
  const flat = scene({ ids: { old: {}, new: { a: 7 } }, boxAt: { new: null } })
  expect((await showAcross(flat.v, flat.f, { models: both(['a'], []), look: 'new' })).models[1]).toMatchObject({ found: 1, drawn: false })
  const none = scene({ ids: { old: {}, new: {} } })
  await showAcross(none.v, none.f, { models: both(['z'], ['z']), look: 'new' })
  expect(none.f.setCameraLookAt).not.toHaveBeenCalled(); expect(none.f.setSpotlight).toHaveBeenCalledWith(null)
  await expect(showAcross(none.v, none.f, { models: both([], []), look: 'other' })).rejects.toThrow('No model')
})
it('paints the parts of a stair with it', async () => {
  const s = scene({ ids: { old: {}, new: { a: 7 } }, parts: [8, 9] })
  await showAcross(s.v, s.f, { models: both(['a'], []), look: 'new' })
  expect(s.f.setSpotlight).toHaveBeenCalledWith([{ modelId: 'old', ids: [] }, { modelId: 'new', ids: [7, 8, 9] }])
})
it('looks from the corner of the building the element is nearest to', () => {
  const at = (x: number, z: number) => ({ min: { x, y: 0, z }, max: { x: x + 1, y: 3, z: z + 1 } }), building = { min: { x: -20, y: 0, z: -10 }, max: { x: 20, y: 9, z: 10 } }
  expect([[19, 9], [-20, 9], [-20, -10], [19, -10], [0, 0]].map(([x, z]) => Math.round(viewTowards(at(x, z), building).azimuthDeg))).toEqual([45, 135, -135, -45, 45])
  expect(viewTowards(at(-20, -10), null).azimuthDeg).toBeCloseTo(45)
})

it('elements all over the building fill the picture; one of them leaves room for what is around it', () => {
  const cube = (n: number) => ({ min: { x: 0, y: 0, z: 0 }, max: { x: n, y: n, z: n } })
  expect([fillOf(cube(40), cube(40)), fillOf(cube(20), cube(40)), fillOf(cube(1), cube(40)), fillOf(cube(60), cube(40)), fillOf(cube(1), null)].map((x) => +x.toFixed(2))).toEqual([0.85, 0.49, 0.32, 0.85, 0.32])
  // A mark at the origin, far away: the building looks three times as big, and what is 60 m long still fills the picture.
  expect(fillOf(cube(35), cube(120))).toBe(0.85)
})

it('a wall of a small house is seen with the whole house; a door, or a wall of a big building, from nearer', () => {
  const cube = (n: number, at = 0) => ({ min: { x: at, y: 0, z: 0 }, max: { x: at + n, y: n, z: n } })
  expect(framed(cube(6), cube(12))).toEqual({ box: cube(12), fill: 0.85 }); expect(framed(cube(6, 9), cube(12)).box.max.x).toBe(15)
  for (const [a, b] of [[1, 12], [30, 60]]) expect(framed(cube(a), cube(b))).toEqual({ box: cube(a), fill: fillOf(cube(a), cube(b)) })
  expect(framed(cube(3), null)).toEqual({ box: cube(3), fill: 0.32 })
})

// A stored view: with its camera, what it hides and its cuts.
import { modelRegistry } from './model-registry'
const building = (o: { size?: number } = {}) => {
  const ids: Record<string, number> = { wall: 1, slab: 2, stair: 3 }, out = new Set([9]), all = [1, 2, 3, 31, 9]
  const f = { ...finder([]), findElements: vi.fn(async (q: { globalId: string[] }) => q.globalId.flatMap((g) => (ids[g] ? [{ modelId: 'm', expressId: ids[g], globalId: g }] : []))),
    getModelBounds: () => ({ center: { x: 0, y: 0, z: 0 }, size: { x: o.size ?? 20, y: 10, z: 20 } }),
    getFragmentsModel: () => ({ getItemsChildren: async (l: number[]) => (l.includes(3) ? [31] : []), getItemsByVisibility: async (v: boolean) => all.filter((x) => out.has(x) !== v), setVisible: async (l: number[], v: boolean) => { for (const x of l) if (v) out.delete(x); else out.add(x) } }) }
  modelRegistry.clear(); modelRegistry.register({ modelId: 'm' } as never)
  return { f: f as unknown as Parameters<typeof showViewpoint>[1], out: () => [...out].sort((a, b) => a - b) }
}
const from = { cameraPosition: { x: 5, y: 2, z: 5 }, cameraDirection: { x: 0, y: 0, z: -1 } }
it('hides what the view hides, with its parts, and the next one gives it back; the rooms stay hidden', async () => {
  const b = building(), v = viewer()
  await showViewpoint(v, b.f, { guid: 'a', ...from, seen: { all: true, except: ['slab', 'stair', 'nowhere'] } }); expect(b.out()).toEqual([2, 3, 9, 31])
  await showViewpoint(v, b.f, { guid: 'b', ...from, seen: { all: false, except: ['stair'] } }); expect(b.out()).toEqual([1, 2, 9])
  await showViewpoint(v, b.f, { guid: 'c', ...from, seen: { all: false, except: ['nowhere'] } }); expect(b.out()).toEqual([9])
  expect(v.setCameraViewpoint).toHaveBeenCalledTimes(3)
})
it('a camera of another place, where nothing would be drawn, goes to the elements and says so', async () => {
  const b = building(), v = viewer(), far = { ...from, cameraPosition: { x: 565000, y: 2, z: -5934000 } }
  expect(await showViewpoint(v, b.f, { guid: 'a', ...far, componentGuids: ['wall'], clippingPlanes: [{ location: { x: 565000, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }] })).toEqual({ found: 1, of: 1, away: true })
  expect(v.setCameraViewpoint).not.toHaveBeenCalled(); expect(b.f.setCameraLookAt).toHaveBeenCalled(); expect(v.applySectionPlanes).toHaveBeenCalledWith([])
  expect(await showViewpoint(v, b.f, { guid: 'a', ...from, componentGuids: ['wall'] })).toEqual({ found: 1, of: 1 })
})
