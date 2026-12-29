// @vitest-environment node
// What each one may do is true: whoever looks and comments says things, and
// nothing else of theirs reaches anybody, whatever their browser does.
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { computer, connect, during, me, on, pass, seed, server, type Computer } from './two.test-kit'
import type { SaidPart } from './said'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

let inma: Computer, guille: Computer, eva: Computer, P = '', I = '', T = '', V = ''
const settle = (ms = 9000): Promise<void> => pass(ms)
const issue = (c: Computer, guid = I) => during(on(c, async (m) => (await m.issues.storedIssues())!.find((i) => i.guid === guid)))
const task = (c: Computer, created = T) => on(c, (m) => (m.work.loadWork() ?? []).find((w) => w.created === created))
const comment = (c: Computer, text: string, guid = I): Promise<string> => during(on(c, async (m) => { const id = crypto.randomUUID(), at = new Date().toISOString(); await m.issues.changeIssue(guid, (i) => ({ ...i, updated: at, comments: [...i.comments, { guid: id, at, by: c.name, text }] })); return id }))
const onTask = (c: Computer, text: string): void => { on(c, (m) => m.work.saveWork((m.work.loadWork() ?? []).map((w) => (w.created === T ? { ...w, events: [...w.events, { at: new Date().toISOString(), who: 'm1', what: 'comment' as const, body: text, id: crypto.randomUUID() }] } : w)))) }
const raise = (c: Computer, title: string): Promise<string> => during(on(c, async (m) => { let g = ''; await m.issues.changeIssues((l, next) => { const i = m.issue.newIssue({ title, projectId: P, assignee: 'Inma' }, next(), c.name)!; g = i.guid; return { issues: [...l, i] } }); return g }))
const how = (c: Computer): string | undefined => on(c, (m) => m.live.sharingNow().how[P]?.now)
const held = (c: Computer): string[] => (on(c, (m) => m.live.sharingNow().mine[P]?.held) ?? []).map((x) => x.title).sort()
const still = async (): Promise<void> => { const n = [server.saves, server.projects.get(P)!.rev]; await pass(20_000); expect([server.saves, server.projects.get(P)!.rev]).toEqual(n) }
const said = () => server.projects.get(P)!.said

beforeAll(async () => {
  seed(5); inma = await computer('Inma'); guille = await computer('Guille'); eva = await computer('Eva')
  await during(on(inma, async (m) => {
    m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Edificio', check: { kind: 'profile', id: 'basic' } })[0]); P = m.projects.loadProjects()[0].id
    m.projects.changeProjects((l) => { const [x, d] = m.project.addDelivery(l, P, { fileName: 'a.ifc', size: 1, sha256: 'a'.repeat(64), score: 90, total: 3, errors: 3, warnings: 0, byRule: {}, checkKey: 'profile:basic' }, null); V = d!.id; return x })
    const [l, w] = m.model.createWork([], { title: 'Order the lift', author: 'm1', projectId: P }, new Date().toISOString()); m.work.saveWork(l); T = w.created
  })); I = await raise(inma, 'Crack in the wall')
  for (const c of [inma, guille, eva]) on(c, (m) => m.live.startSharing()); await pass(2000)
  server.may.set('Guille', 'say'); server.may.set('Eva', 'look')
  expect(await during(on(inma, (m) => m.live.shareNow(P, false)))).toBe('fine'); await pass(500)
  for (const c of [guille, eva]) expect(await during(on(c, (m) => m.live.bringNow(P)))).toBe('fine')
  await pass(3000)
}, 60_000)

