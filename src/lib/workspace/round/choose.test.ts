// @vitest-environment node
// Choosing between options, with the real engines and stores: the current
// version changes only when somebody says so, nothing is lost on the way, and
// what is said about the new version is what was measured.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, engines, fullStores, installBrowser, rowsOf, storage } from './test-kit'
import { lineOf, openOptions } from '../projects/lines'
import { activity, addDelivery, latest, MAX_DELIVERIES, previous, type Delivery, type Project } from '../projects/model'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('./choose') & typeof import('../projects/store') & typeof import('../issues/store') & Pick<typeof import('../cde/store'), 'localCdeStore'>
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('./choose'), ...await import('../projects/store'), ...await import('../issues/store'), ...await import('../cde/store') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear(); engines.started = []; engines.fail = {}; engines.hold = null })

const text = (id: string, which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`), 'latin1')
const CHECK = { kind: 'profile' as const, id: 'quality' }, WALL = '3CRjRC0nPVKgXvAR3Evmu0'
const A = text('F2', 'a'), B = text('F2', 'b'), C = text('F3', 'b')
const noName = (t: string): string => t.replace(new RegExp(`('${WALL.replace(/\$/g, '\\$')}'\\s*,[^,]*,\\s*)'(?:[^']|'')*'`), '$1$')
const file = (t: string, name: string): File => new File([Buffer.from(t, 'latin1')], name)
const drop = async (t: string, name: string, stream = '', more: Partial<Parameters<Mods['prepareRound']>[0]> = {}): Promise<Delivery> => {
  const p = m.loadProjects()[0], opened = await m.openFile(file(t, name))
  const r = await m.prepareRound({ opened, to: p ? { projectId: p.id, stream } : { newProject: { name: 'Hall', check: CHECK } }, by: 'm1', droppedAt: Date.now(), ...more })
  if (!r.ok) throw new Error(r.why)
  return r.delivery
}
const project = (): Project => m.loadProjects()[0]
const labels = (): string[] => project().deliveries.map((d) => d.label)
const yes = { by: 'Ana', why: 'cheaper' }
const chosen = (r: Awaited<ReturnType<Mods['chooseOption']>>) => { if (!r.ok) throw new Error(r.why); return r }
/** v1 (a wall without a name), and option A and B made from it. B names the wall and moves it. */
const start = async (): Promise<{ v1: Delivery; a: Delivery; b: Delivery }> => ({ v1: await drop(noName(A), 'hall_v1.ifc'), a: await drop(noName(C), 'hall_opcionA.ifc', '~oA'), b: await drop(B, 'hall_opcionB.ifc', '~oB') })
const issue = async (): Promise<void> => {
  const { fromRule, newIssue } = await import('../issues/model'), p = project(), v1 = p.deliveries[0], found = (await m.getFindings(v1.id))!
  await m.changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Name the wall', ...fromRule(p, v1, 'RULE_EMPTY_NAME', found) }, next(), 'me', '2026-01-01T00:00:00Z')!] }))
}

