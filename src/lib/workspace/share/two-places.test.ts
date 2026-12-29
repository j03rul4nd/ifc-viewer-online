// @vitest-environment node
// A thing that goes from one project of the company to another, many times and by
// two at once: it is always in one of them, in the company and in each window.
import { gunzipSync } from 'node:zlib'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { clock, computer, during, on, pass, random, seed, server, type Computer } from './two.test-kit'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

type Kind = 'task' | 'issue'
const KINDS: Kind[] = ['task', 'issue'], RUNS = Number(process.env.RUNS ?? 8)
let dolors: Computer, nil: Computer, A = '', B = '', C = '', k = 0
const both = (): Computer[] => [dolors, nil], settle = (ms = 12_000): Promise<void> => pass(ms), keyOf = (kind: Kind, id: string): string => `${kind[0]}-${id}`
const where = (c: Computer, kind: Kind, id: string): Promise<string | null> => during(on(c, async (m) => { const x = kind === 'issue' ? (await m.issues.storedIssues())?.find((y) => y.guid === id) : m.work.loadWork()?.find((y) => y.created === id); return x ? x.projectId ?? '' : null }))
/** What the company has, project by project. */
function there(kind: Kind, id: string): string[] {
  return [A, B, C].filter((p) => {
    const part = server.projects.get(p)!.parts.find((x) => x.n === (kind === 'task' ? 'workspace.gz' : 'projects.gz'))!, v = JSON.parse(gunzipSync((server.store.get(part.h) as unknown as { bytes: Uint8Array }).bytes).toString()) as { work?: Array<{ created: string }>; tracked?: Array<{ guid: string }> }
    return kind === 'task' ? v.work?.some((x) => x.created === id) : v.tracked?.some((x) => x.guid === id)
  })
}
const make = async (kind: Kind, home = A): Promise<string> => {
  const id = await during(on(dolors, async (m) => {
    const at = new Date(Date.now() + ++k).toISOString()
    if (kind === 'task') { const [l, w] = m.model.createWork(m.work.loadWork() ?? [], { title: `Task ${k}`, body: 'the whole text', author: 'm1', projectId: home }, at); m.work.saveWork(l); return w.created }
    let id = ''; await m.issues.changeIssues((l, next) => { const i = m.issue.newIssue({ title: `Crack ${k}`, description: 'the whole text', projectId: home }, next(), 'Dolors', at)!; id = i.guid; return { issues: [...l, i] } }); return id
  }))
  await settle(); return id
}
const move = (c: Computer, kind: Kind, id: string, to: string): Promise<unknown> => on(c, async (m) => (kind === 'issue' ? m.issues.changeIssue(id, (i) => m.issue.patchIssue(i, { projectId: to }, c.name)) : m.work.saveWork(m.model.patchWork(m.work.loadWork()!, m.work.loadWork()!.find((w) => w.created === id)?.n ?? -1, { projectId: to }))))
const drop = async (c: Computer, kind: Kind, id: string): Promise<unknown> => during(on(c, async (m) => { const e = m.all.entriesOf({ issues: (await m.issues.storedIssues())!, work: m.work.loadWork() ?? [], projects: m.projects.loadProjects(), extras: m.extra.noExtras(), me: c.name }).find((x) => x.key === keyOf(kind, id)); /* It went away while the finger was coming down. */ return e && m.erase.erase([e], { me: c.name, work: () => m.work.loadWork() ?? [], commit: (f) => m.work.saveWork(f(m.work.loadWork() ?? [])) }) }))
const inBin = (c: Computer, kind: Kind, id: string) => during(on(c, async (m) => ((await m.bin.readGone()) ?? []).filter((g) => m.moved.goneKey(g) === keyOf(kind, id))))
const bring = async (c: Computer, kind: Kind, id: string): Promise<unknown> => { const g = (await inBin(c, kind, id))[0]; return g && during(on(c, (m) => m.bin.bringBack(g, (f) => m.work.saveWork(f(m.work.loadWork() ?? []))))) }
const line = (c: Computer, kind: Kind, id: string) => on(c, (m) => m.moved.movedLines()).find((x) => x.key === keyOf(kind, id))
const name = (p: string | null): string => (p === null ? 'nowhere' : ({ [A]: 'A', [B]: 'B', [C]: 'C' } as Record<string, string>)[p] ?? 'no project')

