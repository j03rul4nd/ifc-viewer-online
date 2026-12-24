// @vitest-environment node
// Any two versions, against models whose truth is known (../decide/truth): four
// versions of a small building, and the same four with every identifier made
// again in v3. The second has to say what the first says.
import { beforeAll, beforeEach, expect, it } from 'vitest'
import type { contextFor } from '../decide/open'
import type { ReviewInput } from '../decide/review'
import type { minutesData } from '../round-send/minutes'
import type { assign, parcels } from '../round-send/send'
import { caseOf, filesOf } from '../decide/truth/cases'
import { install } from '../decide/truth/kit'
import { changeProjects, loadProjects } from '../projects/store'
import { createProject, removeDelivery, type Project } from '../projects/model'
import { compareAny, neighbours, wayBetween, type FreeRound } from './free'
import { openFile, prepareRound } from './prepare'
import { type changeRound, dropRounds, getRound, type putRound } from './store'
import { clearDbs, rowsOf, storage } from './test-kit'
import type { Round } from './types'

beforeAll(install, 60_000)
let id = ''
beforeEach(() => { clearDbs(); storage.clear(); changeProjects(() => []); changeProjects((l) => { const [n, p] = createProject(l, { name: 'Cadena', check: { kind: 'profile', id: 'quality' } }); id = p!.id; return n }) })
const project = (): Project => loadProjects().find((p) => p.id === id)!
const at = (label: string, stream = 'M'): string => project().deliveries.find((d) => d.label === label && (d.stream ?? '') === stream)!.id

/** The same id for the same id, always another one. */
const again = (g: string): string => `${g[0]}${[...g.slice(1)].reverse().join('')}`.replace(/.$/, (c) => (c === 'z' ? 'y' : 'z'))
const anew = (text: string): string => text.replace(/(=\s*IFC\w+\(')([0-9A-Za-z_$]{22})(')/g, (_, a, g, b) => `${a}${again(g)}${b}`)
const cadena = caseOf('cadena')
async function bring(o: { trade?: 'M' | 'S'; upTo?: number; newIdsFrom?: number; stream?: string; tail?: string } = {}): Promise<void> {
  for (let v = 1; v <= (o.upTo ?? 4); v++) {
    const f = filesOf(cadena, v).find((x) => x.m.d === (o.trade ?? 'M'))!, text = o.newIdsFrom && v >= o.newIdsFrom ? anew(f.text) : f.text, end = 'END-ISO-10303-21;'
    const r = await prepareRound({ opened: await openFile(new File([Buffer.from(o.tail ? text.replace(end, `${o.tail}\n${end}`) : text, 'latin1')], f.name)), to: { projectId: id, stream: o.stream ?? 'M' }, by: 'Ana', droppedAt: Date.now() })
    if (!r.ok) throw new Error(r.why)
  }
}
/** What it says, with the ids of v1 where the element was in v1. */
const told = (r: FreeRound, name: (g: string) => string = (g) => g): string[] => r.model.changes.map((c) => `${c.kind} ${name(c.el.was ?? c.el.g)}`).sort()

it('v1 and v4 when v3 made every identifier again: it says what it says when they last', async () => {
  await bring()
  const plain = (await compareAny(id, at('v1'), at('v4')))!, inV3 = new Set((await getRound(at('v3')))!.model.changes.filter((c) => c.kind === 'moved').map((c) => c.el.g))
  expect(plain.model.failure).toBeNull(); expect(plain.model.changes.length).toBeGreaterThan(3)
  changeProjects(() => []); clearDbs(); changeProjects((l) => { const [n, p] = createProject(l, { name: 'Otra', check: { kind: 'profile', id: 'quality' } }); id = p!.id; return n })
  await bring({ newIdsFrom: 3 })
  const joined = (await compareAny(id, at('v1'), at('v4')))!, back = new Map(filesOf(cadena, 4).find((x) => x.m.d === 'M')!.text.match(/'[0-9A-Za-z_$]{22}'/g)!.map((g) => [again(g.slice(1, -1)), g.slice(1, -1)]))
  const moved = plain.model.changes.filter((c) => c.kind === 'moved').map((c) => c.el.g)
  expect(moved.length).toBeGreaterThan(0)
  // What it knew by id it knows through the way, also what moved before. What moved in the very version that made the ids again cannot be
  // told by anybody, like what was born or deleted: it is "not recognised", and never something else.
  const a = told(plain), b = told(joined, (g) => back.get(g) ?? g)
  expect(a.filter((x) => !/^(added|removed)/.test(x)).filter((x) => !b.includes(x) && !inV3.has(x.split(' ')[1]))).toEqual([])
  expect(b.filter((x) => !a.includes(x))).toEqual([])
  for (const c of joined.model.changes.filter((c) => c.kind === 'moved')) expect(c.el.was && back.get(c.el.g)).toBe(c.el.was)
  const lost = a.filter((x) => !b.includes(x)); expect(joined.model.notCompared.notRecognised).toEqual({ before: lost.filter((x) => !x.startsWith('added')).length, after: lost.filter((x) => !x.startsWith('removed')).length })
  expect(joined.unknownWay).toBeUndefined()
}, 60_000)

it('without a round of the way nor its model it goes by shape, and says which version', async () => {
  await bring({ newIdsFrom: 3 })
  await dropRounds([at('v3')])
  const r = (await compareAny(id, at('v1'), at('v4')))!
  expect(r.unknownWay).toEqual(['v3'])
  // Nothing is said to be deleted when it only was not recognised.
  expect(r.model.guidRegenerated).toBe(true)
  if (r.model.notCompared.notRecognised?.after) expect(r.model.byKind.removed ?? 0).toBe(0)
}, 60_000)

it('the older one goes first whatever order they are asked in, next to each other it is the round there is, and nothing is kept', async () => {
  await bring()
  const rounds = JSON.stringify([...rowsOf('ifc-workspace-rounds', 'rounds')]), issues = rowsOf('ifc-workspace-issues', 'issues').size, before = JSON.stringify(loadProjects())
  const one = (await compareAny(id, at('v4'), at('v2')))!
  expect([one.fromId, one.toId, one.stream]).toEqual([at('v2'), at('v4'), 'M'])
  expect(await compareAny(id, at('v2'), at('v4'))).toBe(one)
  expect(await compareAny(id, at('v2'), at('v3'))).toBeNull(); expect(neighbours(project(), at('v3'), at('v2'))!.id).toBe(at('v3')); expect(neighbours(project(), at('v4'), at('v2'))).toBeNull()
  expect(await compareAny(id, at('v2'), at('v2'))).toBeNull(); expect(await compareAny(id, at('v2'), 'nope')).toBeNull()
  expect([JSON.stringify([...rowsOf('ifc-workspace-rounds', 'rounds')]), rowsOf('ifc-workspace-issues', 'issues').size, JSON.stringify(loadProjects())]).toEqual([rounds, issues, before])
  const stop = new AbortController(); stop.abort()
  expect(await compareAny(id, at('v1'), at('v3'), { signal: stop.signal })).toBeNull()
  // A version of the way taken away: the two that are left are next to each other now.
  changeProjects((l) => removeDelivery(l, id, at('v3')))
  expect(neighbours(project(), at('v2'), at('v4'))!.id).toBe(at('v4'))
}, 60_000)

it('other rules are said, and are never fixed problems', async () => {
  await bring({ upTo: 3 })
  changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((d) => (d.label === 'v1' ? { ...d, checkKey: 'ids:otro' } : d)) })))
  const r = (await compareAny(id, at('v1'), at('v3')))!, whys = new Set(r.items.flatMap((i) => i.why ?? []))
  expect(r.counts.fixed).toBe(0)
  if (r.items.some((i) => i.old)) expect(whys.has('other-check')).toBe(true)
}, 60_000)