describe('this is the one', () => {
  it('adds the file as the next version, with its round against the current one, and puts away the ones that started with it', async () => {
    const { v1, a, b } = await start()
    await issue()
    expect(m.choiceOf(project(), '~oB')).toMatchObject({ option: { id: b.id }, current: { id: v1.id }, label: 'v2', missing: [], others: [{ stream: '~oA', same: true }], recheck: false, full: false })
    engines.started = []
    const r = chosen(await m.chooseOption(project().id, '~oB', yes)), p = project()
    // Nothing is read or checked again.
    expect(engines.started).toEqual([])
    expect(labels()).toEqual(['v1', 'A1', 'B1', 'v2'])
    expect(r.delivery).toMatchObject({ label: 'v2', from: b.id, sha256: b.sha256, fileId: b.fileId, score: b.score, newIssues: 0, fixedIssues: 1 })
    expect(r.delivery.stream).toBeUndefined()
    expect([latest(p)?.id, previous(p, r.delivery.id)?.id]).toEqual([r.delivery.id, v1.id])
    expect(r.round).toMatchObject({ fromId: v1.id, stream: '', model: { failure: null, byKind: { moved: 1 } }, proposals: [{ title: 'Name the wall', suggest: 'resolve' }] })
    expect(await m.getRound(r.delivery.id)).toEqual(r.round)
    expect(await m.getFindings(r.delivery.id)).toEqual(await m.getFindings(b.id))
    expect((await m.getSnapshot(r.delivery.id))?.elements.length).toBe((await m.getSnapshot(b.id))?.elements.length)
    expect(lineOf(p, '~oB')!.end).toMatchObject({ what: 'chosen', at: r.delivery.at, by: 'Ana', why: 'cheaper', as: r.delivery.id })
    expect(lineOf(p, '~oA')!.end).toMatchObject({ what: 'kept', at: r.delivery.at, by: 'Ana', why: 'cheaper' })
    // One file for the two, and the same file dropped again says which version it is.
    expect(rowsOf('ifc-workspace-cde', 'blobs').size).toBe(3)
    expect((await m.openFile(file(B, 'again.ifc'))).proposal).toMatchObject({ kind: 'twin', deliveryId: r.delivery.id, label: 'v2' })
    // Counted once, when it is a version that counts.
    expect(activity([p], '2000')).toMatchObject({ checked: 2, fixed: 1 })
    expect([a.id, v1.id].every((id) => p.deliveries.some((d) => d.id === id))).toBe(true)
  })
  it('what was compared and thought that day stays with the choice, also once it is taken back', async () => {
    const { b } = await start(), id = project().id, figures = [{ of: b.id, label: 'B1', only: 0 }], opinions = [{ who: 'Pau', label: 'B1', why: 'light', at: '2026-01-01T00:00:00Z' }]
    const r = chosen(await m.chooseOption(id, '~oB', { ...yes, figures, opinions }))
    expect(lineOf(project(), '~oB')!.end).toMatchObject({ figures, opinions })
    expect(await m.undoChoice(id, r.delivery.id, 'Clara')).toEqual({ ok: true })
    // The version it became is not there any more: how it was called is.
    expect(lineOf(project(), '~oB')).toMatchObject({ was: [{ what: 'chosen', by: 'Ana', why: 'cheaper', label: 'v2', undoneBy: 'Clara', figures, opinions }] })
    expect(lineOf(project(), '~oA')).toMatchObject({ was: [{ what: 'kept', undoneBy: 'Clara' }] })
    expect(openOptions(project(), '')).toEqual(['~oA', '~oB'])
  })
  it('deleting one of the two leaves the file for the other', async () => {
    await start()
    const r = chosen(await m.chooseOption(project().id, '~oB', yes)), { removeDelivery } = await import('../projects/model')
    m.changeProjects((l) => removeDelivery(l, project().id, r.delivery.from!)); await m.dropRounds([r.delivery.from!]); await m.dropIssues([r.delivery.from!])
    expect([!!(await m.keptFile(r.delivery.fileId)), !!(await m.getSnapshot(r.delivery.id)), !!(await m.getFindings(r.delivery.id))]).toEqual([true, true, true])
  })
  it('puts away only what it is told', async () => {
    await start()
    chosen(await m.chooseOption(project().id, '~oB', { ...yes, putAway: [] }))
    expect(openOptions(project(), '')).toEqual(['~oA'])
    expect(await m.chooseOption(project().id, '~oB', yes)).toEqual({ ok: false, why: 'ended' })
  })
  it('the current version went on: compared with that one, and it says what may be missing', async () => {
    const { v1 } = await start(), v2 = await drop(noName(A) + '\n', 'hall_v2.ifc')
    expect(m.choiceOf(project(), '~oB')!.missing!.map((d) => d.label)).toEqual(['v2'])
    const r = chosen(await m.chooseOption(project().id, '~oB', yes))
    expect([r.delivery.label, r.round.fromId, v1.id === r.round.fromId]).toEqual(['v3', v2.id, false])
    m.changeProjects((l) => l.map((p) => ({ ...p, lines: undefined })))
    expect(m.choiceOf(project(), '~oA')!.missing).toBeNull()
  })
  it('a version arrives from another tab meanwhile: it is asked again, or compared with that one when nobody looked', async () => {
    const { v1, b } = await start(), id = project().id
    let other = false
    const arrive = (s: string): void => { if (s === 'compare' && !other) { other = true; m.changeProjects((l) => addDelivery(l, id, { ...v1, fileName: 'other.ifc', id: undefined, sha256: 'other', fileId: undefined, checkKey: v1.checkKey }, null)[0]) } }
    expect(await m.chooseOption(id, '~oB', { ...yes, seen: { option: b.id, current: v1.id }, onStep: arrive })).toEqual({ ok: false, why: 'moved' })
    expect([labels(), openOptions(project(), '')]).toEqual([['v1', 'A1', 'B1', 'v2'], ['~oA', '~oB']])
    other = false
    const r = chosen(await m.chooseOption(id, '~oB', { ...yes, onStep: arrive }))
    expect([r.delivery.label, previous(project(), r.delivery.id)?.label, r.round.model.failure]).toEqual(['v4', 'v3', 'no-file'])
    // Not seen element by element, so it is not called fixed.
    expect(r.round.counts.new + r.round.counts.gone).toBe(0)
  })
  it('two tabs choose at once: one version', async () => {
    await start()
    const id = project().id, rs = await Promise.all([m.chooseOption(id, '~oB', yes), m.chooseOption(id, '~oB', yes)])
    expect(rs.map((r) => r.ok || r.why).sort()).toEqual([true, 'ended'].sort())
    expect(labels()).toEqual(['v1', 'A1', 'B1', 'v2'])
  })
  it('no room, 100 versions, stopped: says so and nothing changed', async () => {
    const { v1 } = await start(), id = project().id, was = JSON.stringify(m.loadProjects())
    storage.max = was.length + 50
    expect(await m.chooseOption(id, '~oB', yes)).toEqual({ ok: false, why: 'no-room' })
    storage.max = Infinity
    const c = new AbortController()
    expect(await m.chooseOption(id, '~oB', { ...yes, signal: c.signal, onStep: () => c.abort() })).toEqual({ ok: false, why: 'stopped' })
    expect(JSON.stringify(m.loadProjects())).toBe(was)
    expect(rowsOf('ifc-workspace-cde', 'blobs').size).toBe(3)
    m.changeProjects((l) => { let x = l; for (let i = l[0].deliveries.length; i < MAX_DELIVERIES; i++) [x] = addDelivery(x, id, { ...v1, id: undefined, sha256: `s${i}`, stream: 'S' }, null); return x })
    expect(m.choiceOf(project(), '~oB')!.full).toBe(true)
    expect(await m.chooseOption(id, '~oB', yes)).toEqual({ ok: false, why: 'full' })
  })
  it('no room for the round: the version is there and it is said', async () => {
    await start()
    fullStores.add('rounds')
    expect(await m.chooseOption(project().id, '~oB', yes)).toMatchObject({ ok: true, unsaved: true, delivery: { label: 'v2' } })
  })
  it('without the file, the result of the same check is still good; with another check it is not', async () => {
    const { b } = await start(), id = project().id
    m.changeProjects((l) => l.map((p) => ({ ...p, check: { kind: 'profile', id: 'basic' } })))
    engines.started = []
    const again = chosen(await m.chooseOption(id, '~oB', { ...yes, putAway: [] }))
    // The option, and the version it is compared with: a round between two sets of rules would say nothing.
    expect([engines.started, again.delivery.checkKey]).toEqual([['validator', 'validator'], 'profile:basic'])
    expect((await m.undoChoice(id, again.delivery.id)).ok).toBe(true)
    await m.localCdeStore.deleteBlobs([b.fileId!])
    expect(m.choiceOf(project(), '~oB')!.recheck).toBe(true)
    expect(await m.chooseOption(id, '~oB', yes)).toEqual({ ok: false, why: 'no-file' })
    m.changeProjects((l) => l.map((p) => ({ ...p, check: CHECK })))
    expect(chosen(await m.chooseOption(id, '~oB', yes)).round).toMatchObject({ model: { failure: null }, counts: { fixed: 1 } })
  })
})

