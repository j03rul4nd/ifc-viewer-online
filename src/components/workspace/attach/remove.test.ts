import { beforeEach, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { removeFile } = await import('./remove'), { usesOf } = await import('./where'), { addProofs, evidenceOf } = await import('../../../lib/evidence/store'), { link } = await import('../../../lib/evidence/attach')
const { newIssue } = await import('../../../lib/workspace/issues/model'), { changeIssues, storedIssues } = await import('../../../lib/workspace/issues/store'), { createWork } = await import('../../../lib/workspace/work/model'), { loadWork, saveWork } = await import('../../../lib/workspace/work/store'), { fileT } = await import('./strings')
type Proof = import('../../../lib/evidence/types').Proof
type Project = import('../../../lib/workspace/projects/model').Project
const project = { id: 'p1', name: 'Casa', deliveries: [] } as unknown as Project, f = (t: string, v?: Record<string, unknown>): string => fileT('es', t, v)
const photo = { v: 1, id: 'a', projectId: 'p1', kind: 'photo', name: 'marco.jpg', type: 'image/jpeg', bytes: 3, addedAt: '2026-12-01T10:00:00.000Z', by: 'Omar', read: { v: 1 }, said: [], kept: { work: false, original: false } } as unknown as Proof
const one = async (): Promise<Proof> => (await evidenceOf('p1')).proofs[0]

beforeEach(async () => {
  clearDbs(); localStorage.clear(); await addProofs([photo])
  const made = newIssue({ title: 'Marco roto', projectId: 'p1', site: { proof: 'a' } }, 1, 'Omar')!, has = newIssue({ title: 'Cristal rayado', projectId: 'p1' }, 2, 'Omar')!, other = newIssue({ title: 'Otra', projectId: 'p1' }, 3, 'Omar')!
  await changeIssues(() => ({ issues: [made, has, other] })); const [w, t] = createWork([], { title: 'Medir el hueco', author: 'm1', projectId: 'p1' }, '2026-12-01T10:00:00.001Z'); saveWork(w)
  await link('p1', 'Omar', ['a'], { to: 'issue', id: has.guid, name: has.title }); await link('p1', 'Omar', ['a'], { to: 'task', id: t.created, name: t.title })
})

it('before a photo goes, all that uses it is said, each one with its address', async () => {
  const all = (await storedIssues())!, g = ['Cristal rayado', 'Marco roto'].map((x) => all.find((i) => i.title === x)!.guid)
  const at = usesOf(await one(), { project, issues: (await storedIssues())!, map: null, f, lang: 'es' })
  expect(at.map((w) => [w.text, w.to])).toEqual([['Incidencia 2: Cristal rayado', `issues/${g[0]}`], ['Tarea 1: Medir el hueco', 'work/1'], ['Incidencia 1: Marco roto', `issues/${g[1]}`]])
})
it('afterwards the issues and the task say it, signed and dated, and undone nothing is left of it', async () => {
  const back = (await removeFile(project, await one(), 'Omar', f, (await storedIssues())!))?.back; expect((await evidenceOf('p1')).proofs).toEqual([])
  const said = (await storedIssues())!.sort((a, b) => a.n - b.n).map((i) => i.comments.map((c) => `${c.by}: ${c.text}`)), text = 'Omar: Se borró del proyecto la foto «marco.jpg», que estaba aquí.'
  expect(said).toEqual([[text], [text], []]); expect(loadWork()![0].events.filter((e) => e.what === 'comment').map((e) => e.body)).toEqual([text.slice(6)])
  expect(await back!()).toBe(true); expect((await one()).name).toBe('marco.jpg')
  expect((await storedIssues())!.flatMap((i) => i.comments)).toEqual([]); expect(loadWork()![0].events.filter((e) => e.what === 'comment')).toEqual([])
})
it('a task that is not here any more is said with the name it had', async () => {
  saveWork([]); expect(usesOf(await one(), { project, issues: [], map: null, f, lang: 'es' }).map((w) => [w.text, w.to])).toContainEqual(['Tarea «Medir el hueco», borrada', null])
})
it('the picture that an issue made of the photo goes with it, and comes back with it', async () => {
  const { getPictures } = await import('../../../lib/workspace/issues/store'), url = 'data:image/jpeg;base64,AAAA', view = (guid: string) => ({ guid, at: '2026-12-01T10:00:00.000Z', by: 'Omar' }) as never
  await changeIssues((l) => ({ issues: l.map((i) => (i.n === 1 ? { ...i, site: { proof: 'a', view: 'v1' }, viewpoints: [view('v0'), view('v1'), view('v2')] } : i)), pictures: { v0: url, v1: url, v2: url } }))
  const its = async () => (await storedIssues())!.find((i) => i.n === 1)!, was = await its(), back = (await removeFile(project, await one(), 'Omar', f, (await storedIssues())!))?.back
  expect((await its()).viewpoints.map((v) => v.guid)).toEqual(['v0', 'v2']); expect((await its()).site).toEqual({ proof: 'a' }); expect(Object.keys(await getPictures(['v0', 'v1', 'v2'])).sort()).toEqual(['v0', 'v2'])
  expect(await back!()).toBe(true); expect((await its()).viewpoints).toEqual(was.viewpoints); expect((await its()).site).toEqual(was.site); expect(await getPictures(['v1'])).toEqual({ v1: url })
})
