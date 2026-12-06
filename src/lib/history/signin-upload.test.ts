import { describe, expect, it, vi } from 'vitest'
import { localBackend, type AccountHistoryClient } from './history-store'
import { uploadLocalHistoryOnSignIn, uploadMarkerKey } from './signin-upload'
import type { HealthSnapshot } from './snapshot'

function snap(ts: number, key = 'proj'): HealthSnapshot {
  return {
    projectKey: key, projectLabel: 'Proj', versionLabel: null, fileName: 'p.ifc',
    schema: 'IFC4', score: ts % 100, errors: ts, warnings: 0, info: 0, total: ts, elementCount: 3,
    rules: {}, ts,
  }
}

function memStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, m }
}

function fakeClient(server: HealthSnapshot[] = []) {
  return {
    server,
    listHistory: vi.fn(async (k: string) => server.filter((s) => s.projectKey === k)),
    postSnapshot: vi.fn(async (s: HealthSnapshot) => { server.push(s) }),
  } satisfies AccountHistoryClient & { server: HealthSnapshot[] }
}

async function seed(...snaps: HealthSnapshot[]) {
  const local = localBackend()
  for (const s of snaps) await local.add(s)
  return local
}

describe('uploadLocalHistoryOnSignIn', () => {
  it('posts only runs the server lacks, oldest first, and sets the marker', async () => {
    const local = await seed(snap(1000), snap(2000), snap(3000), snap(5000, 'other'))
    const client = fakeClient([snap(2000)])
    const storage = memStorage()
    const n = await uploadLocalHistoryOnSignIn({ userId: 'u1', local, client, storage })
    expect(n).toBe(3)
    expect(client.postSnapshot.mock.calls.map((c) => c[0].ts)).toEqual([1000, 3000, 5000])
    expect(storage.getItem(uploadMarkerKey('u1'))).toBeTruthy()
  })

  it('is a no-op once the marker is set for that user, but runs for another user', async () => {
    const local = await seed(snap(1000))
    const storage = memStorage()
    const c1 = fakeClient()
    await uploadLocalHistoryOnSignIn({ userId: 'u1', local, client: c1, storage })
    const c2 = fakeClient()
    expect(await uploadLocalHistoryOnSignIn({ userId: 'u1', local, client: c2, storage })).toBe(0)
    expect(c2.postSnapshot).not.toHaveBeenCalled()
    expect(await uploadLocalHistoryOnSignIn({ userId: 'u2', local, client: c2, storage })).toBe(1)
  })

  it('is idempotent without a marker (dedupe by run)', async () => {
    const local = await seed(snap(1000), snap(2000))
    const client = fakeClient()
    await uploadLocalHistoryOnSignIn({ userId: 'u1', local, client, storage: null })
    await uploadLocalHistoryOnSignIn({ userId: 'u1', local, client, storage: null })
    expect(client.server).toHaveLength(2)
  })

  it('caps the batch and keeps the newest runs', async () => {
    const local = await seed(...Array.from({ length: 10 }, (_, i) => snap((i + 1) * 1000)))
    const client = fakeClient()
    await uploadLocalHistoryOnSignIn({ userId: 'u1', local, client, storage: null, cap: 3 })
    expect(client.server.map((s) => s.ts)).toEqual([8000, 9000, 10000])
  })

  it('fails silently, stops, and leaves the marker unset for a retry', async () => {
    const local = await seed(snap(1000), snap(2000))
    const storage = memStorage()
    const client: AccountHistoryClient = {
      listHistory: async () => [],
      postSnapshot: vi.fn(async () => { throw new Error('rate_limited') }),
    }
    await expect(uploadLocalHistoryOnSignIn({ userId: 'u1', local, client, storage })).resolves.toBe(0)
    expect(client.postSnapshot).toHaveBeenCalledTimes(1)
    expect(storage.getItem(uploadMarkerKey('u1'))).toBeNull()
    const failingList: AccountHistoryClient = {
      listHistory: async () => { throw new Error('network') }, postSnapshot: vi.fn(),
    }
    await expect(uploadLocalHistoryOnSignIn({ userId: 'u1', local, client: failingList, storage })).resolves.toBe(0)
  })
})