describe('going back', () => {
  it('undoes the choice while nothing was built on it', async () => {
    const { v1 } = await start(), id = project().id, lines = project().lines
    const r = chosen(await m.chooseOption(id, '~oB', yes))
    expect(await m.undoChoice(id, r.delivery.id)).toEqual({ ok: true })
    expect([labels(), openOptions(project(), ''), latest(project())?.id]).toEqual([['v1', 'A1', 'B1'], ['~oA', '~oB'], v1.id])
    expect(project().lines!.map((l) => [l.id, l.from, l.end]).sort()).toEqual(lines!.map((l) => [l.id, l.from, undefined]).sort())
    expect([await m.getRound(r.delivery.id), await m.getFindings(r.delivery.id)]).toEqual([null, null])
    // v1 is looked for again among the files dropped.
    expect((await m.getKnownIds([v1.id])).size).toBe(1)
    expect((await m.keptFile(r.delivery.fileId))?.id).toBe(r.delivery.fileId)
  })
  it('one that was put away and gets a version is studied again, and who brings a file is not who drew it', async () => {
    const { savePerson } = await import('../projects/gate'); savePerson('Aitor'); await start()
    expect(project().lines!.map((l) => l.who)).toEqual([undefined, undefined])
    expect(m.keepCurrent(project().id, ['~oB'], { by: 'Ana', why: 'dear' })).toBe(true); expect(openOptions(project(), '')).toEqual(['~oA'])
    const b2 = await drop(B + '\n', 'hall_opcionB_v2.ifc', '~oB')
    expect([b2.label, openOptions(project(), ''), lineOf(project(), '~oB')!.was]).toMatchObject(['B2', ['~oA', '~oB'], [{ what: 'kept', by: 'Ana', why: 'dear', undone: b2.at }]])
  })
  it('one put away on another day stays put away', async () => {
    await start()
    const id = project().id
    expect(m.keepCurrent(id, ['~oA'], { by: 'Ana', why: 'dear' })).toBe(true)
    expect([labels().length, lineOf(project(), '~oA')!.end]).toMatchObject([3, { what: 'kept', why: 'dear' }])
    await new Promise((x) => setTimeout(x, 5))
    await m.undoChoice(id, chosen(await m.chooseOption(id, '~oB', yes)).delivery.id)
    expect(openOptions(project(), '')).toEqual(['~oB'])
    m.studyAgain(id, '~oA')
    expect(openOptions(project(), '')).toEqual(['~oA', '~oB'])
  })
  it('not when an issue changed, when there is a newer version, or when an option started from it', async () => {
    await start(); await issue()
    const id = project().id, r = chosen(await m.chooseOption(id, '~oB', yes))
    const { patchIssue } = await import('../issues/model')
    await m.changeIssues((l) => ({ issues: l.map((i) => patchIssue(i, { status: 'resolved' }, 'me', undefined, 'round')) }))
    expect(await m.undoChoice(id, r.delivery.id)).toEqual({ ok: false, why: 'issues' })
    await m.changeIssues(() => ({ issues: [] }))
    m.changeProjects((l) => addDelivery(l.map((p) => ({ ...p, lines: [...p.lines!, { id: '~oC', at: '', from: r.delivery.id, told: true }] })), id, { ...r.delivery, id: undefined, sha256: 'c', stream: '~oC', from: undefined }, null)[0])
    expect(await m.undoChoice(id, r.delivery.id)).toEqual({ ok: false, why: 'option' })
    m.changeProjects((l) => addDelivery(l, id, { ...r.delivery, id: undefined, sha256: 'd', from: undefined }, null)[0])
    expect(await m.undoChoice(id, r.delivery.id)).toEqual({ ok: false, why: 'not-last' })
    expect(labels()).toEqual(['v1', 'A1', 'B1', 'v2', 'C1', 'v3'])
  })
})

