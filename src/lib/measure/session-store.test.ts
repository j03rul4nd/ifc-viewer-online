import { describe, expect, it } from 'vitest'
import { eraseSession, loadSession, saveSession, saveSessionNow, type SessionBackend } from './session-store'

/** The little of IndexedDB this uses, over a Map. */
function fakeIdb(): IDBFactory {
  const data = new Map<string, unknown>()
  const later = (fn: () => void) => { setTimeout(fn, 0) }
  return {
    open() {
      const req: Record<string, unknown> = {}
      req.result = {
        createObjectStore() {}, close() {},
        transaction() {
          const tx: Record<string, unknown> = {
            objectStore: () => ({
              put: (v: unknown, k: string) => { data.set(k, v); return {} },
              get: (k: string) => ({ result: data.get(k) }),
              delete: (k: string) => { data.delete(k); return {} },
            }),
          }
          later(() => (tx.oncomplete as () => void)())
          return tx
        },
      }
      later(() => (req.onsuccess as () => void)())
      return req
    },
  } as unknown as IDBFactory
}
function fakeLocal(full = false) {
  const m = new Map<string, string>()
  return { full, getItem: (k: string) => m.get(k) ?? null, setItem(k: string, v: string) { if (this.full) throw new DOMException('full', 'QuotaExceededError'); m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } }
}
const text = (at: string, n: number) => JSON.stringify({ format: 'x', version: 1, savedAt: at, n })

describe('session-store', () => {
  it('writes to localStorage when it can', async () => {
    const b: SessionBackend = { local: () => ls, idb: () => null }
    const ls = fakeLocal()
    expect(await saveSession('k', 'a', b)).toBe('local')
    expect(await loadSession('k', b)).toEqual(['a'])
  })
  it('falls back to IndexedDB when localStorage is full, and the newer copy wins', async () => {
    const ls = fakeLocal(); const idb = fakeIdb()
    const b: SessionBackend = { local: () => ls, idb: () => idb }
    await saveSession('k', text('2026-01-01T00:00:00Z', 1), b)
    ls.full = true
    expect(saveSessionNow('k', text('2026-01-02T00:00:00Z', 2), b)).toBe(false)
    expect(await saveSession('k', text('2026-01-02T00:00:00Z', 2), b)).toBe('indexed')
    expect((await loadSession('k', b)).map((r) => JSON.parse(r).n)).toEqual([2, 1])
    await eraseSession('k', b)
    expect(await loadSession('k', b)).toEqual([])
  })
  it('says so when the browser keeps nothing, and never throws', async () => {
    const blocked: SessionBackend = { local: () => null, idb: () => null }
    expect(await saveSession('k', 'a', blocked)).toBe('failed')
    expect(await loadSession('k', blocked)).toEqual([])
    const broken: SessionBackend = { local: () => fakeLocal(true), idb: () => ({ open() { throw new Error('SecurityError') } }) as unknown as IDBFactory }
    expect(await saveSession('k', 'a', broken)).toBe('failed')
    expect(await loadSession('k', broken)).toEqual([])
  })
})
