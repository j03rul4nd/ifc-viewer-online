import { afterEach, expect, it, vi } from 'vitest'

const kept = vi.hoisted(() => ({ had: null as unknown, keep: vi.fn() }))
vi.mock('./store', () => ({ siteModelKept: async () => kept.had, keepSiteModel: kept.keep }))
vi.mock('../workspace/round-clash/run', () => ({ MAX_FILE: 1000 }))
import { siteModelOf } from './site-model'

/** What each worker answers, by its name; nothing: it did not arrive. */
const workers = (says: Record<string, unknown>): void => { vi.stubGlobal('Worker', class {
  onmessage: ((e: { data: unknown }) => void) | null = null; onerror: ((e: { preventDefault(): void; message: string }) => void) | null = null; name: string
  constructor(_: URL, o: { name: string }) { this.name = o.name }
  postMessage(): void { setTimeout(() => (says[this.name] ? this.onmessage?.({ data: says[this.name] }) : this.onerror?.({ preventDefault() {}, message: '' }))) }
  terminate(): void {}
}) }
const net = (on: boolean): void => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on) }, file = async (): Promise<Blob> => new Blob(['ISO-10303-21;'])
const PLAN = { type: 'done', storeys: [], plans: [], rooms: [], fit: {} }
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); kept.keep.mockClear(); kept.had = null })

it('without network the reader does not arrive, and the file is not blamed', async () => {
  workers({}); net(false); expect(await siteModelOf('d', file)).toBe('no-network'); net(true); expect(await siteModelOf('d', file)).toBe('unreadable')
})
it('what was kept is still good without network', async () => { workers({}); net(false); kept.had = { v: 1 }; expect(await siteModelOf('d', file)).toEqual({ v: 1 }) })
it('a place that could not be looked for is not kept as if there were none', async () => {
  workers({ 'evidence-plan': PLAN }); net(false); expect(typeof await siteModelOf('d', file)).toBe('object'); expect(kept.keep).not.toHaveBeenCalled()
  net(true); await siteModelOf('d', file); expect(kept.keep).toHaveBeenCalledTimes(1)
})