describe('it was another option', () => {
  it('leaves the version before as the current one, and the round without issues', async () => {
    const v1 = await drop(noName(A), 'hall_v1.ifc')
    await issue()
    const v2 = await drop(B, 'hall_opcionC.ifc'), id = project().id
    expect((await m.getRound(v2.id))!.proposals).toHaveLength(1)
    expect(await m.toOption(id, v2.id)).toEqual({ ok: true })
    const p = project(), d = p.deliveries[1]
    expect([d.label, d.stream, d.fixedIssues, latest(p)?.id, previous(p, d.id)?.id, lineOf(p, '~oC')?.from]).toEqual(['C1', '~oC', 1, v1.id, v1.id, v1.id])
    expect(await m.getRound(v2.id)).toMatchObject({ stream: '~oC', proposals: [], fromId: v1.id })
    expect((await m.getKnownIds([v1.id])).size).toBe(1)
    // And back again, by the same way as any option.
    expect(chosen(await m.chooseOption(id, '~oC', yes)).round.proposals).toHaveLength(1)
  })
  it('keeps what was found of its clashes, under its new name, also in the search that another discipline asked for', async () => {
    await drop(noName(A), 'hall_v1.ifc'); const p1 = await drop(A, 'pipes.ifc', 'P'), v2 = await drop(B, 'hall_opcionC.ifc'), id = project().id, s = await import('../round-clash/store'), { CLASH_RUN_VERSION } = await import('../round-clash/types')
    const run = (own: string): import('../round-clash/types').ClashRun => ({ v: CLASH_RUN_VERSION, id: own, projectId: id, at: 'x', sides: [{ deliveryId: v2.id, stream: '', label: 'v2', fileName: 'h' }, { deliveryId: p1.id, stream: 'P', label: 'v1', fileName: 'p' }], clashes: [], total: 0, causes: [], notChecked: [], noShape: 0, tolerance: 0, ms: 0 })
    const seen = { files: new Map([['', { times: new Map([['g', 1]]), noShape: new Set<string>() }], ['P', { times: new Map([['h', 1]]), noShape: new Set<string>() }]]), normal: new Set(['P|h~|g']) }
    for (const own of [v2.id, p1.id]) await s.keepClashRun(run(own), seen)
    expect(await m.toOption(id, v2.id)).toEqual({ ok: true })
    for (const own of [v2.id, p1.id]) {
      expect((await s.loadClashRun(own))!.sides.map((x) => [x.stream, x.label])).toEqual([['~oC', 'C1'], ['P', 'v1']])
      const now = (await s.loadSeen(own))!; expect([[...now.files.keys()], [...now.normal]]).toEqual([['~oC', 'P'], ['P|h~~oC|g']])
    }
  })
  it('not the only one, nor one with an issue of its own', async () => {
    const v1 = await drop(noName(A), 'hall_v1.ifc'), id = project().id
    expect(await m.toOption(id, v1.id)).toEqual({ ok: false, why: 'only' })
    m.changeProjects((l) => l.map((p) => ({ ...p, onDelivery: { open: 'all', assignee: '', days: null, sync: false } })))
    const v2 = await drop(noName(C), 'hall_v2.ifc')
    expect(await m.toOption(id, v2.id)).toEqual({ ok: false, why: 'issues' })
    expect(labels()).toEqual(['v1', 'v2'])
  })
})

