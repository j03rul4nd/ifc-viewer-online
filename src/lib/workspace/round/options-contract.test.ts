// @vitest-environment node
// The tests of the contract (docs/OPTIONS.md) that are not in choose.test.ts,
// with the real engines and stores.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, installBrowser, storage } from './test-kit'
import { lineOf, movedOn, official, openOptions } from '../projects/lines'
import { latest, latestIn, previous, removeDelivery, streamOf, type Delivery, type Project } from '../projects/model'
import { HOUSE, PLAIN } from './options-truth'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('./choose') & typeof import('./lacks') & typeof import('./separate') & typeof import('../projects/store') & typeof import('../decide/log')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('./choose'), ...await import('./lacks'), ...await import('./separate'), ...await import('../projects/store'), ...await import('../decide/log') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() })

const text = (id: string, which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`), 'latin1')
const A = text('F2', 'a'), B = text('F2', 'b'), C = text('F3', 'b'), /** Another building. */ OTHER = text('A3', 'a'), yes = { by: 'Ana' }
const drop = async (t: string, name: string, stream = ''): Promise<Delivery> => {
  const p = project(), r = await m.prepareRound({ opened: await m.openFile(new File([Buffer.from(t, 'latin1')], name)), to: p ? { projectId: p.id, stream } : { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }, by: 'm1', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return r.delivery
}
const project = (): Project => m.loadProjects()[0]
const chosen = async (s: string): Promise<Delivery> => { const r = await m.chooseOption(project().id, s, yes); if (!r.ok) throw new Error(r.why); return r.delivery }

describe('what the contract asks to be tried', () => {
  it('an option with several versions: each one follows the one before of its own, and the last one is the one that is chosen', async () => {
    const v1 = await drop(A, 'hall_v1.ifc'), a1 = await drop(C, 'hall_opcionA.ifc', '~oA'), a2 = await drop(B, 'hall_opcionA_2.ifc', '~oA'), p = project()
    expect([a1.label, a2.label, previous(p, a1.id)?.id, previous(p, a2.id)?.id, latest(p)!.id]).toEqual(['A1', 'A2', v1.id, a1.id, v1.id])
    expect([(await m.getRound(a1.id))!.fromId, (await m.getRound(a2.id))!.fromId]).toEqual([v1.id, a1.id])
    const v2 = await chosen('~oA'); expect([v2.sha256, v2.from, v2.label, (await m.getRound(v2.id))!.fromId]).toEqual([a2.sha256, a2.id, 'v2', v1.id])
  })
  it('put away and studied again: it is where it was, and can be chosen', async () => {
    await drop(A, 'hall_v1.ifc'); await drop(C, 'hall_opcionA.ifc', '~oA'); const id = project().id, before = project().deliveries
    expect(m.keepCurrent(id, ['~oA'], { by: 'Ana', why: 'dear' })).toBe(true); expect([m.choiceOf(project(), '~oA'), openOptions(project(), '')]).toEqual([null, []]); expect(await m.chooseOption(id, '~oA', yes)).toEqual({ ok: false, why: 'ended' })
    expect(m.studyAgain(id, '~oA')).toBe(true); expect([lineOf(project(), '~oA')!.end, project().deliveries]).toEqual([undefined, before]); expect((await chosen('~oA')).label).toBe('v2')
  })
  it('an option whose name does not say it: what the person said counts, and the current version does not change', async () => {
    const v1 = await drop(A, 'hall_v1.ifc'), x = await drop(C, 'hall_v2.ifc', '~oA')
    expect([x.label, latest(project())!.id, openOptions(project(), '')]).toEqual(['A1', v1.id, ['~oA']])
    // The next one with that kind of name: nothing says if it is of the option or the next version.
    expect((await m.openFile(new File([Buffer.from(B, 'latin1')], 'hall_v3.ifc'))).proposal.kind).not.toBe('sure')
  })
  it('the version it came from is deleted: the option stays, says that it is not known what it lacks, and can be chosen', async () => {
    const v1 = await drop(A, 'hall_v1.ifc'), a1 = await drop(C, 'hall_opcionA.ifc', '~oA'), v2 = await drop(B, 'hall_v2.ifc'), id = project().id
    m.changeProjects((l) => removeDelivery(l, id, v1.id)); const p = project()
    expect([latestIn(p, '~oA')!.id, movedOn(p, '~oA'), m.choiceOf(p, '~oA')!.missing]).toEqual([a1.id, null, null])
    const l = await m.lacksIn(id, '~oA'); expect(l === null || !m.lacksNothing(l.lacks)).toBe(true)
    expect((await m.getRound((await chosen('~oA')).id))!.fromId).toBe(v2.id)
  })
  it('drawn from v1 and sent when v2 was the current one: it says v1, is measured against v1, and what v2 changed is missing', async () => {
    const v1 = await drop(A, 'hall_v1.ifc'), v2 = await drop(B, 'hall_v2.ifc'), a1 = await drop(A.replace("'HDR'", "'HDR2'") + '\n', 'hall_opcionA.ifc', '~oA'), id = project().id
    expect(lineOf(project(), '~oA')).toMatchObject({ from: v1.id, told: true }); expect((await m.getRound(a1.id))!.fromId).toBe(v1.id)
    const l = (await m.lacksIn(id, '~oA'))!; expect([l.from?.id, l.since?.map((d) => d.id), l.lacks.known && l.lacks.counts.lacks > 0]).toEqual([v1.id, [v2.id], true])
    expect((await m.getRound((await chosen('~oA')).id))!.fromId).toBe(v2.id)
  })
  it('it came in as v3 and was another option, drawn from v1: the same', async () => {
    const v1 = await drop(A, 'hall_v1.ifc'); await drop(B, 'hall_v2.ifc'); const x = await drop(A + '\n', 'hall_v3.ifc')
    expect(await m.toOption(project().id, x.id)).toEqual({ ok: true }); const s = streamOf(project().deliveries.find((d) => d.id === x.id)!)
    expect(lineOf(project(), s)).toMatchObject({ from: v1.id, told: true }); expect((await m.getRound(x.id))!.fromId).toBe(v1.id)
  })
  it('building 2 taken for an option: it says that it is another model, it goes to its own project, and comes back', async () => {
    await drop(A, 'hall_v1.ifc'); const x = await drop(OTHER, 'annex.ifc', '~oA'), id = project().id, before = m.loadProjects()
    expect((await m.getRound(x.id))!.model.failure).toBe('other-model'); expect(latest(project())!.fileName).toBe('hall_v1.ifc')
    const r = await m.separate(id, x.id, { name: 'Annex' }); if (!r.ok) throw new Error(r.why)
    const [there, here] = [m.loadProjects().find((p) => p.id === r.projectId)!, m.loadProjects().find((p) => p.id === id)!]
    expect([there.deliveries.map((d) => [streamOf(d), d.label]), here.deliveries.length, latest(here)!.label]).toEqual([[['', 'v1']], 1, 'v1'])
    expect(await m.undoSeparate(r.projectId)).toMatchObject({ ok: true, done: true }); expect(m.loadProjects().map((p) => [p.id, p.deliveries, p.lines])).toEqual(before.map((p) => [p.id, p.deliveries, p.lines]))
  })
  it('an option goes to another project with its discipline: its round and what was decided in it go too, and all of it comes back', async () => {
    const v1 = await drop(A, 'hall_v1.ifc'), a1 = await drop(C, 'hall_opcionA.ifc', '~oA'), id = project().id
    m.changeProjects((l) => l.map((p) => ({ ...p, lines: p.lines!.map((x) => ({ ...x, name: 'patio' })) })))
    await m.decide([{ projectId: id, stream: '~oA', deliveryId: a1.id, label: 'A1', by: 'Ana', what: 'accept', why: 'It is only tried', prints: [{ k: 'problem', rule: 'R', key: 'R|g', g: 'g', n: 'Beam', c: 'IfcBeam', m: 'm' }] }] as never)
    const { createProject } = await import('../projects/model')
    m.changeProjects((l) => createProject(l, { name: 'Annex', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: null })[0]); const to = m.loadProjects().find((p) => p.name === 'Annex')!.id
    const of = (p: string) => m.loadProjects().find((x) => x.id === p)!, before = of(id), was = await m.getRound(a1.id), r = await m.separate(id, a1.id, { to, stream: 'S', ids: [v1.id] }); if (!r.ok) throw new Error(r.why)
    expect([of(id).deliveries, of(id).lines, of(to).lines!.map((l) => [l.id, l.name, l.from])]).toEqual([[], undefined, [['S~oA', 'patio', v1.id]]])
    expect(await m.getRound(a1.id)).toMatchObject({ projectId: to, stream: 'S~oA', fromId: v1.id })
    const said = async () => (await m.storedLines())!.map((x) => { const d = x as { projectId: string; stream: string; label: string }; return [d.projectId, d.stream, d.label] })
    expect([r.done, await said()]).toEqual([true, [[to, 'S~oA', 'A1']]])
    expect(await m.undoSeparate(to)).toMatchObject({ ok: true, done: true })
    expect([of(id).deliveries, of(id).lines, of(to).deliveries, await said(), await m.getRound(a1.id)]).toEqual([before.deliveries, before.lines, [], [[id, '~oA', 'A1']], was])
  })
  it('the switch off: what is saved is read as it is and not written again, and a project without options is the same object all the way', async () => {
    vi.stubEnv('VITE_FEATURE_ROUND', ''); vi.stubEnv('VITE_FEATURE_SITE', '')
    m.changeProjects(() => [HOUSE, PLAIN].map((p, i) => ({ ...p, id: `p${i}` }))); const saved = storage.dump()
    const [a, b] = m.loadProjects(); expect([latest(a)!.id, latest(b)!.id, a.lines]).toEqual(['v3', 'v3', HOUSE.lines]); expect(storage.dump()).toEqual(saved)
    expect(official(b)).toBe(b.deliveries); expect('lines' in b).toBe(false)
    vi.unstubAllEnvs()
  })
})
