import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { ValidationResult } from '../../types'
import { accountBackend, localBackend, mergeHistories, type AccountHistoryClient } from './history-store'
import { fromServer, toServerInput } from './account-history-client'
import type { HealthSnapshot } from './snapshot'

function snap(ts: number, score = 50, key = 'proj'): HealthSnapshot {
  return {
    projectKey: key, projectLabel: 'Proj', versionLabel: null, fileName: 'proj.ifc',
    schema: 'IFC4', score, errors: 1, warnings: 2, info: 3, total: 6, elementCount: 10,
    rules: { 'R.one': 4, 'bad rule!': 1 }, ts,
  }
}

function fakeClient(): AccountHistoryClient & { server: HealthSnapshot[] } {
  const server: HealthSnapshot[] = []
  return {
    server,
    listHistory: vi.fn(async (k: string) => server.filter((s) => s.projectKey === k)),
    postSnapshot: vi.fn(async (s: HealthSnapshot) => { server.push(s) }),
  }
}

describe('accountBackend', () => {
  it('writes locally and posts to the server on success', async () => {
    const local = localBackend()
    const client = fakeClient()
    const b = accountBackend(client, local)
    expect(b.kind).toBe('account')
    const h = await b.add(snap(1000))
    expect(h).toHaveLength(1)
    expect(client.server).toHaveLength(1)
    expect(await local.list('proj')).toHaveLength(1)
  })

  it('falls back to local silently when the API fails', async () => {
    const local = localBackend()
    const client: AccountHistoryClient = {
      listHistory: async () => { throw new Error('network') },
      postSnapshot: async () => { throw new Error('unauthorized') },
    }
    const b = accountBackend(client, local)
    const h = await b.add(snap(1000, 40))
    expect(h.map((s) => s.score)).toEqual([40])
    expect((await b.list('proj')).map((s) => s.score)).toEqual([40])
  })

  it('merges server and local by run timestamp (local wins on clash)', async () => {
    const local = localBackend()
    await local.add(snap(2000, 60))
    const client = fakeClient()
    client.server.push({ ...snap(1000, 30), fileName: '' }, { ...snap(2000, 99), fileName: '' })
    const h = await accountBackend(client, local).list('proj')
    expect(h.map((s) => [s.ts, s.score])).toEqual([[1000, 30], [2000, 60]])
  })

  it('mergeHistories sorts oldest first and caps', () => {
    const many = Array.from({ length: 60 }, (_, i) => snap(i + 1))
    const m = mergeHistories(many.slice(0, 30), many.slice(30))
    expect(m).toHaveLength(50)
    expect(m[0].ts).toBe(11)
  })
})

describe('account history mapping', () => {
  it('builds a server-valid body and drops invalid rule ids', () => {
    const body = toServerInput(snap(Date.UTC(2026, 0, 1)))!
    expect(body.ts).toBe('2026-01-01T00:00:00.000Z')
    expect(body.topRules).toEqual([{ ruleId: 'R.one', count: 4 }])
    expect(body.counts).toEqual({ error: 1, warning: 2, info: 3 })
  })
  it('skips snapshots the server would reject', () => {
    expect(toServerInput({ ...snap(1), schema: null })).toBeNull()
    expect(toServerInput({ ...snap(1), projectKey: 'has space' })).toBeNull()
  })
  it('round-trips server snapshots into the local shape', () => {
    const s = fromServer({
      id: 'x', created_at: '', projectKey: 'p', projectName: 'P', schema: 'IFC4', score: 70,
      counts: { error: 1, warning: 0, info: 2 }, topRules: [{ ruleId: 'a', count: 1 }], ts: '2026-01-01T00:00:00Z',
    })
    expect(s.ts).toBe(Date.UTC(2026, 0, 1))
    expect(s.total).toBe(3)
    expect(s.rules).toEqual({ a: 1 })
  })
})

// ── Store: backend re-picked per run ──────────────────────────────────────────

const posted: unknown[] = []
vi.mock('../cloud/account-client', async (orig) => ({
  ...(await orig<typeof import('../cloud/account-client')>()),
  saveHealthSnapshot: vi.fn(async (_t: string, body: unknown) => { posted.push(body); return { ok: true, value: {} } }),
  getProjectHistory: vi.fn(async () => ({ ok: true, value: { projectKey: 'k', snapshots: [] } })),
}))

function result(): ValidationResult {
  return { issues: [], stats: { total: 1, errors: 1, warnings: 0, info: 0, byRule: { a: 1 } }, durationMs: 1, qualityScore: 80 }
}

describe('projectMemoryStore backend pick', () => {
  beforeEach(() => { posted.length = 0 })
  it('stays local signed out, switches to account after sign-in', async () => {
    const { recordValidationRun, useProjectMemoryStore, __setHistoryBackend } = await import('../../stores/projectMemoryStore')
    const { useCloudAccountStore } = await import('../../stores/cloudAccountStore')
    __setHistoryBackend(null)
    useCloudAccountStore.setState({ getToken: async () => 'tok' })
    const base = { fileName: 'Site.ifc', elementCount: 1, schema: 'IFC4', surfaceOk: false, accountEnabled: true }
    await recordValidationRun(result(), { ...base, signedIn: false })
    expect(useProjectMemoryStore.getState().storeKind).toBe('local')
    expect(posted).toHaveLength(0)
    await recordValidationRun(result(), { ...base, signedIn: true })
    expect(useProjectMemoryStore.getState().storeKind).toBe('account')
    expect(posted).toHaveLength(1)
    expect(useProjectMemoryStore.getState().history.length).toBeGreaterThanOrEqual(1)
  })
})
