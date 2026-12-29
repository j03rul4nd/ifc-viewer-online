// @vitest-environment node
// What is built against a new version, with buildings whose truth is known before
// anything is compared (docs/SITE_EVIDENCE.md, "The memory of the site", part 2).
import { beforeAll, beforeEach, expect, it } from 'vitest'
import { dropRows, placesOf, tellRows, untellRows } from '../../evidence/rows'
import { idOf, ifcOf, type El, type Model } from '../decide/truth/ifc'
import { install } from '../decide/truth/kit'
import { createProject, type Project } from '../projects/model'
import { changeProjects, loadProjects } from '../projects/store'
import { openFile, prepareRound } from '../round/prepare'
import { clearDbs, storage } from '../round/test-kit'
import { printOfBuilt, type BuiltCheck } from './changed'
import { builtIn } from './check'
import { builtLines, builtOf, dropBuilt, sayBuilt, type BuiltState } from './said'

beforeAll(install, 60_000)
let id = ''
beforeEach(() => { clearDbs(); storage.clear(); changeProjects(() => []); changeProjects((l) => { const [n, p] = createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } }); id = p!.id; return n }) })
const project = (): Project => loadProjects().find((p) => p.id === id)!
const version = (label: string) => project().deliveries.find((d) => d.label === label)!