it('an option is compared with any other version without keeping it or touching an issue', async () => {
  const { b } = await start(); await issue()
  const v2 = await drop(noName(A) + '\n', 'hall_v2.ifc'), kept = await m.getRound(b.id)
  const r = (await m.compareWith(project().id, b.id, v2.id))!
  expect(r).toMatchObject({ id: b.id, fromId: v2.id, stream: '~oB', proposals: [], counts: { fixed: 1, new: 0 }, model: { failure: null, byKind: { moved: 1 } } })
  expect(await m.getRound(b.id)).toEqual(kept)
  expect(await m.compareWith(project().id, b.id, 'nope')).toBeNull()
})

it('what the current version changed since then and the option does not have', async () => {
  const { lacksIn } = await import('./lacks')
  await start(); const id = project().id
  // The current one did not go on.
  expect(await lacksIn(id, '~oA')).toMatchObject({ lacks: { known: true, pieces: [], has: 0 }, since: [] })
  // B is the next version now: it named the wall and moved it, and A still has it as it was.
  chosen(await m.chooseOption(id, '~oB', { ...yes, putAway: [] }))
  const l = (await lacksIn(id, '~oA'))!
  expect(l.since!.map((d) => d.label)).toEqual(['v2'])
  expect(l.lacks.known && l.lacks.counts.lacks + l.lacks.counts.differs).toBeGreaterThan(0)
  // The version it came from was deleted: not known, and never "nothing".
  m.changeProjects((x) => x.map((p) => ({ ...p, deliveries: p.deliveries.filter((d) => d.label !== 'v1') })))
  expect((await lacksIn(id, '~oA'))!.lacks).toEqual({ known: false, why: 'no-origin' })
})

