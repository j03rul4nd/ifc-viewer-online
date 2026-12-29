// A version whose file is here and not its pieces: they are read again, once, and
// whoever asks meanwhile is told that they are on their way.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Delivery } from '../projects/model'

const s = vi.hoisted(() => ({ read: [] as string[], has: new Set<string>(), files: {} as Record<string, { size: number } | null>, bad: new Set<string>() }))
vi.mock('../projects/store', () => ({ keptFile: async (id: string) => s.files[id] ?? null }))
vi.mock('./store', () => ({ hasSnapshot: async (id: string) => s.has.has(id) }))
vi.mock('./prepare', () => ({ modelOf: async (d: Delivery) => { s.read.push(d.id); await new Promise((r) => setTimeout(r, 1)); if (s.bad.has(d.id)) return { snapshot: null }; s.has.add(d.id); return { snapshot: {} } } }))
const d = (id: string, fileId: string | undefined = `f${id}`): Delivery => ({ id, fileId }) as Delivery
beforeEach(() => { vi.resetModules(); s.read = []; s.has = new Set(['here']); s.files = { fa: { size: 10 }, fb: { size: 10 }, fhere: { size: 10 }, fbig: { size: 2e9 }, fbad: { size: 1 } }; s.bad = new Set(['bad']) })

describe('what was read of a file, read again', () => {
  it('only the ones that have their file and not their pieces, one at a time and once', async () => {
    const m = await import('./reread'), list = [d('a'), d('here'), d('nofile', undefined), d('lost'), d('big'), d('b')]
    await Promise.all([m.rereadMissing(list), m.rereadMissing(list)]); await m.rereadsEnded(); expect(s.read).toEqual(['a', 'b']); expect([...s.has]).toEqual(['here', 'a', 'b'])
  })
  it('one that cannot be read is not tried for ever', async () => { const m = await import('./reread'); await m.rereadMissing([d('bad')]); await m.rereadsEnded(); await m.rereadMissing([d('bad')]); await m.rereadsEnded(); expect(s.read).toEqual(['bad']) })
})
