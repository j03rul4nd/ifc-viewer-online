import { describe, expect, it } from 'vitest'
import { deskIn, shelfOf, type Setup } from './desk.kit'
import { read } from './read'
import { ACTS, run, toolOf } from './run'
import { NOW, PEOPLE, PROJECTS, TABLE, THINGS } from './sentences-fixture'
import type { Done } from './types'

const setup = (more: Partial<Setup> = {}) => { const s = shelfOf(THINGS, 'Julia'), base = { me: 'Julia', today: '2026-12-27', people: PEOPLE, projects: PROJECTS }, d = deskIn(s, { ...base, ...more }); return { s, d, agent: deskIn(s, { ...base, agent: 'Claude' }), n: (k: string) => d.world().entries.find((e) => e.n === Number(k.slice(1)) && (k[0] === 'i') === (e.kind === 'problem'))! } }
const ok = (x: Done): Extract<Done, { ok: true }> => { if (!x.ok) throw new Error(JSON.stringify(x)); return x }
const seen = (d: ReturnType<typeof setup>['d']): string => JSON.stringify(d.world().entries.map((e) => [e.key, e.title, e.who, e.due, e.col, e.labels, e.high]))

describe('what a sentence says is what is done, and undone', () => {
  it.each(TABLE.filter((l) => l.must.startsWith('do ')))('$lang: $line', async (l) => {
    const { d } = setup(), before = d.world(), was = seen(d), r = read(l.line, { world: before, lang: l.lang, today: '2026-12-27', now: NOW }); if (r?.is !== 'do') throw new Error('not read')
    const did = ok(await run(r.act, r.input, d, before)), after = d.world()
    // Only what the line says has changed, with what it said that moves behind.
    const moved = after.entries.filter((e) => { const b = before.by.get(e.key); return !b || JSON.stringify([b.title, b.who, b.due, b.col, b.labels, b.high]) !== JSON.stringify([e.title, e.who, e.due, e.col, e.labels, e.high]) }).map((e) => e.key)
    expect(moved.sort()).toEqual(r.act === 'comment' ? [] : [...did.things, ...r.also.map((x) => x.e.key)].sort())
    for (const x of r.also) expect(after.by.get(x.e.key)!.due).toBe(x.day)
    expect(await did.undo!()).toBe(true); expect(seen(d)).toBe(was)
  })
})
describe('who may', () => {
  it('who only looks changes nothing', async () => { const { d, s } = setup({ may: (x) => x === 'read' }), was = JSON.stringify(s.work); for (const a of ACTS.filter((x) => x.does === 'change' || x.does === 'delete')) expect(await run(a.name, {}, d)).toEqual({ ok: false, why: 'may' }); expect(JSON.stringify(s.work)).toBe(was) })
  it('an agent never finishes, deletes, sends back nor says that it will not be done', async () => {
    const { agent } = setup()
    for (const [name, input] of [['finish', { things: ['task 12'] }], ['delete', { things: ['task 12'] }], ['send_back', { thing: 'task 12', why: 'x' }], ['sort', { thing: 'task 12', as: 'no', why: 'x' }]] as const) expect(await run(name, input, agent), name).toMatchObject({ ok: false, why: 'person' })
    expect(await run('change', { thing: 'task 12', stands: 'done' }, agent)).toMatchObject({ ok: false, why: 'needs', field: 'stands' })
  })
  it('not saved is said', async () => { const { d } = setup({ full: true }); expect(await run('finish', { things: ['task 12'] }, d)).toEqual({ ok: false, why: 'full' }) })
})
describe('what is not clear is not done', () => {
  it('two with the same number, two called Ana, a field that nobody asks for', async () => {
    const { d, s } = setup(), was = JSON.stringify([s.work, s.issues])
    expect(await run('finish', { things: ['14'] }, d)).toMatchObject({ ok: false, why: 'which', said: '14' })
    expect(await run('give', { things: ['task 12'], who: ['Ana'] }, d)).toMatchObject({ ok: false, why: 'which', could: ['Ana García', 'Ana Ruiz'] })
    expect(await run('give', { things: ['task 12'], who: ['Rosa'], when: 'friday' }, d)).toMatchObject({ ok: false, why: 'needs', field: 'when' })
    expect(await run('set_day', { things: ['task 12'], day: '2027-02-30' }, d)).toMatchObject({ ok: false, why: 'none', field: 'day' })
    // One of the two is not there: the other one is not touched either.
    expect(await run('finish', { things: ['task 12', 'task 99'] }, d)).toMatchObject({ ok: false, why: 'none', said: 'task 99' })
    expect(JSON.stringify([s.work, s.issues])).toBe(was)
  })
})
describe('a task given to an agent', () => {
  const describeIt = { now: 'Six plans.', should: 'Eight plans.', known: ['there are eight', 'each has its scale'], out: '-', about: ['P02'] }
  it('is told what is missing, taken once, handed in with its proof, sent back and accepted by a person', async () => {
    const { d, agent, n } = setup(), thing = 'task 12', other = deskIn(setup().s, { me: 'Luis', today: '2026-12-27', people: PEOPLE, projects: PROJECTS })
    expect(await run('sort', { thing, as: 'ready' }, agent)).toMatchObject({ why: 'missing', could: ['now', 'should', 'known', 'out', 'about'] })
    expect(await run('take', { thing }, agent)).toMatchObject({ why: 'missing' })
    ok(await run('describe', { thing, ...describeIt }, agent)); ok(await run('sort', { thing, as: 'ready' }, agent))
    expect(ok(await run('ready', {}, agent)).things).toEqual([n('t12').key])
    ok(await run('take', { thing }, agent)); expect(n('t12').col).toBe('doing')
    expect(ok(await run('ready', {}, agent)).things).toEqual([])
    expect(await run('take', { thing }, d)).toMatchObject({ why: 'taken', could: ['Claude (Julia)'] })
    expect(await run('describe', { thing, known: ['anything'] }, agent)).toMatchObject({ why: 'person' })
    const points = [{ text: 'there are eight', ok: true, proof: 'counted: 8' }]
    expect(await run('hand_in', { thing, did: 'Two more', points }, d)).toMatchObject({ why: 'taken' })
    expect(await run('hand_in', { thing, did: 'Two more', points }, agent)).toMatchObject({ why: 'needs', field: 'points', said: 'each has its scale' })
    ok(await run('hand_in', { thing, did: 'Two more', points: [...points, { text: 'each has its scale', ok: false, proof: 'the PDF has no text' }] }, agent))
    expect(n('t12').col).toBe('review'); expect(await run('finish', { things: [thing] }, agent)).toMatchObject({ why: 'person' })
    ok(await run('send_back', { thing, why: 'the scale of plan 3' }, d)); expect(n('t12').col).toBe('doing')
    ok(await run('finish', { things: [thing] }, d)); expect(n('t12').col).toBe('done'); void other
  })
  it('that waits for another is not in the list', async () => { const { d } = setup(); ok(await run('describe', { thing: 'task 17', ...describeIt }, d)); ok(await run('sort', { thing: 'task 17', as: 'ready' }, d)); expect(ok(await run('ready', {}, d)).things).toEqual([]); expect(await run('take', { thing: 'task 17' }, d)).toMatchObject({ why: 'taken', could: ['Planos de fachada'] }) })
  it('will not be done: with why, and it closes; undone, it is open', async () => { const { d, n } = setup(); expect(await run('sort', { thing: 'task 13', as: 'no' }, d)).toMatchObject({ why: 'needs', field: 'why' }); const x = ok(await run('sort', { thing: 'task 13', as: 'no', why: 'there is no garage' }, d)); expect(n('t13').col).toBe('done'); await x.undo!(); expect(n('t13').col).toBe('todo') })
})
describe('as tools', () => {
  it('each has a name of its own, what it is and a schema', () => { expect(new Set(ACTS.map((a) => a.name)).size).toBe(ACTS.length); for (const t of ACTS.map(toolOf)) { expect(t.name).toMatch(/^[a-z_]{3,40}$/); expect(t.description.length).toBeGreaterThan(20); for (const p of Object.values((t.inputSchema as { properties: Record<string, { description: string }> }).properties)) expect(p.description.length).toBeGreaterThan(5) } })
  it('looks without changing', async () => { const { d, s } = setup(), was = JSON.stringify([s.work, s.issues]); for (const [name, input] of [['find', { text: 'puertas' }], ['look', { thing: 'task 12' }], ['waiting', { who: 'Luis' }], ['changed_since', { day: '2026-12-01' }], ['ready', {}], ['agenda', {}], ['minutes', { project: 'Campus' }], ['message', { who: 'Rosa' }]] as const) expect((await run(name, input, d)).ok, name).toBe(true); expect(JSON.stringify([s.work, s.issues])).toBe(was); expect(await run('compare', { project: 'Campus', from: 'P01', to: 'P02' }, d)).toEqual({ ok: false, why: 'tab' }) })
})
describe('quick enough to be read at each letter', () => {
  it('in a list of four thousand', () => {
    const { d } = setup(), w = d.world(), many = Array.from({ length: 4000 }, (_, k) => ({ ...w.entries[0], key: `t-x${k}`, n: 1000 + k, title: `Plano ${k} de la zona ${k % 50}` })), world = { ...w, entries: [...w.entries, ...many] }, lines = ['termina 12', 'plano 77 zona', 'puertas para el viernes Ana', 'algo que no es nada de aquí'], t = performance.now()
    for (let k = 0; k < 5; k++) for (const l of lines) read(l, { world, lang: 'es', today: '2026-12-27', now: NOW })
    const each = (performance.now() - t) / 20; process.stderr.write(`each ${each.toFixed(1)} ms\n`); expect(each).toBeLessThan(120)
  })
})