const wall = (key: string, x: number, more: Partial<El> = {}): El => ({ key, c: 'Wall', name: `Muro ${key}`, at: [x, 0, 0], size: [0.2, 5, 3], level: 0, ...more })
// Not in a row at one distance: a building that is all alike can be moved one step and be the same.
const HOUSE: El[] = [wall('A', 0), wall('B', 3), wall('C', 7.1), wall('D', 12.3), wall('E', 18.7), wall('F', 21), wall('G', 26.4), wall('H', 33.2)]
const model = (v: number, els: El[], o: Partial<Model> = {}): Model => ({ d: 'A', version: v, file: 'ARQ.ifc', els, schema: 'IFC4', revit: false, unit: 'm', place: { x: 0, y: 0, deg: 0 }, ...o })
const but = (els: El[], change: Record<string, Partial<El> | null>): El[] => els.flatMap((e) => (change[e.key] === null ? [] : [{ ...e, ...change[e.key] }]))
const g = (key: string): string => idOf(model(1, []), HOUSE.find((e) => e.key === key)!)
async function bring(m: Model): Promise<void> {
  const r = await prepareRound({ opened: await openFile(new File([Buffer.from(ifcOf(m), 'latin1')], `ARQ-${m.version}.ifc`)), to: { projectId: id, stream: 'A' }, by: 'Ana', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
}
const say = (label: string, keys: string[], state: BuiltState = 'done', day = '2026-12-10', by = 'Marta'): Promise<string | null> => sayBuilt(id, by, { state, ids: keys.map(g), d: version(label).id, s: 'A', day })
const check = async (label: string): Promise<BuiltCheck> => { const r = await builtIn(project(), version(label)); if (!r || r === 'blocked') throw new Error(`${r}`); return r }
const told = (r: BuiltCheck): string[] => r.changed.map((x) => `${x.kind} ${HOUSE.find((e) => g(e.key) === x.built.g)?.key}`).sort()
const ALL = HOUSE.map((e) => e.key)

/** B goes 20 cm to the east, C is taken out, D is 10 cm wider, E has another name; the rest is as it was. */
const V2 = but(HOUSE, { B: { at: [3.2, 0, 0] }, C: null, D: { size: [0.3, 5, 3] }, E: { name: 'Muro E bis' } })

it('one moved, one taken out, one wider and one with another name: three have changed, and one only in what is written', async () => {
  await bring(model(1, HOUSE)); await say('v1', ALL); await bring(model(2, V2))
  const r = await check('v2')
  expect(told(r)).toEqual(['gone C', 'moved B', 'shape D']); expect(r.data.map((e) => e.g)).toEqual([g('E')]); expect(r.same).toBe(4); expect(r.lost).toEqual([]); expect(r.blind).toEqual([])
  expect(r.changed.find((x) => x.kind === 'moved')!.delta!.moveDistance).toBeCloseTo(0.2, 3)
  expect(printOfBuilt(r.changed.find((x) => x.kind === 'moved')!).m).toBe('moved 0.20 0.00 0.00 m')
  // In its own version nothing has changed yet.
  expect((await check('v1')).changed).toEqual([])
}, 60_000)

it('the whole building goes 5 m further: what moved with it has not changed place', async () => {
  await bring(model(1, HOUSE)); await say('v1', ALL); await bring(model(2, V2, { place: { x: 5, y: 0, deg: 0 } }))
  expect(told(await check('v2'))).toEqual(['gone C', 'moved B', 'shape D'])
}, 60_000)

it('two versions later it is still in another place, and when it goes back there is nothing to say', async () => {
  await bring(model(1, HOUSE)); await say('v1', ALL); await bring(model(2, V2)); await bring(model(3, V2.map((e) => (e.key === 'H' ? { ...e, name: 'Muro H bis' } : e))))
  expect(told(await check('v3'))).toEqual(['gone C', 'moved B', 'shape D'])
  await bring(model(4, but(V2, { B: { at: [3, 0, 0] } }))); expect(told(await check('v4'))).toEqual(['gone C', 'shape D'])
}, 60_000)

it('only what is built counts: what was not said, and what was taken down since, do not', async () => {
  await bring(model(1, HOUSE)); await say('v1', ['A', 'B', 'C']); await say('v1', ['B'], 'none', '2026-12-12'); await bring(model(2, V2))
  const r = await check('v2'); expect(told(r)).toEqual(['gone C']); expect(r.of.get(g('B'))!.state).toBe('none'); expect(r.of.has(g('D'))).toBe(false)
}, 60_000)

it('built as the new version says: it is compared with that one', async () => {
  await bring(model(1, HOUSE)); await say('v1', ALL); await bring(model(2, V2)); await say('v2', ['B', 'D'], 'done', '2026-12-20')
  expect(told(await check('v2'))).toEqual(['gone C'])
}, 60_000)

it('every identifier made again: what did not move is recognised, and of the rest nobody says that it was taken out', async () => {
  await bring(model(1, HOUSE)); await say('v1', ALL); await bring(model(2, V2, { salt: 'x' }))
  const r = await check('v2')
  expect(r.changed.filter((x) => x.kind === 'gone')).toEqual([]); expect(r.lost.map((o) => o.g)).toContain(g('C'))
  expect(r.changed.length + r.data.length + r.same + r.lost.length).toBe(8); expect(r.same).toBeGreaterThanOrEqual(4)
}, 60_000)

it('of one day the last word, of several the last day, and taken back it is as if nobody had said it', async () => {
  await bring(model(1, HOUSE))
  const rows = async () => builtOf(builtLines((await placesOf(id)).rows)).of.get(g('A'))
  await say('v1', ['A'], 'part', '2026-12-10'); await new Promise((r) => setTimeout(r, 5)); const last = await say('v1', ['A'], 'done', '2026-12-10', 'Iván')
  expect(await rows()).toMatchObject({ state: 'done', by: 'Iván' })
  await say('v1', ['A'], 'none', '2026-12-01'); expect((await rows())!.state).toBe('done')
  await untellRows(id, last!); expect(await rows()).toMatchObject({ state: 'part', by: 'Marta' })
  await dropRows(id); expect(await builtIn(project(), version('v1'))).toBeNull()
}, 60_000)

it('its version is not here any more, or a row is damaged: it is said, and never "nothing has changed"', async () => {
  await bring(model(1, HOUSE)); await bring(model(2, V2))
  await tellRows(id, 'Marta', 'person', [{ id: 'bu:x', kind: 'built', set: { state: 'done', ids: [g('A'), g('B')], d: 'd_gone', s: 'A', day: '2026-12-10' } }, { id: 'bu:y', kind: 'built', set: { state: 'done', ids: [g('A')], d: version('v1').id, s: 'A', day: 'ayer' } }])
  const r = await check('v2'); expect(r.blind).toEqual([{ d: 'd_gone', n: 2, why: 'version-gone', found: true }]); expect(r.changed).toEqual([]); expect(r.same).toBe(0); expect([...r.of.keys()].sort()).toEqual([g('A'), g('B')].sort())
}, 60_000)

it('the version it was said on is deleted: what has the same identifier still counts, and nobody says that it is as it was', async () => {
  await bring(model(1, HOUSE)); await say('v1', ALL); await bring(model(2, V2)); const v1 = version('v1').id
  changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.filter((d) => d.id !== v1) })))
  const r = await check('v2'); expect([...r.of.values()].filter((o) => o.state === 'done')).toHaveLength(7); expect(r.blind).toEqual([{ d: v1, n: 7, why: 'version-gone', found: true }, { d: v1, n: 1, why: 'version-gone' }].filter((x) => x.found)); expect(r.same).toBe(0); expect(r.lost.map((o) => o.g)).toEqual([g('C')])
}, 60_000)

