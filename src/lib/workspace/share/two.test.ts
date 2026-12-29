// @vitest-environment node
// Two people in the same project, at once: whatever each one writes in a field
// that the other did not touch is at the end in both computers.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Change } from '../work/write'
import type { Entry } from '../work/work-all'
import { clock, computer, connect, during, me, on, pass, random, seed, server, type Computer } from './two.test-kit'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

let ana: Computer, bruno: Computer, P = ''
const read = (c: Computer): Promise<Entry[]> => on(c, async (m) => m.all.entriesOf({ issues: (await m.issues.storedIssues())!, work: m.work.loadWork() ?? [], projects: m.projects.loadProjects(), extras: m.extra.extrasOf((await m.rows.placesOf(P)).rows), me: c.name }))
const find = async (c: Computer, title: string): Promise<Entry> => { const e = (await read(c)).find((x) => x.key === title); if (!e) throw new Error(`${c.name} has not ${title}`); return e }
/** As a press on the screen does it. */
const act = (c: Computer, key: string, change: Change): Promise<unknown> => on(c, async (m) => {
  const e = await find(c, key), hands = { me: me().name, work: () => m.work.loadWork() ?? [], commit: (f: (l: ReturnType<typeof m.model.createWork>[0]) => ReturnType<typeof m.model.createWork>[0]) => m.work.saveWork(f(m.work.loadWork() ?? [])) }
  const undo = await m.write.write([[e, change]], hands); if (!undo) throw new Error('not written'); return undo
})
const made: { task: string[]; issue: string[] } = { task: [], issue: [] }
/** The fields of a thing, with a value that nobody else puts. */
const FIELDS: Record<string, { put: (n: number) => Change; of: (e: Entry) => unknown; want: (n: number) => unknown }> = {
  title: { put: (n) => ({ title: `Title ${n}` }), of: (e) => e.title, want: (n) => `Title ${n}` },
  text: { put: (n) => ({ text: `The words of ${n}` }), of: (e) => ('work' in e.of ? e.of.work.body : 'issue' in e.of ? e.of.issue.description : ''), want: (n) => `The words of ${n}` },
  state: { put: () => ({ col: 'doing' }), of: (e) => e.col, want: () => 'doing' },
  who: { put: (n) => ({ who: [`Person ${n}`] }), of: (e) => e.who, want: (n) => [`Person ${n}`] },
  due: { put: (n) => ({ due: `2027-02-${String(1 + (n % 27)).padStart(2, '0')}` }), of: (e) => e.due, want: (n) => `2027-02-${String(1 + (n % 27)).padStart(2, '0')}` },
  high: { put: () => ({ high: true }), of: (e) => e.high, want: () => true },
  labels: { put: (n) => ({ labels: [`label-${n}`] }), of: (e) => e.labels, want: (n) => [`label-${n}`] },
  hours: { put: (n) => ({ hours: 1 + n }), of: (e) => e.hours, want: (n) => 1 + n },
  start: { put: (n) => ({ start: `2027-01-${String(1 + (n % 27)).padStart(2, '0')}` }), of: (e) => e.start, want: (n) => `2027-01-${String(1 + (n % 27)).padStart(2, '0')}` },
}
const NAMES = Object.keys(FIELDS)
let turn = 0
async function make(kind: 'task' | 'issue', n: number): Promise<void> {
  await during(on(ana, async (m) => {
    for (let k = 0; k < n; k++) {
      const at = new Date(Date.now() + k * 7).toISOString()
      if (kind === 'task') { const [l, w] = m.model.createWork(m.work.loadWork() ?? [], { title: `Task ${k}`, author: 'm1', projectId: P }, at); m.work.saveWork(l); made.task.push(`t-${w.created}`) }
      else await m.issues.changeIssues((l, next) => { const i = m.issue.newIssue({ title: `Crack ${k}`, projectId: P }, next(), 'Ana', at)!; made.issue.push(`i-${i.guid}`); return { issues: [...l, i] } })
    }
  }))
  await pass(6000)
}
/** Until nobody has anything to say. */
const settle = (ms = 9000): Promise<void> => pass(ms)

