// @vitest-environment node
// Two people write the same title, or the same text, at once. Whatever stops being
// on a screen is in what has happened from that same moment, in both computers.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { computer, during, on, pass, seed, type Computer } from './two.test-kit'
import type { ApiColleague } from '../../cloud/together-api'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

let ana: Computer, bruno: Computer, P = '', k = 0
type Kind = 'task' | 'issue'; type Field = 'title' | 'text'
interface Line { at: string; by: string; what: string; was?: string; of?: string; seen?: true }
interface Seen { title: string; text: string; lines: Line[] }
const both = (): Computer[] => [ana, bruno], settle = (ms = 9000): Promise<void> => pass(ms), other = (c: Computer): Computer => (c === ana ? bruno : ana)
const see = (c: Computer, kind: Kind, id: string): Promise<Seen> => on(c, async (m) => {
  if (kind === 'issue') { const i = (await m.issues.storedIssues())!.find((x) => x.guid === id)!; return { title: i.title, text: i.description, lines: i.events.map((e) => ({ ...e, what: e.what === 'description' ? 'text' : e.what })) } }
  const w = m.work.loadWork()!.find((x) => x.created === id)!; return { title: w.title, text: w.body, lines: w.events.map((e) => ({ ...e, by: e.who === 'm1' ? c.name : e.who })) }
})
const put = (c: Computer, kind: Kind, id: string, field: Field, v: string): Promise<unknown> => on(c, async (m) => (kind === 'issue' ? m.issues.changeIssue(id, (i) => m.issue.patchIssue(i, field === 'title' ? { title: v } : { description: v }, c.name)) : m.work.saveWork(m.model.patchWork(m.work.loadWork()!, m.work.loadWork()!.find((w) => w.created === id)!.n, field === 'title' ? { title: v } : { body: v }))))
const make = async (kind: Kind, text = ''): Promise<string> => {
  const id = await during(on(ana, async (m) => {
    const at = new Date(Date.now() + ++k).toISOString()
    if (kind === 'task') { const [l, w] = m.model.createWork(m.work.loadWork() ?? [], { title: `Task ${k}`, body: text, author: 'm1', projectId: P }, at); m.work.saveWork(l); return w.created }
    let id = ''; await m.issues.changeIssues((l, next) => { const i = m.issue.newIssue({ title: `Crack ${k}`, description: text, projectId: P }, next(), 'Ana', at)!; id = i.guid; return { issues: [...l, i] } }); return id
  }))
  await settle(); return id
}
const asks = (c: Computer, id: string) => (on(c, (m) => m.live.sharingNow().mine[P]?.twice) ?? []).filter((x) => x.thing.endsWith(id))
const cross = async (kind: Kind, id: string, field: Field, a: string, b: string, first = 0): Promise<Computer> => {
  if (first) { await during(put(ana, kind, id, field, a)); await pass(first); await during(put(bruno, kind, id, field, b)) } else await during(Promise.all([put(ana, kind, id, field, a), put(bruno, kind, id, field, b)]))
  await settle(); const c = both().filter((x) => asks(x, id).length); expect(c).toHaveLength(1); return c[0]
}
const said = (s: Seen, field: Field, was: string): Line[] => s.lines.filter((e) => e.what === field && e.was === was)
/** Everything that was ever on a screen can be read: there, or in what has happened. Of what is there, the last line says who wrote it. */
async function nothingLost(kind: Kind, id: string, field: Field, words: Array<[string, Computer]>, of?: string): Promise<void> {
  for (const c of both()) {
    const s = await during(see(c, kind, id))
    for (const [w, by] of words) if (!s[field].includes(w)) { const l = said({ ...s, lines: on(c, (m) => m.lost.once(s.lines)) }, field, w); expect(l, `“${w.slice(0, 40)}” in ${c.name}`).toHaveLength(1); expect(l[0].of ?? by.name).toBe(by.name) }
    if (of) expect(s.lines.filter((e) => e.what === field).pop()?.by, `who wrote it, in ${c.name}`).toBe(of)
  }
}
beforeAll(async () => {
  seed(Number(process.env.SEED ?? 3))
  ana = await computer('Ana'); bruno = await computer('Bruno')
  P = on(ana, (m) => { m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Edificio', client: '', discipline: '', check: { kind: 'health' } } as never)[0]); return m.projects.loadProjects()[0].id })
  for (const c of both()) on(c, (m) => m.live.startSharing()); await pass(2000)
  await during(on(ana, (m) => m.live.shareNow(P, false))); await during(on(bruno, (m) => m.live.bringNow(P))); await pass(2000)
}, 60_000)

const PEOPLE: ApiColleague[] = [{ id: 'u_Ana', name: 'Ana' }, { id: 'u_Bruno', name: 'Bruno' }]
/** What the browser of `c` tells of this thing. */
const tells = (c: Computer, id: string) => on(c, async (m) => m.tell.tellOf(((await m.issues.storedIssues()) ?? []).filter((i) => i.guid === id), (m.work.loadWork() ?? []).filter((w) => w.created === id), '2020-01-01T00:00:00.000Z', PEOPLE, `u_${c.name}`, c.name).filter((x) => x.kind === 'kept'))

for (const kind of ['task', 'issue'] as const) for (const field of ['title', 'text'] as const) describe(`${kind}, ${field}`, () => {
  const A = 'What Ana says', B = 'What Bruno says', words = (): Array<[string, Computer]> => [[A, ana], [B, bruno]]
  it('with the question still open, the words that are not there are in what has happened of both, and whoever wrote them is told', async () => {
    for (const first of [0, 40]) {
      const id = await make(kind), c = await cross(kind, id, field, A, B, first), s = await during(see(ana, kind, id)), stays = s[field] === A ? ana : bruno, gone = other(stays)
      await nothingLost(kind, id, field, words(), stays.name)
      // Whoever was asked knows it; the other one is told, there and in the bell.
      const told = [...await during(tells(ana, id)), ...await during(tells(bruno, id))]
      expect(told.map((x) => [x.to, x.body])).toEqual(gone === c ? [] : [[`u_${gone.name}`, gone === ana ? A : B]])
      const there = await during(see(gone, kind, id)); expect(!!on(gone, (m) => m.lost.goneFrom(there.lines, field, there[field], gone.name))).toBe(gone !== c); expect(on(gone, (m) => m.lost.goneFrom(there.lines, field, there[field], stays.name))).toBeUndefined()
    }
  }, 60_000)
  it('written again without answering: the first words are kept, once, and what is only going on writing leaves no line', async () => {
    const id = await make(kind), c = await cross(kind, id, field, A, B), own = c === ana ? A : B
    await during(put(c, kind, id, field, `${own} and more`)); await settle(); for (const x of both()) expect(said(await during(see(x, kind, id)), field, `${own} and more`)).toEqual([])
    for (const v of ['Something else', 'Something else now', 'And another thing']) { await during(put(c, kind, id, field, v)); await settle() }
    await nothingLost(kind, id, field, words(), c.name)
    const q = asks(c, id)[0]; await during(on(c, (m) => m.answer.answerTwice(P, q, q.mine))); await settle(); await nothingLost(kind, id, field, words(), c.name)
  }, 60_000)
  for (const pick of ['mine', 'theirs', 'both'] as const) it(`answered «${pick}»: nothing is written twice, and the last line is of whoever wrote what is there`, async () => {
    const id = await make(kind), c = await cross(kind, id, field, A, B), q = asks(c, id)[0]
    await during(on(c, (m) => m.answer.answerTwice(P, q, pick === 'both' ? m.answer.bothTexts(q) : q[pick]))); await settle()
    await nothingLost(kind, id, field, words(), pick === 'theirs' ? other(c).name : pick === 'mine' ? c.name : undefined)
    // Nobody is told that the other one stayed when it is theirs that did.
    const now = (await during(see(ana, kind, id)))[field]; for (const x of both()) for (const t of await during(tells(x, id))) expect(now).not.toContain(t.body)
  }, 60_000)
})
it('a hundred crossings of a long text: each of the words is there once, and what they take is known', async () => {
  const id = await make('task', 'x'), N = Number(process.env.TIMES ?? 25), long = (who: string, n: number): string => `${who} ${n}. ${'All of the wall has to be looked at again. '.repeat(110)}`, all: Array<[string, Computer]> = []
  for (let n = 0; n < N; n++) { const a = long('Ana', n).trim(), b = long('Bruno', n).trim(); all.push([a, ana], [b, bruno]); await during(Promise.all([put(ana, 'task', id, 'text', a), put(bruno, 'task', id, 'text', b)])); await settle(4000) }
  await nothingLost('task', id, 'text', all)
  const size = on(ana, (m) => JSON.stringify(m.work.loadWork()!.find((w) => w.created === id)).length); expect(size).toBeLessThan(N * 2 * 5200)
}, 110_000)
