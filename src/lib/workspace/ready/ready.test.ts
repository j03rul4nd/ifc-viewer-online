// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CacheEntry } from '../../../types'

const S = vi.hoisted(() => ({ cache: new Map<string, { fragments: ArrayBuffer; meta: Record<string, unknown> }>(), budget: 1e6, blob: null as Blob | null, constrained: false }))
vi.mock('../cde/store', () => ({ localCdeStore: { getBlob: async () => S.blob } }))
vi.mock('../projects/store', () => ({ keptFile: async (id?: string) => (id ? { id } : null), loadProjects: () => [] }))
vi.mock('../../cache-repository', () => { const ok = (value: unknown) => ({ ok: true, value }); return { cacheRepo: {
  isAvailable: () => true, listEntries: async () => ok([...S.cache].map(([key, e]) => ({ key, ...e.meta }))), getBudget: async () => ok(S.budget),
  findEntry: async (k: string) => ok(S.cache.get(k) ? { fragments: new Uint8Array(S.cache.get(k)!.fragments), meta: S.cache.get(k)!.meta } : null),
  saveEntry: async (k: string, x: { fragments: ArrayBuffer; meta: Record<string, unknown> }) => { S.cache.set(k, x); return ok(undefined) }, deleteEntry: async (k: string) => { S.cache.delete(k); return ok(undefined) },
} } })
vi.mock('../../loading/device-profile', () => ({ isHeavyConvert: (n: number) => S.constrained && n > 4 }))
const { prepareOne, fileOf, readyOf, keepMade } = await import('./ready'), { buildCacheKey } = await import('../../opfs-cache'), { fingerprintBlob } = await import('../../loading/fingerprint')
const d = { id: 'd1', fileName: 'S.ifc', at: '2027-03-02T10:00:00.000Z', fileId: 'f1', size: 5, sha256: 'aa' } as never, convert = vi.fn(async () => ({ fragments: new Uint8Array([1, 2, 3]).buffer as ArrayBuffer })), go = (): Promise<string> => prepareOne(d, convert, new AbortController().signal)
beforeEach(() => { S.cache.clear(); S.budget = 1e6; S.constrained = false; S.blob = new Blob(['12345']); convert.mockClear() })

describe('what arrived is ready before it is opened', () => {
  it('is left where the viewer looks for it, with the print the viewer asks for, and only once', async () => {
    expect(await go()).toBe('made')
    const file = fileOf(S.blob!, d), e = S.cache.get(buildCacheKey(file))!
    expect(file.lastModified).toBe(Date.parse('2027-03-02T10:00:00.000Z')); expect((e.meta as unknown as CacheEntry).contentHash).toBe(await fingerprintBlob(file)); expect((e.meta as unknown as CacheEntry).fragmentsSize).toBe(3)
    expect(await go()).toBe('there'); expect(convert).toHaveBeenCalledTimes(1)
  })
  it('takes what its cover was drawn with, when it is of the very same bytes', async () => {
    const key0 = buildCacheKey({ name: 'S.ifc', size: 5, lastModified: 0 }), put = (contentHash: string): void => { S.cache.set(key0, { fragments: new Uint8Array([9]).buffer as ArrayBuffer, meta: { fragmentsSize: 1, contentHash } }) }
    put('f2:5:aa'); expect(await go()).toBe('taken'); expect(convert).not.toHaveBeenCalled(); expect([...S.cache.keys()]).toEqual([buildCacheKey(fileOf(S.blob!, d))])
    S.cache.clear(); put('f2:5:bb'); expect(await go()).toBe('made'); expect(S.cache.has(key0)).toBe(true)
  })
  it('without its file, without room or in a small device it is not made, and nothing of before is thrown out', async () => {
    S.cache.set('other', { fragments: new ArrayBuffer(4), meta: { fragmentsSize: 4 } }); S.budget = 6; expect(await go()).toBe('no-room'); expect([...S.cache.keys()]).toEqual(['other'])
    S.budget = 1e6; S.constrained = true; expect(await go()).toBe('too-big'); S.blob = null; expect(await go()).toBe('no-file')
  })
  it('comparing draws with the same one, and leaves the one that it had to make', async () => {
    expect(await readyOf(d)).toBeNull(); await keepMade(d, { fragments: new Uint8Array([7]).buffer as ArrayBuffer }); expect([...(await readyOf(d))!]).toEqual([7]); expect(await go()).toBe('there')
  })
  it('one that was stopped half way leaves nothing', async () => {
    const c = new AbortController(); await expect(prepareOne(d, async () => { c.abort(); return { fragments: new ArrayBuffer(1) } }, c.signal)).rejects.toThrow(); expect(S.cache.size).toBe(0)
  })
})