beforeAll(async () => {
  seed(Number(process.env.SEED ?? 7)); dolors = await computer('Dolors'); nil = await computer('Nil')
  for (const c of both()) on(c, (m) => m.live.startSharing())
  await settle()
  const ids = await during(on(dolors, async (m) => { for (const n of ['Muro', 'Huecos', 'Nave']) m.projects.changeProjects((l) => m.project.createProject(l, { name: n, client: '', discipline: '', check: { kind: 'health' } } as never)[0]); const l = m.projects.loadProjects(); for (const p of l) await m.live.shareNow(p.id, false); return ['Muro', 'Huecos', 'Nave'].map((x) => l.find((p) => p.name === x)!.id) })); [A, B, C] = ids
  await settle(); for (const id of ids) await during(on(nil, (m) => m.live.bringNow(id))); await settle()
}, 60_000)

/** Several moves with that time between them, looking all the while. What is wrong, in words. */
async function run(kind: Kind, o: { who: Computer[]; gap: () => number; places: string[]; slow?: Computer }): Promise<string[]> {
  const id = await make(kind), bad = new Set<string>(), n = 2 + Math.floor(random() * 4); let last = A
  if (o.slow) o.slow.lag = [250, 900]
  const look = async (): Promise<void> => { if (!there(kind, id).length) bad.add('in no project of the company'); for (const c of both()) { const p = await where(c, kind, id); if (!p) bad.add(`${name(p)} for ${c.name}`) } }
  for (let j = 0; j < n; j++) {
    const c = o.who[Math.floor(random() * o.who.length)], at = await where(c, kind, id), to = o.places.filter((p) => p !== at)[Math.floor(random() * (o.places.length - 1))]
    // The last one said, by the hour of whoever says it.
    last = to; await during(move(c, kind, id, to)); const until = clock.now + o.gap(); while (clock.now < until) { await pass(Math.min(170, until - clock.now)); await look() }
  }
  for (let j = 0; j < 30; j++) { await pass(200); await look() }
  await settle(o.slow ? 45_000 : 12_000); await look(); for (const c of both()) delete c.lag
  const saves = server.saves; await pass(4000); if (server.saves !== saves) bad.add('they go on saving, and nobody does anything')
  const now = [await where(dolors, kind, id), await where(nil, kind, id)]
  if (now.some((p) => p !== last)) bad.add(`said ${name(last)}: Dolors ${name(now[0])}, Nil ${name(now[1])}`)
  if (there(kind, id).join() !== last) bad.add(`said ${name(last)}: the company has it in ${there(kind, id).map(name).join() || 'none'}`)
  for (const c of both()) {
    if ((await inBin(c, kind, id)).length) bad.add(`among the deleted ones of ${c.name}`)
    if (on(c, (m) => m.taken.takenNow()).some((x) => !x.to)) bad.add(`${c.name} is told that it was taken away`)
    if (o.who.length === 1 && c === o.who[0] && line(c, kind, id)?.by) bad.add(`${c.name} is told what ${line(c, kind, id)!.by} did`)
  }
  return [...bad]
}
const GAPS = [40, 300, 450, 700, 1000, 1500, 2200, 3000, 3300]
describe.each(KINDS)('a %s that goes from project to project', (kind) => {
  for (const [title, o] of [
    ['by one person, with three seconds between', () => ({ who: [dolors], gap: () => 2700 + random() * 600, places: [A, B] })],
    ['by the other one', () => ({ who: [nil], gap: () => GAPS[Math.floor(random() * GAPS.length)], places: [A, B] })],
    ['between three projects, by one, at any pace', () => ({ who: [dolors], gap: () => GAPS[Math.floor(random() * GAPS.length)], places: [A, B, C] })],
    ['by the two, at any pace', () => ({ who: [dolors, nil], gap: () => GAPS[Math.floor(random() * GAPS.length)], places: [A, B, C] })],
    ['and one window is slower', () => ({ who: [dolors, nil], gap: () => GAPS[Math.floor(random() * GAPS.length)], places: [A, B, C], slow: random() < 0.5 ? dolors : nil })],
  ] as const) it(`${title}: it is always in one, and at the end in the last one`, async () => {
    const bad: string[] = []
    for (let j = 0; j < RUNS; j++) bad.push(...(await run(kind, o())).map((x) => `${j}: ${x}`))
    expect(bad).toEqual([])
  }, 170_000)
})

