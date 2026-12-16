// T-392a: typed client for /account/history.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  deleteAllHistory, deleteProjectHistory, getProjectHistory,
  listHistoryProjects, saveHealthSnapshot, type HealthSnapshotInput,
} from './account-client'

const API_URL = 'https://api.example.test'
let fetchSpy: ReturnType<typeof vi.fn>
const res = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const SNAP: HealthSnapshotInput = {
  projectKey: '2O2Fr$t4X7Zf8NOew3FLOH', schema: 'IFC4', score: 81,
  counts: { error: 1, warning: 2, info: 3 }, topRules: [{ ruleId: 'RULE_EMPTY_NAME', count: 1 }],
  ts: '2026-12-05T10:00:00.000Z',
}

beforeEach(() => { fetchSpy = vi.fn(); vi.stubGlobal('fetch', fetchSpy); vi.stubEnv('VITE_API_URL', API_URL) })
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('history client', () => {
  it('makes zero network calls without VITE_API_URL', async () => {
    vi.stubEnv('VITE_API_URL', '')
    for (const r of [await listHistoryProjects('t'), await saveHealthSnapshot('t', SNAP), await deleteAllHistory('t')]) {
      expect(r.ok).toBe(false)
    }
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('POSTs the snapshot as JSON with the bearer token', async () => {
    fetchSpy.mockResolvedValue(res(201, { id: 'x', created_at: 'now', snapshots_in_project: 1 }))
    const r = await saveHealthSnapshot('tok', SNAP)
    expect(r.ok && r.value.snapshots_in_project).toBe(1)
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(`${API_URL}/account/history`)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    expect(JSON.parse(init.body as string)).toEqual(SNAP)
  })

  it('encodes the project key and maps quota/rate errors', async () => {
    fetchSpy.mockResolvedValueOnce(res(200, { projectKey: SNAP.projectKey, snapshots: [] }))
    await getProjectHistory('tok', SNAP.projectKey)
    expect(fetchSpy.mock.calls[0][0]).toBe(`${API_URL}/account/history/2O2Fr%24t4X7Zf8NOew3FLOH`)
    fetchSpy.mockResolvedValueOnce(res(429, { error: { code: 'quota_exceeded' } }))
    const q = await saveHealthSnapshot('tok', SNAP)
    expect(!q.ok && q.error.code).toBe('quota_exceeded')
    fetchSpy.mockResolvedValueOnce(res(429, { error: { code: 'rate_limited' } }))
    const r = await saveHealthSnapshot('tok', SNAP)
    expect(!r.ok && r.error.code).toBe('rate_limited')
    fetchSpy.mockResolvedValueOnce(res(200, { deleted: 2 }))
    const d = await deleteProjectHistory('tok', 'k1')
    expect(d.ok && d.value.deleted).toBe(2)
    expect((fetchSpy.mock.calls[3][1] as RequestInit).method).toBe('DELETE')
  })
})
