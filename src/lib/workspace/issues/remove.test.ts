import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import { putRows, rowsOf } from '../bcf/store'
import { loadLog } from '../projects/gate'
import { newIssue } from './model'
import { removeIssue } from './remove'
import { allIssues, changeIssues, getPictures } from './store'

beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }) })
afterEach(() => { clearDbs(); localStorage.clear(); vi.unstubAllGlobals() })
describe('an issue that is deleted', () => {
  it('comes back with its number, its picture and what its BCF had, and nothing says any more that it was deleted', async () => {
    const one = { ...newIssue({ title: 'Crack', projectId: 'p' }, 1, 'Ana', '2026-12-01T09:00:00Z')!, viewpoints: [{ guid: 'v1', cameraPosition: { x: 0, y: 0, z: 0 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 } }] } as unknown as Awaited<ReturnType<typeof allIssues>>[number]
    expect(await changeIssues((l) => ({ issues: [...l, one], pictures: { v1: 'data:x' } }))).toBe(true); await putRows([{ guid: one.guid, known: [{ at: 1, t: { guid: one.guid, title: 'Crack', comments: [], viewpoints: [] } }], papers: ['doc'] } as unknown as Parameters<typeof putRows>[0][number]])
    const back = await removeIssue(one, 'Ana'); expect(back).toBeTruthy(); expect(await allIssues()).toEqual([]); expect(await getPictures(['v1'])).toEqual({}); expect(loadLog().map((e) => e.type)).toEqual(['issue_deleted'])
    expect(await back!()).toBe(true); expect(await allIssues()).toEqual([one]); expect(await getPictures(['v1'])).toEqual({ v1: 'data:x' }); expect((await rowsOf([one.guid]))!.rows.get(one.guid)).toMatchObject({ papers: ['doc'] }); expect(loadLog()).toEqual([])
    // Twice is once.
    expect(await back!()).toBe(true); expect(await allIssues()).toHaveLength(1)
  })
})
