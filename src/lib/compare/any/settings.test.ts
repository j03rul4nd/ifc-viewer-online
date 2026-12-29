// "Without losing settings": the viewer of the page is only read. In the browser,
// with everything set, scripts/e2e/compare-keeps-settings.mjs compares the rest.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const made: { calls: string[]; api: Record<string, unknown> }[] = []
vi.mock('../../viewer', async () => {
  const { setSceneDatumProvider } = await import('../../bcf-viewpoint')
  const { useInspectorStore } = await import('../../inspector')
  return {
    createViewer: () => {
      // What a second viewer of the page does on its own.
      setSceneDatumProvider(() => ({ x: 9, y: 9, z: 9 }))
      useInspectorStore.setState({ target: null })
      const calls: string[] = [], known: Record<string, unknown> = { loadFragments: async () => ({ modelId: 'copy' }), getModelBounds: () => ({ center: { x: 0, y: 0, z: 0 }, size: { x: 4, y: 4, z: 4 } }), getCameraViewpoint: () => null, getFragmentsModel: () => null }
      const api = new Proxy({}, { get: (_, k: string) => (...a: unknown[]) => { calls.push(k); return (known[k] as ((...x: unknown[]) => unknown) | undefined)?.(...a) } }) as Record<string, unknown>
      made.push({ calls, api })
      return api
    },
  }
})
vi.mock('../view-paint', () => ({ paintRevision: vi.fn(async () => undefined) }))

import { currentDatumProvider, setSceneDatumProvider } from '../../bcf-viewpoint'
import { useInspectorStore } from '../../inspector'
import type { ViewerAPI } from '../../viewer'
import { hasKeys, takeKeys } from './gate'
import { CompareStage, seenFrom } from './stage'

/** The only things that may be asked to the viewer of the page. */
const READS = ['getCameraViewpoint', 'getModelBounds']

describe('nothing of the page is lost', () => {
  beforeEach(() => { made.length = 0 })
  it('reads the viewer of the page, and gives back what all the viewers share', async () => {
    const asked: string[] = [], main = new Proxy({}, { get: (_, k: string) => () => { asked.push(k); return k === 'getModelBounds' ? { center: { x: 0, y: 0, z: 0 }, size: { x: 4, y: 4, z: 4 } } : { position: { x: 5, y: 5, z: 5 }, target: { x: 0, y: 0, z: 0 } } } }) as unknown as ViewerAPI
    const datum = (): { x: number; y: number; z: number } => ({ x: 1, y: 2, z: 3 }), target = { kind: 'point' } as unknown as ReturnType<typeof useInspectorStore.getState>['target']
    setSceneDatumProvider(datum); useInspectorStore.setState({ target })
    const s = new CompareStage(main, 'model')
    await s.mount({} as HTMLElement)
    await s.load('a', 'a.ifc', async () => new Uint8Array(4)); await s.load('b', 'b.ifc', async () => new Uint8Array(4))
    await s.show({ before: 'a', now: 'b', pair: null }, 'before', null)
    expect([...new Set(asked)].filter((k) => !READS.includes(k))).toEqual([])
    // It opens looking from where the page was looking.
    expect(made[0].calls).toContain('setCameraLookAt')
    s.dispose()
    expect(made[0].calls).toContain('dispose')
    expect(currentDatumProvider()).toBe(datum); expect(useInspectorStore.getState().target).toBe(target)
  })
  it('is left before it has finished opening, and nothing is loaded after', async () => {
    const s = new CompareStage(null)
    let give: (b: Uint8Array) => void = () => {}
    await s.mount({} as HTMLElement)
    const p = s.load('a', 'a.ifc', () => new Promise((ok) => { give = ok }))
    s.dispose(); give(new Uint8Array(4))
    expect(await p).toBeNull(); expect(made[0].calls).not.toContain('loadFragments')
  })
  it('gives the keys to the last one that asked, and back', () => {
    const a = takeKeys(() => {}), b = takeKeys(() => {})
    a(); expect(hasKeys()).toBe(true); b(); expect(hasKeys()).toBe(false)
  })
  it('looks at a change from outside, from above and with what is around', () => {
    const all = { center: { x: 0, y: 0, z: 0 }, size: { x: 80, y: 20, z: 80 } }, v = seenFrom({ min: { x: 30, y: 0, z: -1 }, max: { x: 31, y: 3, z: 1 } }, all, null)
    expect(v.target).toEqual({ x: 30.5, y: 1.5, z: 0 }); expect(v.position.x).toBeGreaterThan(40); expect(v.position.y).toBeGreaterThan(10)
    // In the middle there is no outside: from where one was looking.
    const m = seenFrom({ min: { x: -1, y: 0, z: -1 }, max: { x: 1, y: 3, z: 1 } }, all, { position: { x: -9, y: 3, z: 0 }, target: { x: 0, y: 0, z: 0 } })
    expect(m.position.x).toBeLessThan(-5)
    // A thin wall is never seen on its edge.
    for (const x of [-30, -5, 5, 30]) { const w = seenFrom({ min: { x, y: 0, z: 34 }, max: { x: x + 0.1, y: 3, z: 38 } }, all, null), dx = w.position.x - w.target.x, dz = w.position.z - w.target.z; expect(Math.abs(dx) / Math.hypot(dx, dz)).toBeGreaterThan(0.59) }
  })
})
