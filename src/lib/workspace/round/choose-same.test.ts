// @vitest-environment node
// A chosen option is a version that arrives: all that a dropped file gets, it
// gets too. The same file goes in by the two ways, in two projects that are the
// same, and at the end every store says the same of both.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, engines, everyRow, fullStores, installBrowser, storage } from './test-kit'
import type { Delivery, Project } from '../projects/model'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./prepare') & typeof import('./store') & typeof import('./choose') & typeof import('../projects/store') & typeof import('../issues/store') & typeof import('../decide/log') & typeof import('../round-send/copied')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('./choose'), ...await import('../projects/store'), ...await import('../issues/store'), ...await import('../decide/log'), ...await import('../round-send/copied') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear(); engines.started = []; engines.fail = {}; engines.hold = null })

const text = (id: string, which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`), 'latin1')
const WALL = '3CRjRC0nPVKgXvAR3Evmu0', noName = (t: string): string => t.replace(new RegExp(`('${WALL.replace(/\$/g, '\\$')}'\\s*,[^,]*,\\s*)'(?:[^']|'')*'`), '$1$')
const CHECK = { kind: 'profile' as const, id: 'quality' }, A = noName(text('F2', 'a')), B = text('F2', 'b'), BAD = noName(text('F3', 'b'))
const project = (): Project => m.loadProjects()[0]
const drop = async (t: string, name: string, stream = ''): Promise<Delivery> => {
  const p = project(), opened = await m.openFile(new File([Buffer.from(t, 'latin1')], name))
  const r = await m.prepareRound({ opened, to: p ? { projectId: p.id, stream } : { newProject: { name: 'Hall', check: CHECK } }, by: 'm1', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return r.delivery
}
const problem = (rule: string, g: string) => ({ k: 'problem' as const, rule, key: `${rule}|${g}`, n: '', c: '', m: '', g })
const set = (o: Partial<Project>): void => { m.changeProjects((l) => l.map((p) => ({ ...p, ...o }))) }
const auto: Partial<Project> = { onDelivery: { open: 'all', assignee: 'Omar', days: 7, sync: true } }
/** All that is kept of the last version, without what is of the moment: ids, times and the numbers of the issues. */
async function said(d: Delivery): Promise<unknown> {
  const p = project(), now = p.deliveries.find((x) => x.id === d.id)!, names = new Map(p.deliveries.filter((x) => !x.stream?.includes('~o')).map((x, i) => [x.id, `d${i}`])), { timings: _t, opened: _o, ...round } = (await m.getRound(d.id))!, { from: _f, fileId: _i, ...delivery } = now
  const issues = (await m.allIssues()).map(({ guid: _g, ...i }) => i), clean = (v: unknown): unknown => JSON.parse([...names].reduce((s, [id, n]) => s.split(id).join(n), JSON.stringify(v).split(p.id).join('P')).replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"T"').replace(/"guid":"[^"]*"/g, '"guid":"G"'))
  return clean({ delivery: { ...delivery, fileName: '' }, round, issues, findings: await m.getFindings(d.id), snapshot: { ...(await m.getSnapshot(d.id))!, id: null, capturedAt: 0 }, known: (await m.getKnownIds([d.id])).size, rules: everyRow().filter(([k]) => k.includes('rules')).length })
}
const both = async (last: string, before: () => Promise<void> | void): Promise<{ dropped: unknown; chosen: unknown }> => {
  const clear = (): void => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() }
  clear(); await drop(A, 'hall_v1.ifc'); await before()
  const dropped = await said(await drop(last, 'hall_v2.ifc'))
  clear(); await drop(A, 'hall_v1.ifc'); await drop(last, 'hall_v2.ifc', '~oB'); await before()
  const r = await m.chooseOption(project().id, '~oB', { by: 'Ana' })
  if (!r.ok) throw new Error(r.why)
  return { dropped, chosen: await said(r.delivery) }
}
const issue = async (): Promise<void> => {
  const { fromRule, newIssue } = await import('../issues/model'), p = project(), v1 = p.deliveries[0], found = (await m.getFindings(v1.id))!
  await m.changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Name the wall', ...fromRule(p, v1, 'RULE_EMPTY_NAME', found) }, next(), 'me', '2026-01-01T00:00:00Z')!] }))
}

describe('the same as a dropped file', () => {
  it('its delivery, its round, its problems, what was read of it, and the issue that looks fixed', async () => {
    const { dropped, chosen } = await both(B, issue)
    expect(chosen).toEqual(dropped)
    expect(chosen).toMatchObject({ round: { proposals: [{ suggest: 'resolve' }] }, delivery: { label: 'v2' } })
  })
  it('in a project that resolves and opens by itself', async () => {
    const r = await both(BAD, async () => { await issue(); set(auto) })
    expect(r.chosen).toEqual(r.dropped)
    const l = await both(B, async () => { await issue(); set(auto) })
    expect(l.chosen).toEqual(l.dropped)
    expect((l.chosen as { issues: Array<{ status: string }> }).issues[0].status).toBe('resolved')
  })
  it('after the project asked for something else: the version before is checked with it too', async () => {
    const { dropped, chosen } = await both(BAD, () => set({ check: { kind: 'profile', id: 'basic' } }))
    expect(chosen).toEqual(dropped)
    expect((chosen as { round: { rules?: unknown } }).round.rules).toBeDefined()
  })
  it('what somebody decided is followed into it', async () => {
    const r = await both(BAD, async () => { const p = project(), v = p.deliveries[0], [f] = (await m.getFindings(v.id))!; expect(await m.decide([{ projectId: p.id, stream: '', deliveryId: v.id, label: 'v1', by: 'Ana', what: 'accept', why: 'ok', prints: [problem(f.r, f.g ?? '')] }])).toHaveLength(1) })
    expect(r.chosen).toEqual(r.dropped)
  })
})

describe('problems and version are born together', () => {
  it('no room for its problems: no version, and nothing left behind', async () => {
    await drop(A, 'hall_v1.ifc'); await drop(BAD, 'x.ifc', '~oB')
    const was = JSON.stringify(m.loadProjects())
    fullStores.add('issues')
    const r = await m.chooseOption(project().id, '~oB', { by: 'Ana' })
    fullStores.clear()
    expect(r).toEqual({ ok: false, why: 'no-room' })
    expect(JSON.stringify(m.loadProjects())).toBe(was)
  })
})

describe('going back takes back what the version did, and stops for what a person did', () => {
  const start = async (o: Partial<Project> = {}): Promise<{ id: string; d: Delivery }> => {
    await drop(A, 'hall_v1.ifc'); await issue(); await drop(B, 'x.ifc', '~oB'); set(o)
    const r = await m.chooseOption(project().id, '~oB', { by: 'Ana' }); if (!r.ok) throw new Error(r.why)
    return { id: project().id, d: r.delivery }
  }
  it('the issue it resolved is open again, and the ones it opened go away', async () => {
    const { id, d } = await start(auto)
    expect((await m.allIssues())[0].status).toBe('resolved')
    expect(await m.whyHeld(id, d.id)).toBeNull()
    expect(await m.undoChoice(id, d.id)).toEqual({ ok: true })
    expect((await m.allIssues()).map((i) => [i.title, i.status])).toEqual([['Name the wall', 'open']])
  })
  it('an issue it opened, once somebody wrote in it, holds it', async () => {
    await drop(A, 'hall_v1.ifc'); await drop(BAD, 'x.ifc', '~oB'); set(auto)
    const r = await m.chooseOption(project().id, '~oB', { by: 'Ana' }); if (!r.ok) throw new Error(r.why)
    const own = r.round.opened!
    expect(own.length).toBeGreaterThan(0)
    expect(await m.whyHeld(project().id, r.delivery.id)).toBeNull()
    const { patchIssue } = await import('../issues/model')
    await m.changeIssues((l) => ({ issues: l.map((i) => (i.guid === own[0] ? patchIssue(i, { assignee: 'Eva' }, 'Ana', new Date(Date.now() + 5000).toISOString()) : i)) }))
    expect(await m.undoChoice(project().id, r.delivery.id)).toEqual({ ok: false, why: 'issues' })
  })
  it.each<[string, (id: string, d: Delivery) => Promise<unknown>]>([
    ['decided', async (id, d) => m.decide([{ projectId: id, stream: '', deliveryId: d.id, label: 'v2', by: 'Ana', what: 'accept', why: 'ok', prints: [problem('R', 'g')] }])],
    ['built', async (id, d) => (await import('../round-built/said')).sayBuilt(id, 'Ana', { state: 'done', ids: ['g'], d: d.id, s: '', day: '2026-12-01' })],
    ['asked', async (id, d) => (await import('../work/extra')).sayHandover(id, 'Ana', d.id, { what: 'look', who: ['Omar'], state: 'ready' })],
    ['tied', async (id, d) => (await import('../../evidence/rows')).tellRows(id, 'Ana', 'person', [{ id: 'po:', kind: 'position', set: { stream: '', from: d.id, dx: 1, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0], why: 'by-hand' } }])],
    ['sent', async (_id, d) => m.took(d.id, 'Omar', 'mail')],
  ])('%s: too late, and it says why', async (why, f) => {
    const { id, d } = await start()
    expect(await m.whyHeld(id, d.id)).toBeNull()
    await f(id, d)
    expect([await m.whyHeld(id, d.id), await m.undoChoice(id, d.id), await m.toOption(id, d.id)]).toEqual([why, { ok: false, why }, { ok: false, why }])
    expect(project().deliveries.some((x) => x.id === d.id)).toBe(true)
  })
})