beforeAll(async () => {
  seed(Number(process.env.SEED ?? 1))
  ana = await computer('Ana'); bruno = await computer('Bruno')
  P = on(ana, (m) => { m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Edificio', client: '', discipline: '', check: { kind: 'health' } } as never)[0]); return m.projects.loadProjects()[0].id })
  on(ana, (m) => m.live.startSharing()); on(bruno, (m) => m.live.startSharing()); await pass(2000)
  expect(await during(on(ana, (m) => m.live.shareNow(P, false)))).toBe('fine')
  expect(await during(on(bruno, (m) => m.live.bringNow(P)))).toBe('fine')
  await pass(2000)
}, 60_000)

async function pair(kind: 'task' | 'issue', a: string, b: string, gap: number, first: Computer, second: Computer): Promise<string> {
  const key = made[kind].pop()!, n = ++turn, x = FIELDS[a], y = FIELDS[b]
  await during(act(first, key, x.put(n))); await pass(gap); await during(act(second, key, y.put(n + 1000)))
  await settle()
  const bad: string[] = []
  for (const c of [ana, bruno]) { const e = await during(find(c, key)); for (const [name, f, w] of [[a, x, n], [b, y, n + 1000]] as const) if (JSON.stringify(f.of(e)) !== JSON.stringify(f.want(w))) bad.push(`${c.name} ${name}`) }
  return bad.length ? `${kind} ${first.name} ${a}, ${gap} ms, ${second.name} ${b}: lost in ${bad.join(', ')}` : ''
}
const GAPS = [0, 100, 250, 400, 600, 900, 1300, 3000]
describe('two fields of the same thing', () => {
  for (const kind of ['task', 'issue'] as const) it(`of ${kind === 'task' ? 'a task' : 'an issue'}: nothing of either goes away`, async () => {
    const pairs = NAMES.flatMap((a) => NAMES.filter((b) => b !== a).map((b) => [a, b] as const)), runs = Number(process.env.RUNS ?? 36)
    await make(kind, runs)
    const bad: string[] = []
    for (let k = 0; k < runs; k++) { const [a, b] = pairs[k % pairs.length], gap = GAPS[Math.floor(random() * GAPS.length)] + Math.floor(random() * 90), turned = random() < 0.5; const s = await pair(kind, a, b, gap, turned ? bruno : ana, turned ? ana : bruno); if (s) bad.push(s) }
    expect(bad).toEqual([])
  }, 110_000)
})
/** Each one has their own fields of each thing and writes in them several times, at any moment. */
async function storm(kind: 'task' | 'issue', o: { skew?: number; cuts?: boolean }): Promise<string[]> {
  const keys = [made[kind].pop()!, made[kind].pop()!], last: Array<{ key: string; name: string; n: number; by: string }> = [], jobs: Array<{ at: number; f: () => Promise<unknown> }> = []
  bruno.skew = o.skew ?? 0
  for (const key of keys) for (const name of NAMES) {
    const c = random() < 0.5 ? ana : bruno, times = 1 + Math.floor(random() * 3), at = Array.from({ length: times }, () => random() * 3000).sort((x, y) => x - y)
    at.forEach((t, k) => { const n = ++turn; jobs.push({ at: t, f: () => act(c, key, FIELDS[name].put(n)) }); if (k === times - 1) last.push({ key, name, n, by: c.name }) })
  }
  if (o.cuts) for (const c of [ana, bruno]) { const from = random() * 2000; jobs.push({ at: from, f: async () => connect(c, false) }, { at: from + 300 + random() * 2500, f: async () => connect(c, true) }) }
  const start = clock.now, going: Array<Promise<unknown>> = []
  for (const j of jobs.sort((x, y) => x.at - y.at)) { await pass(Math.max(0, start + j.at - clock.now)); going.push(j.f()) }
  await during(Promise.all(going)); await settle(o.cuts ? 40_000 : 9000)
  const bad: string[] = []
  for (const c of [ana, bruno]) for (const { key, name, n, by } of last) { const v = FIELDS[name].of(await during(find(c, key))); if (JSON.stringify(v) !== JSON.stringify(FIELDS[name].want(n))) bad.push(`in ${c.name} the ${name} that ${by} wrote is ${JSON.stringify(v)} and not ${JSON.stringify(FIELDS[name].want(n))}`) }
  for (const c of [ana, bruno]) { const l = on(c, (m) => m.live.sharingNow().mine[P]?.twice) ?? []; if (l.length) bad.push(`${c.name} is asked about ${l.map((x) => `${x.thing} ${x.field}`).join()}`) }
  // With nobody writing, nothing goes: two that took each other's hours for their own would send the same for ever.
  const saves = server.saves; await pass(5000); if (server.saves !== saves) bad.push(`${server.saves - saves} saves with nobody writing`)
  bruno.skew = 0
  return bad
}
describe('several in a row, by both, in two things', () => {
  const STORMS = Number(process.env.STORMS ?? 6)
  for (const kind of ['task', 'issue'] as const) for (const [name, o] of [['with the same hour', {}], ['with a clock ten minutes behind', { skew: -600_000 }], ['with a clock ten minutes ahead', { skew: 600_000 }], ['with the net going and coming', { cuts: true }]] as const) it(`${kind}s, ${name}`, async () => {
    await make(kind, STORMS * 2)
    const bad: string[] = []
    for (let k = 0; k < STORMS; k++) bad.push(...(await storm(kind, o)).map((x) => `${k}: ${x}`))
    expect(bad).toEqual([])
  }, 110_000)
})

describe('the same field at once', () => {
  it('one of the two is asked, with what each one wrote, and the answer reaches the other', async () => {
    const runs = Number(process.env.RUNS ?? 36) / 6
    for (const kind of ['task', 'issue'] as const) {
      await make(kind, runs)
      for (let k = 0; k < runs; k++) {
        const key = made[kind].pop()!, a = ++turn, b = ++turn, name = (['title', 'text', 'due'] as const)[k % 3], f = FIELDS[name], thing = key.replace(/^(.)-/, '$1|')
        await during(Promise.all([act(ana, key, f.put(a)), act(bruno, key, f.put(b))])); await settle()
        const asked = [ana, bruno].flatMap((c) => (on(c, (m) => m.live.sharingNow().mine[P]?.twice) ?? []).filter((x) => x.thing === thing).map((x) => ({ c, x })))
        expect(asked).toHaveLength(1)
        const { c, x } = asked[0]; expect([x.field, [x.mine, x.theirs]]).toEqual([name, c === ana ? [f.want(a), f.want(b)] : [f.want(b), f.want(a)]])
        await during(on(c, (m) => m.answer.answerTwice(P, x, x.mine))); await settle()
        for (const who of [ana, bruno]) { expect(f.of(await during(find(who, key)))).toBe(x.mine); expect(on(who, (m) => m.live.sharingNow().mine[P]?.twice)).toBeUndefined() }
      }
    }
  }, 110_000)
})
describe('something done without net over what the other had finished', () => {
  const over = (c: Computer, thing: string) => (on(c, (m) => m.live.sharingNow().mine[P]?.over) ?? []).filter((x) => x.thing === thing)
  for (const kind of ['task', 'issue'] as const) for (const send of [false, true]) it(`a ${kind} given and put a day: it does not go out until they say so, and ${send ? 'then it goes, open again' : 'left finished nothing goes'}`, async () => {
    await make(kind, 1); const key = made[kind].pop()!, thing = key.replace(/^(.)-/, '$1|'), seen = async (c: Computer) => { const e = await during(find(c, key)); return [e.col, e.who, e.due] }
    connect(bruno, false); await during(act(bruno, key, { who: ['Marta'], due: '2027-03-05' })); await pass(60_000)
    await during(act(ana, key, { col: 'done' })); await settle(); connect(bruno, true); await settle(40_000)
    // Nothing of it is in the other computer, and here it is as it was left there.
    for (const c of [ana, bruno]) expect(await seen(c)).toEqual(['done', [], '']); expect(over(ana, thing)).toEqual([])
    expect(over(bruno, thing)).toMatchObject([{ by: 'Ana', mine: { due: '2027-03-05' } }]); /* Ana only finished it. */ expect(on(bruno, (m) => m.happened.lately(thing, 'state'))?.to).toMatch(/done|resolved|closed/); for (const f of ['due', 'who'] as const) expect(on(bruno, (m) => m.happened.lately(thing, f))).toBeUndefined(); expect(on(bruno, (m) => m.live.sharingNow().mine[P]?.twice)).toBeUndefined()
    await settle(60_000); expect(over(bruno, thing)).toHaveLength(1)
    await during(on(bruno, (m) => m.live.answerOver(P, over(bruno, thing)[0], send))); await settle()
    for (const c of [ana, bruno]) { expect(over(c, thing)).toEqual([]); expect(await seen(c)).toEqual(send ? ['todo', ['Marta'], '2027-03-05'] : ['done', [], '']) }
  }, 60_000)
  it('what both can have, or what was done before it was finished, is not asked', async () => {
    await make('task', 1); const key = made.task.pop()!, thing = key.replace(/^(.)-/, '$1|')
    connect(bruno, false); await during(act(bruno, key, { text: 'Bring the long screws' })); await during(act(ana, key, { col: 'done' })); await settle(); connect(bruno, true); await settle(40_000)
    expect(over(bruno, thing)).toEqual([]); for (const c of [ana, bruno]) { const e = await during(find(c, key)); expect([e.col, FIELDS.text.of(e)]).toEqual(['done', 'Bring the long screws']) }
  }, 60_000)
})
describe('the text that does not stay', () => {
  const lost = (e: Entry): Array<{ was?: string; of?: string }> => ('issue' in e.of ? e.of.issue.events : 'work' in e.of ? e.of.work.events : []).flatMap((x) => (x.what === 'title' || x.what === 'text' || x.what === 'description' ? [{ ...(x.was ? { was: x.was } : {}), ...(x.of ? { of: x.of } : {}) }] : []))
  const asks = (c: Computer, thing: string) => (on(c, (m) => m.live.sharingNow().mine[P]?.twice) ?? []).filter((x) => x.thing === thing)
  for (const kind of ['task', 'issue'] as const) for (const pick of ['mine', 'theirs', 'both'] as const) it(`${kind}, ${pick}: the words of the other are in what has happened, for both, with whose they were`, async () => {
    await make(kind, 1); const key = made[kind].pop()!, thing = key.replace(/^(.)-/, '$1|')
    await during(act(ana, key, { text: 'As it was' })); await settle()
    await during(Promise.all([act(ana, key, { text: 'What Ana says' }), act(bruno, key, { text: 'What Bruno says' })])); await settle()
    const c = asks(ana, thing).length ? ana : bruno, x = asks(c, thing)[0], other = c === ana ? 'Bruno' : 'Ana'; expect(x.by).toBe(other)
    await during(on(c, (m) => m.answer.answerTwice(P, x, pick === 'both' ? m.answer.bothTexts(x) : x[pick]))); await settle()
    for (const who of [ana, bruno]) {
      const e = await during(find(who, key)), text = FIELDS.text.of(e); expect(asks(who, thing)).toEqual([])
      if (pick === 'both') expect(text).toBe(`${x.theirs}\n\n${x.mine}`)
      else { expect(text).toBe(x[pick]); expect(lost(e)).toContainEqual(pick === 'mine' ? { was: x.theirs, of: other } : { was: x.mine, of: c.name }) }
    }
  }, 60_000)
  it('a question that nobody answered is still there after writing again, by either of them', async () => {
    await make('task', 1); const key = made.task.pop()!, thing = key.replace(/^(.)-/, '$1|')
    await during(Promise.all([act(ana, key, { title: 'From Ana' }), act(bruno, key, { title: 'From Bruno' })])); await settle()
    const c = asks(ana, thing).length ? ana : bruno, other = c === ana ? bruno : ana
    await during(act(c, key, { title: 'I write again' })); await settle(); expect(asks(c, thing)).toMatchObject([{ mine: 'I write again', theirs: `From ${other.name}` }])
    await during(act(other, key, { title: 'And so do I' })); await settle(); expect(asks(c, thing)).toMatchObject([{ theirs: 'And so do I' }])
    await during(on(c, (m) => m.answer.answerTwice(P, asks(c, thing)[0], 'I write again'))); await settle()
    for (const who of [ana, bruno]) { expect((await during(find(who, key))).title).toBe('I write again'); expect(asks(who, thing)).toEqual([]) }
  }, 60_000)
})
describe('deleted by one while the other writes in it', () => {
  it('the half sentence is kept, it says who, and it comes back for both with its words still there', async () => {
    for (const kind of ['task', 'issue'] as const) {
      await make(kind, 3)
      for (const [left, box] of [['', ''], ['The slab is not', 'text'], ['And who pays', 'talk']]) {
        const key = made[kind].pop()!, full = box === 'talk' ? `${key}:` : `${box}:${key}`
        if (left) on(bruno, (m) => m.draft.keepDraft(full, box === 'text' ? { text: left, base: '' } : left))
        const e = await during(find(ana, key)); await during(on(ana, (m) => m.erase.erase([e], { me: 'Ana', work: () => m.work.loadWork() ?? [], commit: (f) => m.work.saveWork(f(m.work.loadWork() ?? [])) }))); await settle()
        for (const c of [ana, bruno]) expect((await during(read(c))).some((x) => x.key === key)).toBe(false)
        const said = on(bruno, (m) => m.taken.takenNow())
        // Not open and with nothing written: it goes without a word, and it waits in the bin.
        if (!left) { expect(said).toEqual([]); continue }
        expect(said).toMatchObject([{ key, by: 'Ana', text: left, title: e.title }])
        expect(await during(on(bruno, (m) => m.taken.untake(said[0])))).toBe(true); await settle()
        for (const c of [ana, bruno]) expect((await during(find(c, key))).title).toBe(e.title)
        expect(on(bruno, (m) => m.taken.takenNow())).toEqual([]); expect(on(bruno, (m) => m.draft.draft(full))).toEqual(box === 'text' ? { text: left, base: '' } : left)
        // Changed after it came back, it goes on being one for both.
        const n = ++turn; await during(act(ana, key, FIELDS.title.put(n))); await settle(); expect((await during(find(bruno, key))).title).toBe(`Title ${n}`)
      }
    }
  }, 110_000)
})
void server
describe('what a colleague does to a thing that is in use here', () => {
  for (const kind of ['task', 'issue'] as const) it(`${kind}: changed here without a net and deleted there, it is said when the net comes, and it comes back as it was changed`, async () => {
    await make(kind, 1); const key = made[kind].pop()!; connect(bruno, false)
    await during(act(bruno, key, { title: 'Written with no net' })); const e = await during(find(ana, key))
    await during(on(ana, (m) => m.erase.erase([e], { me: 'Ana', work: () => m.work.loadWork() ?? [], commit: (f) => m.work.saveWork(f(m.work.loadWork() ?? [])) }))); await settle()
    connect(bruno, true); await settle(20_000)
    const said = on(bruno, (m) => m.taken.takenNow()); expect(said).toMatchObject([{ key, mine: true, title: 'Written with no net' }])
    expect(await during(on(bruno, (m) => m.taken.untake(said[0])))).toBe(true); await settle()
    for (const c of [ana, bruno]) expect((await during(find(c, key))).title).toBe('Written with no net')
  }, 60_000)
  for (const kind of ['task', 'issue'] as const) it(`${kind}: finished or given another day there, it is told here with who it was, and to nobody else`, async () => {
    await make(kind, 1); const key = made[kind].pop()!, thing = key.replace(/^(.)-/, '$1|')
    await during(act(ana, key, { due: '2027-01-15' })); await settle(); await during(act(ana, key, { col: 'done' })); await settle()
    const done = on(bruno, (m) => m.happened.lately(thing, 'state')); expect(done).toMatchObject({ by: 'Ana' }); expect(on(bruno, (m) => m.happened.isOver(done!.to))).toBe(true)
    expect(on(bruno, (m) => m.happened.lately(thing, 'due'))).toMatchObject({ by: 'Ana', to: '2027-01-15' })
    for (const f of ['state', 'due'] as const) expect(on(ana, (m) => m.happened.lately(thing, f))).toBeUndefined()
    on(bruno, (m) => m.happened.seenIt(thing)); expect(on(bruno, (m) => m.happened.lately(thing, 'state'))).toBeUndefined()
  }, 60_000)
})
