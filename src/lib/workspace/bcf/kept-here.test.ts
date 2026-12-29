// What is kept of a BCF in the browser: with its issue it comes, goes in the copy, and leaves.
import { beforeAll, beforeEach, expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import { clearDbs, installBrowser } from '../round/test-kit'
import type * as File_ from './test-file'
import type { Came } from './bring'

let F: typeof File_, B: typeof import('./bring'), S: typeof import('./store'), I: typeof import('../issues/store')
beforeAll(async () => { await installBrowser({ validator: () => Promise.resolve(), ids: () => Promise.resolve() }); F = await import('./test-file'); B = await import('./bring'); S = await import('./store'); I = await import('../issues/store') })
beforeEach(() => clearDbs())
const file = async (name = 'a.bcfzip'): Promise<Came> => { const c = await F.bring(F.FILE21); return { name, version: '2.1', topics: c.topics, kept: c.kept, whole: c.whole, left: [] } }
const come = async (): Promise<Issue> => { const c = await file(), r = await B.bring(c, (await B.plan(c))!, new Set(), 'yo'); expect(r).toMatchObject({ ok: true, fresh: 1, bare: false }); return (await I.allIssues())[0] }

it('comes with its issue, and with the lists of its file', async () => { const i = await come(), r = (await S.rowsOf([i.guid]))!; expect(i.events).toMatchObject([{ what: 'imported', to: 'a.bcfzip' }]); expect(r.rows.get(i.guid)!.kept!.markup).toBe(F.MARKUP21); expect(r.wholes[0].files.map((f) => f.p)).toEqual(['extensions.xsd', 'project.bcfp']) })
it('undone, nothing of it is left; what somebody wrote after stays', async () => {
  const c = await file(), r = await B.bring(c, (await B.plan(c))!, new Set(), 'yo'); if (!r.ok) throw new Error(); expect(await r.undo()).toBe(true); expect(await I.allIssues()).toEqual([]); expect((await S.rowsOf([F.T1]))!.rows.size).toBe(0)
  const again = await B.bring(c, (await B.plan(c))!, new Set(), 'yo'); if (!again.ok) throw new Error(); await I.changeIssue(F.T1, (i) => ({ ...i, title: 'Mine' })); await again.undo(); expect((await I.allIssues()).map((i) => i.title)).toEqual(['Mine']); expect((await S.rowsOf([F.T1]))!.rows.get(F.T1)!.kept).toBeTruthy()
})
it('goes in the copy, comes back the same, and only for issues that are here', async () => {
  const i = await come(), out = (await S.bcfOut([i.guid]))!; expect(out.map(([n]) => n.split('/')[0])).toEqual(['bcf', 'bcf-lists']); const zip = new Map(out.map(([n, b]) => [n, async () => b])), was = (await S.rowsOf([i.guid]))!
  await S.dropRows([i.guid]); expect(await S.bcfIn(zip, new Set(['other']))).toBe(0); expect((await S.rowsOf([i.guid]))!.rows.size).toBe(0)
  expect(await S.bcfIn(zip, new Set([i.guid]))).toBe(0); const now = (await S.rowsOf([i.guid]))!; expect(now.rows.get(i.guid)).toEqual(was.rows.get(i.guid)); expect(now.wholes).toEqual(was.wholes)
  zip.set(out[0][0], async () => new Blob(['broken'])); await S.dropRows([i.guid]); expect(await S.bcfIn(zip, new Set([i.guid]))).toBe(1)
})
it('without its issue it goes, and the lists of a file with it', async () => { const i = await come(); await S.tidyBcf(new Set([i.guid])); expect((await S.rowsOf([i.guid]))!.wholes).toHaveLength(1); await S.dropRows([i.guid]); expect((await S.bcfOut([i.guid]))).toEqual([]) })