it('the whole model goes 20 cm to the side: no wall has changed, and it is said of all that stand', async () => {
  await bring(model(1, HOUSE)); await say('v1', ['A', 'B', 'D']); await bring(model(2, HOUSE.map((e) => ({ ...e, at: [e.at[0] + 0.2, e.at[1], e.at[2]] as El['at'] })))) 
  const r = await check('v2'); expect(r.changed).toEqual([]); expect(r.whole?.n).toBe(3); expect(r.whole?.by).toBeCloseTo(0.2, 2); expect((await check('v1')).whole).toBeNull()
}, 60_000)

it('nothing is saved without a real day or without pieces', async () => {
  await bring(model(1, HOUSE)); expect(await say('v1', [])).toBeNull(); expect(await say('v1', ['A'], 'done', '2026-13-40')).toBeNull(); expect((await placesOf(id)).rows).toEqual([])
}, 60_000)

it('built on the 9th and also on the 12th is built since the 9th, whichever was said first', async () => {
  await bring(model(1, HOUSE)); const one = async () => (await check('v1')).of.get(g('A'))!
  await say('v1', ['A'], 'done', '2026-12-12'); await say('v1', ['A'], 'done', '2026-12-09', 'Iván')
  expect(await one()).toMatchObject({ day: '2026-12-12', since: { day: '2026-12-09', by: 'Iván' } })
  // Taken down on the 10th, it is not built since the 9th.
  await say('v1', ['A'], 'none', '2026-12-10'); expect((await one()).since).toMatchObject({ day: '2026-12-12', by: 'Marta' })
}, 60_000)

it('said by mistake of one piece among several: only that one goes back to what it was, in this version and in the next, and it can come back', async () => {
  await bring(model(1, HOUSE)); await say('v1', ['A'], 'part', '2026-12-01'); await say('v1', ['A', 'B'], 'done', '2026-12-10')
  const a = (await check('v1')).of.get(g('A'))!, back = await dropBuilt(id, 'Marta', [a])
  expect((await check('v1')).of.get(g('A'))).toMatchObject({ state: 'part', since: { day: '2026-12-01' } }); expect((await check('v1')).of.get(g('B'))!.state).toBe('done')
  await bring(model(2, V2)); expect((await check('v2')).of.get(g('A'))!.state).toBe('part'); expect(told(await check('v2'))).toEqual(['moved B'])
  await dropBuilt(id, 'Marta', [(await check('v2')).of.get(g('B'))!]); expect(told(await check('v2'))).toEqual([]); expect((await check('v2')).of.has(g('B'))).toBe(false)
  await untellRows(id, back!); expect((await check('v2')).of.get(g('A'))!.state).toBe('done')
}, 60_000)

it('nobody says that it is built on a day that has not come', async () => {
  await bring(model(1, HOUSE)); expect(await say('v1', ['A'], 'done', '2999-01-15')).toBeNull(); expect((await placesOf(id)).rows).toEqual([])
}, 60_000)