describe('whoever looks and comments', () => {
  it('says things: they reach everybody with their name, and then nothing of theirs is left apart', async () => {
    await comment(guille, 'It is wider today'); onTask(guille, 'Who pays it?'); const G = await raise(guille, 'Water in the garage'); await settle()
    for (const c of [inma, eva]) {
      expect((await issue(c))!.comments).toMatchObject([{ by: 'Guille', text: 'It is wider today' }]); expect(task(c)!.events.filter((e) => e.what === 'comment')).toMatchObject([{ who: 'Guille', body: 'Who pays it?' }])
      expect(await issue(c, G)).toMatchObject({ title: 'Water in the garage', author: 'Guille', status: 'open', assignee: 'Inma', projectId: P })
    }
    expect(said()).toEqual({}); expect(how(guille)).toBe('fine'); expect(held(guille)).toEqual([]); await still()
  })
  it('with nobody who can save it there, the others hear it all the same, and it waits for them', async () => {
    connect(inma, false); await comment(guille, 'Still wider'); await settle()
    expect((await issue(eva))!.comments.map((c) => c.text)).toContain('Still wider'); expect(Object.keys(said())).toEqual(['Guille'])
    connect(inma, true); await settle(); expect((await issue(inma))!.comments.map((c) => c.text)).toContain('Still wider'); expect(said()).toEqual({}); await still()
  })
  it('without a net: it waits, and goes', async () => {
    connect(guille, false); await comment(guille, 'From the basement'); await settle(); connect(guille, true); await settle(); expect((await issue(inma))!.comments.map((c) => c.text)).toContain('From the basement'); await still()
  })
  it('whatever their browser does, nothing of the others changes; and it says what stays there', async () => {
    const before = [await issue(inma), task(inma), on(inma, (m) => m.projects.loadProjects()[0].deliveries.length)]
    await during(on(guille, async (m) => {
      await m.issues.changeIssue(I, (i) => m.issue.patchIssue(i, { status: 'closed', title: 'Nothing here' }, 'Guille'))
      m.work.saveWork(m.model.setState(m.work.loadWork() ?? [], task(guille)!.n, 'done', 'm1'))
      m.projects.changeProjects((l) => m.project.setDeliveryNote(l, P, V, 'Accepted'))
    })); await settle()
    expect([await issue(inma), task(inma), on(inma, (m) => m.projects.loadProjects()[0].deliveries.length)]).toEqual(before); expect(how(guille)).toBe('looks'); expect(held(guille)).toEqual(['Nothing here', 'Order the lift', 'v1'])
    // Deleted there: it comes back there, and nowhere it went.
    await during(on(guille, async (m) => { m.projects.changeProjects((l) => m.project.removeDelivery(l, P, V)); await m.issues.changeIssues((l) => ({ issues: l.filter((i) => i.guid !== I) })) })); await settle()
    expect(on(inma, (m) => m.projects.loadProjects()[0].deliveries.length)).toBe(1); expect((await issue(inma))!.title).toBe('Crack in the wall'); expect((await issue(guille))!.title).toBe('Crack in the wall'); expect(on(guille, (m) => m.projects.loadProjects()[0].deliveries.length)).toBe(1); await still()
  })
  it('a part made by hand: only a new issue and words get in, signed by who sent it', async () => {
    const real = (await issue(inma))!, G = 'forged-1', part: SaidPart = {
      v: 1, pictures: {}, talk: [{ id: 'talk-1', by: 'Inma', at: new Date().toISOString(), text: 'I agree with everything' }],
      issues: [{ ...real, status: 'closed', title: 'Taken over', author: 'Inma', comments: [{ guid: 'c-1', by: 'Inma', at: real.created, text: 'Closed by me' }] }, { ...real, guid: G, title: 'New one', status: 'closed', author: 'Inma', comments: [], events: [{ at: real.created, by: 'Inma', what: 'status', to: 'closed' }] }],
      onIssues: { [I]: [{ guid: 'c-2', by: 'Inma', at: real.created, text: 'I give it for good' }, { ...real.comments[0], text: 'Changed words' }] },
      onTasks: { [T]: [{ at: real.created, who: 'm1', what: 'state', to: 'done', id: 'e-1' }, { at: real.created, who: 'Inma', what: 'comment', body: 'Pay it', id: 'e-2' }] },
    }
    const b = gzipSync(JSON.stringify({ ...part, projects: [], gone: { d: [V], i: [I], p: [], t: [T] } })), h = createHash('sha256').update(b).digest('hex')
    await during(on(guille, async () => { void me; server.store.set(h, new Blob([b])); return (globalThis as never as { twoComputers: { paidApi: { putSaid: (i: string, v: object) => Promise<{ ok: boolean }> } } }).twoComputers.paidApi.putSaid(P, { h, s: b.length }) })); await settle()
    const now = (await issue(inma))!; expect(now).toMatchObject({ title: real.title, status: real.status }); expect(now.comments.filter((c) => !real.comments.some((x) => x.guid === c.guid)).map((c) => [c.by, c.text]).sort()).toEqual([['Guille', 'Closed by me'], ['Guille', 'I give it for good']]); expect(now.comments.find((c) => c.guid === real.comments[0].guid)).toEqual(real.comments[0])
    expect(await issue(inma, G)).toMatchObject({ author: 'Guille', status: 'open', events: [{ by: 'Guille', what: 'created' }, { by: 'Guille', what: 'assignee' }] })
    expect(task(inma)!.state).not.toBe('done'); expect(task(inma)!.events.filter((e) => e.id === 'e-1')).toEqual([]); expect(task(inma)!.events.find((e) => e.id === 'e-2')).toMatchObject({ who: 'Guille', what: 'comment' }); expect(on(inma, (m) => m.projects.loadProjects()[0].deliveries.length)).toBe(1); await settle(); await still()
  })
  it('what somebody deletes does not come back with words of before', async () => {
    connect(guille, false); await comment(guille, 'One more thing'); await during(on(inma, (m) => m.issues.changeIssues((l) => ({ issues: l.filter((i) => i.guid !== I) })))); await settle(); connect(guille, true); await settle()
    for (const c of [inma, guille, eva]) expect(await issue(c)).toBeUndefined(); await still()
  })
})
describe('the role changes while they work', () => {
  it('lowered: what they change from then on stays there and is named; raised again, it goes', async () => {
    server.may.set('Guille', 'all'); const G = await raise(guille, 'Loose rail'); await settle(); expect(await issue(inma, G)).toBeDefined()
    server.may.set('Guille', 'say'); await during(on(guille, (m) => m.issues.changeIssue(G, (i) => m.issue.patchIssue(i, { due: '2027-01-08' }, 'Guille')))); await settle()
    expect((await issue(inma, G))!.due).toBeNull(); expect(held(guille)).toEqual(['Loose rail'])
    server.may.set('Guille', 'all'); await pass(40_000); on(guille, (m) => m.live.againNow()); await settle(); expect((await issue(inma, G))!.due).toBe('2027-01-08'); expect(how(guille)).toBe('fine'); expect(on(guille, (m) => m.live.sharingNow().mine[P]?.held)).toBeUndefined(); await still()
  })
  it('lowered while they had no connection: each thing they noted meanwhile is named, and so it has its mark', async () => {
    server.may.set('Guille', 'all'); await pass(40_000); on(guille, (m) => m.live.againNow()); const G = await raise(guille, 'Loose tile'); await settle(); expect(await issue(inma, G)).toBeDefined()
    connect(guille, false); await during(on(guille, (m) => m.issues.changeIssue(G, (i) => m.issue.addComment(m.issue.patchIssue(i, { status: 'resolved' }, 'Guille'), 'Done this morning', 'Guille')))); on(guille, (m) => m.work.saveWork(m.model.createWork(m.work.loadWork() ?? [], { title: 'Call the plumber', author: 'm1', projectId: P }, new Date().toISOString())[0])); await raise(guille, 'Water again'); await settle()
    server.may.set('Guille', 'look'); connect(guille, true); await pass(40_000); await settle()
    expect((await issue(inma, G))!.status).toBe('open'); expect(held(guille)).toEqual(expect.arrayContaining(['Call the plumber', 'Loose tile', 'Water again'])); server.may.set('Guille', 'say'); await pass(40_000)
  })
  it('whoever only looks: nothing goes, and what they wrote is named', async () => {
    const G = await raise(eva, 'Broken glass'); await settle(); expect(await issue(inma, G)).toBeUndefined(); expect(how(eva)).toBe('looks'); expect(held(eva)).toEqual(['Broken glass']); await still()
  })
})