describe('the version that an option became', () => {
  it('is deleted: the option is not chosen any more, and it can be chosen again', async () => {
    const { removeDelivery } = await import('../projects/model')
    await start(); const id = project().id, v2 = chosen(await m.chooseOption(id, '~oB', yes)).delivery
    m.changeProjects((l) => removeDelivery(l, id, v2.id))
    expect(['~oA', '~oB'].map((s) => lineOf(project(), s)!.end)).toEqual([undefined, undefined]); expect(m.choiceOf(project(), '~oB')).toMatchObject({ label: 'v2' })
    // With another one after it, it was chosen, and that is what happened.
    const again = chosen(await m.chooseOption(id, '~oB', yes)).delivery; await drop(A + '\n', 'hall_v3.ifc'); m.changeProjects((l) => removeDelivery(l, id, again.id))
    expect(lineOf(project(), '~oB')!.end).toMatchObject({ what: 'chosen' })
  })
  it('what was decided on the option is still decided in it and in the ones that come, and not in the one before', async () => {
    const { contextOf } = await import('../decide/context'), { standing } = await import('../decide/print')
    const { v1, b } = await start(), id = project().id, print = { k: 'problem', key: `R|${WALL}`, g: WALL, rule: 'R', m: 'm', c: 'IFCWALL', n: 'w' } as never
    const said = [{ v: 1, id: 'd', projectId: id, stream: '~oB', deliveryId: b.id, label: 'B1', at: '2026-01-01T00:00:00Z', by: 'Ana', what: 'accept', why: 'ok', prints: [print] }] as never
    const of = (d: Delivery): string => standing(print, said, contextOf({ project: project(), delivery: project().deliveries.find((x) => x.id === d.id)!, round: null })).state
    expect(of(v1)).toBe('open')
    const v2 = chosen(await m.chooseOption(id, '~oB', yes)).delivery, v3 = await drop(A + '\n', 'hall_v3.ifc')
    expect([of(v1), of(v2), of(v3), of(b)]).toEqual(['open', 'accepted', 'accepted', 'accepted'])
  })
})
