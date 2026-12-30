// @vitest-environment node
// Something that somebody takes out of a shared project does not vanish: the
// other one is told, can read it whole, and puts it back for both.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { computer, connect, during, on, pass, seed, type Computer } from './two.test-kit'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

let berta: Computer, quim: Computer, carla: Computer, P = '', Q = '', k = 0
type Kind = 'task' | 'issue'
const settle = (ms = 9000): Promise<void> => pass(ms), all = (): Computer[] => [berta, quim, carla], keyOf = (kind: Kind, id: string): string => `${kind[0]}-${id}`
const where = (c: Computer, kind: Kind, id: string): Promise<string | undefined | null> => during(on(c, async (m) => { const x = kind === 'issue' ? (await m.issues.storedIssues())?.find((y) => y.guid === id) : m.work.loadWork()?.find((y) => y.created === id); return x ? x.projectId : null }))
/** Of Quim, given to him by nobody: he has only written in it. */
const make = async (kind: Kind): Promise<string> => {
  const id = await during(on(berta, async (m) => {
    const at = new Date(Date.now() + ++k).toISOString()
    if (kind === 'task') { const [l, w] = m.model.createWork(m.work.loadWork() ?? [], { title: `Task ${k}`, body: 'the whole text', author: 'm1', projectId: P }, at); m.work.saveWork(l); return w.created }
    let id = ''; await m.issues.changeIssues((l, next) => { const i = m.issue.newIssue({ title: `Crack ${k}`, description: 'the whole text', projectId: P }, next(), 'Berta', at)!; id = i.guid; return { issues: [...l, i] } }); return id
  }))
  await settle(); await say(quim, kind, id, 'what Quim says'); await settle(); return id
}
const say = (c: Computer, kind: Kind, id: string, text: string): Promise<unknown> => during(on(c, async (m) => (kind === 'issue' ? m.issues.changeIssue(id, (i) => m.issue.addComment(i, text, c.name)) : m.work.saveWork(m.model.comment(m.work.loadWork()!, m.work.loadWork()!.find((w) => w.created === id)!.n, text, 'm1')))))
const move = (c: Computer, kind: Kind, id: string, to: string): Promise<unknown> => during(on(c, async (m) => (kind === 'issue' ? m.issues.changeIssue(id, (i) => m.issue.patchIssue(i, { projectId: to }, c.name)) : m.work.saveWork(m.model.patchWork(m.work.loadWork()!, m.work.loadWork()!.find((w) => w.created === id)!.n, { projectId: to || undefined })))))
const line = (c: Computer, kind: Kind, id: string) => on(c, (m) => m.moved.movedLines()).find((x) => x.key === keyOf(kind, id))
const words = (c: Computer, kind: Kind, id: string): Promise<string[]> => during(on(c, async (m) => (kind === 'issue' ? (await m.issues.storedIssues())!.find((i) => i.guid === id)!.comments.map((x) => x.text) : m.work.loadWork()!.find((w) => w.created === id)!.events.flatMap((e) => (e.what === 'comment' ? [e.body ?? ''] : [])))))
beforeAll(async () => {
  seed(5); berta = await computer('Berta'); quim = await computer('Quim'); carla = await computer('Carla')
  for (const c of all()) on(c, (m) => m.live.startSharing())
  await settle()
  const ids = await during(on(berta, async (m) => { for (const name of ['Otra', 'Casa']) m.projects.changeProjects((l) => m.project.createProject(l, { name, client: '', discipline: '', check: { kind: 'health' } } as never)[0]); const l = m.projects.loadProjects(); for (const p of l) await m.live.shareNow(p.id, false); return ['Casa', 'Otra'].map((x) => l.find((p) => p.name === x)!.id) })); [P, Q] = ids
  await settle(); for (const c of [quim, carla]) for (const id of ids) await during(on(c, (m) => m.live.bringNow(id))); await settle()
}, 60_000)

describe.each(['task', 'issue'] as Kind[])('a %s taken out of the project', (kind) => {
  it('is told to who wrote in it, by whom, is there to read, and comes back for both with one press and all the words', async () => {
    const id = await make(kind), key = keyOf(kind, id); expect(await where(quim, kind, id)).toBe(P)
    await move(berta, kind, id, ''); await settle()
    expect(await where(quim, kind, id)).toBeNull(); expect(await where(berta, kind, id)).toBeFalsy()
    expect(line(quim, kind, id)).toMatchObject({ what: 'out', by: 'Berta', title: expect.stringMatching(/Task|Crack/), project: P, name: 'Casa', mine: true }); expect(line(berta, kind, id)).toMatchObject({ what: 'out', by: '' })
    expect(line(carla, kind, id)?.mine).toBeUndefined()
    const g = await during(on(quim, (m) => m.moved.goneOne(key))); expect(g).toMatchObject({ moved: true, by: 'Berta' }); expect(JSON.stringify(g)).toMatch(/the whole text.*what Quim says/)
    expect(on(quim, (m) => m.taken.takenNow().filter((x) => x.key === key && !x.moved))).toEqual([])
    await say(berta, kind, id, 'said by Berta alone'); await settle()
    expect(await during(on(quim, (m) => m.moved.backInProject(g!)))).toBe(true); await settle(); await settle()
    for (const c of all()) { expect(await where(c, kind, id), c.name).toBe(P); expect(await words(c, kind, id), c.name).toEqual(expect.arrayContaining(['what Quim says', 'said by Berta alone'])) }
    expect(line(berta, kind, id)).toMatchObject({ what: 'back', by: 'Quim' }); expect(line(quim, kind, id)).toBeUndefined(); expect(line(carla, kind, id)).toBeUndefined()
    // And it stays there: the word that it was out does not come back.
    await say(berta, kind, id, 'after'); await settle(); await settle(); for (const c of all()) expect(await where(c, kind, id), c.name).toBe(P)
  }, 60_000)
  it('with something written and not sent, that is kept too', async () => {
    const id = await make(kind); connect(quim, false); await say(quim, kind, id, 'without net'); await move(berta, kind, id, ''); await settle(); connect(quim, true); await settle(40_000)
    const g = await during(on(quim, (m) => m.moved.goneOne(keyOf(kind, id)))); expect(JSON.stringify(g)).toContain('without net')
    await during(on(quim, (m) => m.moved.backInProject(g!))); await settle(); await settle(); expect(await words(berta, kind, id)).toContain('without net')
  }, 60_000)
  it('to another one that the company has: it says to which, and it is there', async () => {
    const id = await make(kind); await move(berta, kind, id, Q); await settle(); await settle()
    expect(await where(quim, kind, id)).toBe(Q); expect(line(quim, kind, id)).toMatchObject({ what: 'out', by: 'Berta', to: Q, mine: true }); expect(line(berta, kind, id)).toMatchObject({ by: '', to: Q })
    await settle(); expect(line(quim, kind, id)).toMatchObject({ by: 'Berta' })
  }, 60_000)
  it('one that is deleted is not said to be moved', async () => {
    const id = await make(kind)
    await during(on(berta, async (m) => (kind === 'issue' ? m.issues.changeIssues((l) => ({ issues: l.filter((i) => i.guid !== id) })) : m.work.saveWork(m.work.loadWork()!.filter((w) => w.created !== id))))); await settle()
    expect(await where(quim, kind, id)).toBeNull(); expect(line(quim, kind, id)).toBeUndefined()
  }, 60_000)
})
