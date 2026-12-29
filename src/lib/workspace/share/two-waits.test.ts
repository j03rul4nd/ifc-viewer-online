// @vitest-environment node
// What waits here to go out, with two computers: a comment written without net
// is named, and once it went nothing is named that the other already has.
import { expect, it, vi } from 'vitest'
import { computer, connect, during, on, pass, seed, type Computer } from './two.test-kit'
import { waitingOf } from './waits'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

it('a comment on a task and one on an issue wait by their names, and not after they went', async () => {
  seed(7); const berta = await computer('Berta'), quim = await computer('Quim'), settle = (ms = 9000): Promise<void> => pass(ms); let P = '', guid = ''
  for (const c of [berta, quim]) on(c, (m) => m.live.startSharing())
  await settle(); await during(on(berta, async (m) => {
    m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Casa', client: '', discipline: '', check: { kind: 'health' } } as never)[0]); P = m.projects.loadProjects()[0].id
    m.work.saveWork(m.model.createWork([], { title: 'Order the samples', author: 'm1', projectId: P }, new Date().toISOString())[0])
    await m.issues.changeIssues((l, next) => { const i = m.issue.newIssue({ title: 'Crack', projectId: P }, next(), 'Berta')!; guid = i.guid; return { issues: [...l, i] } }); await m.live.shareNow(P, false)
  }))
  await settle(); await during(on(quim, (m) => m.live.bringNow(P))); await settle()
  const waits = (c: Computer): Promise<string[]> => during(on(c, async (m) => waitingOf((await m.state.sharedOf(P))!, (await m.issues.storedIssues()) ?? [], m.work.loadWork() ?? [], c.name)!.map((x) => x.title).sort()))
  expect(await waits(berta)).toEqual([]); expect(await waits(quim)).toEqual([])
  connect(quim, false); await during(on(quim, async (m) => { m.work.saveWork(m.model.comment(m.work.loadWork()!, m.work.loadWork()![0].n, 'I go tomorrow', 'm1')); await m.issues.changeIssue(guid, (i) => m.issue.addComment(i, 'Seen', 'Quim')) })); await settle()
  expect(await waits(quim)).toEqual(['Crack', 'Order the samples'])
  connect(quim, true); await settle(40_000); await settle(); expect(await waits(quim)).toEqual([]); expect(await waits(berta)).toEqual([])
}, 90_000)