it('two disciplines are not compared, though they had the same identifiers', async () => {
  // The same file cannot be twice in one check: one more line, and it is another file with the same elements.
  await bring({ upTo: 2 }); await bring({ upTo: 2, stream: 'S', tail: '/* S */' })
  expect(wayBetween(project(), at('v1'), at('v2', 'S'))).toBeNull()
  expect(await compareAny(id, at('v1'), at('v2', 'S'))).toBeNull()
}, 60_000)

/** Each of these is `false` for the compiler: the day a FreeRound is taken for a round, tsc says it here. */
type Taken<T> = FreeRound extends T ? true : false
type Asks<F extends (...a: never[]) => unknown> = Parameters<F>[0] extends { round: infer R } ? Taken<R> : never
const TAKEN: { kept: Taken<Parameters<typeof putRound>[0]>; changed: Taken<ReturnType<Parameters<typeof changeRound>[1]>>; a: Taken<Round>; review: Taken<ReviewInput['round']>; decisions: Taken<Parameters<typeof contextFor>[2]>; minutes: Asks<typeof minutesData>; send: Asks<typeof parcels>; assign: Asks<typeof assign>; id: 'id' extends keyof FreeRound ? true : false; proposals: 'proposals' extends keyof FreeRound ? true : false }
  = { kept: false, changed: false, a: false, review: false, decisions: false, minutes: false, send: false, assign: false, id: false, proposals: false }
it('what keeps, decides or sends a round does not take one of these', () => { expect(Object.values(TAKEN).every((x) => !x)).toBe(true) })