const act = (c: Computer, id: string): Array<string> => on(c, (m) => m.gate.loadLog()).filter((e) => e.projectId === id && /_back$/.test(e.type)).map((e) => `${e.by}: ${e.label}`)
const alive = async (kind: Kind, id: string): Promise<Array<string | null>> => [await where(dolors, kind, id), await where(nil, kind, id)]
describe.each(KINDS)('a %s that is deleted and brought back', (kind) => {
  it.each(['at home', 'after going to another project'])('%s: whoever brings it back, it is back for everybody, and nobody has it among the deleted ones', async (how) => {
    const id = await make(kind), home = how === 'at home' ? A : B; if (home === B) { await during(move(dolors, kind, id, B)); await settle() }
    for (const [who, back] of [[nil, dolors], [dolors, nil], [nil, nil], [dolors, dolors]]) {
      await drop(who, kind, id); await settle(); expect(await alive(kind, id)).toEqual([null, null]); expect(there(kind, id)).toEqual([])
      for (const c of both()) expect(await inBin(c, kind, id)).toHaveLength(1)
      const n = act(who === nil ? dolors : nil, home).length; await bring(back, kind, id); await settle()
      expect(await alive(kind, id)).toEqual([home, home]); expect(there(kind, id)).toEqual([home]); for (const c of both()) expect(await inBin(c, kind, id)).toEqual([])
      for (const c of both()) { expect(act(c, home)).toHaveLength(n + 1); expect(act(c, home)[0]).toMatch(new RegExp(`^${back.name}: .*${k}$`)) }
    }
  }, 120_000)
  it('and moved at once to another project: it is there, and in no other place', async () => {
    const id = await make(kind); await drop(nil, kind, id); await settle(); await bring(dolors, kind, id); await during(move(dolors, kind, id, C)); await settle()
    expect(await alive(kind, id)).toEqual([C, C]); expect(there(kind, id)).toEqual([C]); for (const c of both()) expect(await inBin(c, kind, id)).toEqual([])
  }, 60_000)
  it('moved by one and deleted by the other at the same time: it is not lost', async () => {
    for (const first of both()) for (const gap of [0, 400, 900]) {
      const id = await make(kind), other = first === dolors ? nil : dolors
      await during(move(first, kind, id, B)); await pass(gap); if (await where(other, kind, id) !== A) continue
      await drop(other, kind, id); await settle(); await settle()
      expect(await alive(kind, id)).toEqual([B, B]); expect(there(kind, id)).toEqual([B]); for (const c of both()) expect(await inBin(c, kind, id)).toEqual([])
    }
  }, 120_000)
  it('moved, deleted and brought back by the two at any pace: at the end both have the same, and what is alive is not among the deleted ones', async () => {
    const bad: string[] = []
    for (let j = 0; j < RUNS; j++) {
      const id = await make(kind), did: string[] = []
      for (let n = 0; n < 5; n++) {
        const c = both()[Math.floor(random() * 2)], at = await where(c, kind, id), what = at === null ? 'bring' : random() < 0.5 ? 'drop' : 'move', to = [A, B, C].filter((x) => x !== at)[Math.floor(random() * 2)]
        if (what === 'bring') { if (!(await inBin(c, kind, id)).length) bad.push(`${j}: neither here nor among the deleted ones of ${c.name}`); else await bring(c, kind, id) } else if (what === 'drop') await drop(c, kind, id); else await during(move(c, kind, id, to))
        did.push(`${c.name} ${what} ${what === 'move' ? name(to) : ''}`); await pass(GAPS[Math.floor(random() * GAPS.length)])
      }
      await settle(20_000); const saves = server.saves, now = await alive(kind, id), here = there(kind, id), say = (x: string): void => { bad.push(`${j}: ${x} · ${did.join(', ')}`) }; await pass(4000)
      if (now[0] !== now[1] || here.join() !== (now[0] ?? '')) say(`Dolors ${name(now[0])}, Nil ${name(now[1])}, the company ${here.map(name).join() || 'none'}`)
      for (const c of both()) if ((await inBin(c, kind, id)).length !== (now[0] === null ? 1 : 0)) say(`${(await inBin(c, kind, id)).length} among the deleted ones of ${c.name}, and it is ${name(now[0])}`)
      if (server.saves !== saves) say('they go on saving')
    }
    expect(bad).toEqual([])
  }, 170_000)
})
describe.each(KINDS)('a %s that somebody else is writing in goes to another project', (kind) => {
  it.each([['A', 'B'], ['B', 'A'], ['C', 'A'], ['A', 'C']])('from %s to %s: they are told where it is, and what they wrote is in its box', async (from, to) => {
    const at = { A, B, C } as Record<string, string>, id = await make(kind, at[from]), key = keyOf(kind, id), box = `text:${key}`, half = { text: 'half a sentence', base: 'the whole text' }
    on(nil, (m) => m.draft.keepDraft(box, half)); await during(move(dolors, kind, id, at[to])); await settle()
    const said = on(nil, (m) => m.taken.takenNow()).filter((x) => x.key === key); expect(said).toMatchObject([{ by: 'Dolors', to: at[to], text: 'half a sentence' }]); expect(on(dolors, (m) => m.taken.takenNow())).toEqual([])
    on(nil, (m) => m.taken.leaveTaken(said[0])); expect(on(nil, (m) => m.taken.takenNow())).toEqual([]); expect(on(nil, (m) => m.draft.draft(box))).toEqual(half)
    // Said once: the next times that it comes, or that the page is opened, it waits in the bell.
    await settle(); expect(on(nil, (m) => m.taken.takenNow())).toEqual([])
    expect(line(nil, kind, id)).toMatchObject({ what: 'out', by: 'Dolors', to: at[to] }); expect(line(dolors, kind, id)?.by ?? '').toBe(''); on(nil, (m) => m.draft.keepDraft(box, null))
  }, 60_000)
})
describe.each(KINDS)('a %s deleted by one while the other changes its title', (kind) => {
  const erase = (c: Computer, id: string): Promise<unknown> => during(on(c, async (m) => {
    if (kind === 'issue') { const i = (await m.issues.storedIssues())!.find((x) => x.guid === id)!; await m.issues.changeIssues((l) => ({ issues: l.filter((x) => x.guid !== id) })); m.gate.issueDeleted(i, 'A', c.name); await m.bin.putGone([{ id: `i-${id}`, at: new Date().toISOString(), by: c.name, title: i.title, projectId: A, project: 'A', issue: i }]); return }
    const w = m.work.loadWork()!.find((x) => x.created === id)!; m.work.saveWork(m.work.loadWork()!.filter((x) => x.created !== id)); m.gate.taskDeleted(w, 'A', c.name); await m.bin.putGone([{ id: `t-${id}-${w.n}`, at: new Date().toISOString(), by: c.name, title: w.title, projectId: A, project: 'A', task: w }])
  }))
  it('it says who it was; brought back by the other, no notice says that it is out, and whoever deleted it is told', async () => {
    const id = await make(kind), key = keyOf(kind, id), box = `text:${key}`; on(nil, (m) => m.draft.keepDraft(box, 'half a sentence'))
    await during(on(nil, async (m) => (kind === 'issue' ? m.issues.changeIssue(id, (i) => m.issue.patchIssue(i, { title: 'Another name' }, 'Nil')) : m.work.saveWork(m.model.patchWork(m.work.loadWork()!, m.work.loadWork()!.find((w) => w.created === id)!.n, { title: 'Another name' })))))
    await erase(dolors, id); await settle()
    const card = on(nil, (m) => m.taken.takenNow()).find((x) => x.key === key); expect(card).toMatchObject({ by: 'Dolors', title: 'Another name' })
    // Dolors has the notice up too, and it is brought back by Nil.
    await during(on(dolors, (m) => m.taken.sayTaken(key))); expect(on(dolors, (m) => m.taken.takenNow()).some((x) => x.key === key)).toBe(true)
    await during(on(nil, (m) => m.taken.untake(card!))); await settle()
    expect(await where(dolors, kind, id)).toBe(A); expect(on(dolors, (m) => m.taken.takenNow())).toEqual([]); expect(on(nil, (m) => m.taken.takenNow())).toEqual([])
    expect(line(dolors, kind, id)).toMatchObject({ what: 'back', by: 'Nil', project: A, mine: true }); expect(await inBin(dolors, kind, id)).toEqual([])
    on(nil, (m) => m.draft.keepDraft(box, null))
  }, 60_000)
})
describe.each(KINDS)('a %s taken out by one while the other moves it to another project', (kind) => {
  it('it is where the last one put it for both, and whoever took it out is told in it', async () => {
    const id = await make(kind), key = keyOf(kind, id), box = `text:${key}`; on(nil, (m) => m.draft.keepDraft(box, 'half a sentence'))
    await during(Promise.all([move(nil, kind, id, ''), move(dolors, kind, id, B)])); await settle(); await settle()
    for (const c of [nil, dolors]) expect(await where(c, kind, id), c.name).toBe(B)
    expect(on(nil, (m) => m.taken.takenNow()).filter((x) => x.key === key)).toMatchObject([{ by: 'Dolors', to: B }]); expect(on(dolors, (m) => m.taken.takenNow()).filter((x) => x.key === key)).toEqual([])
    on(nil, (m) => m.draft.keepDraft(box, null))
  }, 60_000)
})
